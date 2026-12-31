// Genera la planilla diaria con el catalogo real (solo lectura): el PDF listo para imprimir (A4, doble faz,
// tamaño real) y las medidas en mm de cada casillero. Antes, en la raiz del repo:
//   python3 -m http.server 8094 --bind 127.0.0.1
// Uso, desde lectura/: node hoja.mjs datos/geo.json datos/planilla.pdf
const R=new URL("../",import.meta.url).href;
const { chromium } = await import(R+"node_modules/@playwright/test/index.mjs");
const { mockAppServices } = await import(R+"tests/e2e/support/mockApp.js");
import { readFileSync, writeFileSync } from "node:fs";
const cfg=readFileSync(new URL("js/config.js",R),"utf8");
const url=cfg.match(/https:\/\/\w+\.supabase\.co/)[0], key=cfg.match(/eyJ[\w.-]+|sb_publishable_[\w-]+/)[0];
const get=async t=>(await fetch(`${url}/rest/v1/${t}`,{headers:{apikey:key,Authorization:`Bearer ${key}`}})).json();
const [sec,cat,prod]=await Promise.all([get("sectores?select=*"),get("categorias?select=*"),get("productos?select=*")]);
// Unidades del SQL pendiente sin-sector-2026-12-30.sql: borrar cuando este aplicado.
const UN={136:["Frutilla","kg"],137:["Frutos rojos","kg"],134:["Menta","mazo"],130:["Ananá","lata"],131:["Durazno","lata"],127:["Naranja","cajon"],128:["Limón","cajon"],138:["Hielo","bolsa"],139:["Maracuyá","placa"],132:["Azúcar","kg"],133:["Banana","unidad"],129:["Bolsa sutil","bolsa"],140:["Sorbetes","nivel"],141:["Vasos descartables","tira"],142:["Café","kg"],143:["Leche","caja"],144:["Chocolates","unidad"]};
for(const p of prod) if(UN[p.id]){[p.nombre,p.unidad]=UN[p.id]; if([132,133,134].includes(p.id))p.permite_decimales=false;}
const b=await chromium.launch({executablePath:"/usr/bin/chromium"});
const c=await b.newContext({serviceWorkers:"block"}); const p=await c.newPage();
await mockAppServices(p,{authenticatedSupervisor:true});
await p.route("**/js/services/catalogoService.js*",r=>r.fulfill({contentType:"text/javascript",body:`
export const getSectores=async()=>${JSON.stringify(sec)};export const getCategorias=async()=>${JSON.stringify(cat)};
export const getProductos=async()=>${JSON.stringify(prod)}.filter(p=>p.activo!==false);export const getEmpleados=async()=>[];`}));
await p.addInitScript(()=>globalThis.print=()=>{});
await p.goto("http://127.0.0.1:8094/supervisor.html");
await p.click('[data-pestana="planillas"]'); await p.waitForTimeout(800);
await p.click("#btn-imprimir-planillas");
await p.emulateMedia({media:"print"}); await p.setViewportSize({width:794,height:1123});
const geo=await p.evaluate(()=>[...document.querySelectorAll(".planilla")].map(h=>{const o=h.getBoundingClientRect(),mm=o.width/210;
const c=e=>{const r=e.getBoundingClientRect();return [r.left-o.left,r.top-o.top,r.width,r.height].map(v=>+(v/mm).toFixed(3));};
return {marcas:[...h.querySelectorAll(".planilla-marca")].map(c),qr:c(h.querySelector(".planilla-qr")),modulos:h.querySelector(".planilla-qr").viewBox.baseVal.width-8,
filas:[...h.querySelectorAll(".planilla-fila")].map(f=>({nombre:f.querySelector("span").textContent,grupos:[...f.querySelectorAll(".planilla-grupos > div")].map(g=>({medio:g.classList.contains("planilla-medio"),nivel:g.parentElement.classList.contains("planilla-nivel"),cajas:[...g.querySelectorAll("i")].map(c)})).filter(g=>g.cajas.length)}))};}));
writeFileSync(process.argv[2],JSON.stringify(geo));
console.log("carillas",geo.length,"renglones",geo.map(g=>g.filas.length));
const pdf=(await p.pdf({preferCSSPageSize:true})).toString("latin1"); await b.close();
// Suma al PDF las opciones de impresion (los navegadores no las dejan elegir desde una pagina).
const ultimo=re=>[...pdf.matchAll(re)].at(-1)[1];
const raiz=ultimo(/\/Root (\d+) 0 R/g);
const catalogo=pdf.match(new RegExp(`\\n${raiz} 0 obj\\s*(<<[\\s\\S]*?>>)\\s*endobj`))[1];
const clave="/DisplayDocTitle true"; if(!catalogo.includes(clave)) throw new Error("El PDF cambio de formato");
const objeto=`${raiz} 0 obj\n${catalogo.replace(clave,`${clave}\n/PrintScaling /None\n/Duplex /DuplexFlipLongEdge\n/NumCopies 1`)}\nendobj\n`;
const desde=pdf.length+1;
writeFileSync(process.argv[3],Buffer.from(`${pdf}\n${objeto}xref\n${raiz} 1\n${String(desde).padStart(10,"0")} 00000 n \ntrailer\n<</Size ${ultimo(/\/Size (\d+)/g)} /Root ${raiz} 0 R /Prev ${ultimo(/startxref\s+(\d+)/g)}>>\nstartxref\n${desde+objeto.length}\n%%EOF\n`,"latin1"));
