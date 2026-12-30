// Arma docs/sql/pendientes/pegar.html: los SQL sin aplicar, con boton para copiar. Uso: npm run sql
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const CARPETA = fileURLToPath(new URL("../docs/sql/pendientes/", import.meta.url));
const config = readFileSync(new URL("../js/config.js", import.meta.url), "utf8");
const proyecto = config.match(/https:\/\/(\w+)\.supabase\.co/)[1];
const editor = `https://supabase.com/dashboard/project/${proyecto}/sql/new`;
const escapar = (texto) =>
  texto.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");

const archivos = readdirSync(CARPETA).filter((nombre) => nombre.endsWith(".sql")).sort();
const tarjetas = archivos.map((nombre, i) => {
  const sql = readFileSync(CARPETA + nombre, "utf8");
  const titulo = sql.split("\n")[0].replace(/^-- (Stock Barra )?/, "");
  // El comentario "-- Verificacion: deberia mostrar ..." de cada archivo.
  const esperado = (sql.match(/^-- Verificacion:((?:.*\n)(?:-- (?!=).*\n)*)/m)?.[1] || "")
    .replace(/\n-- */g, " ")
    .trim();

  return `<section>
  <h2>${i + 1}. ${escapar(titulo)}</h2>
  <p class="archivo">${escapar(nombre)}</p>
  <button type="button" data-copiar="sql-${i}">Copiar SQL</button>
  <p><strong>Al correrlo:</strong> ${escapar(esperado) || "sin verificación escrita"}</p>
  <details><summary>Ver el SQL</summary><pre id="sql-${i}">${escapar(sql)}</pre></details>
</section>`;
});

writeFileSync(
  `${CARPETA}pegar.html`,
  `<!doctype html>
<html lang="es">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>SQL para pegar en Supabase</title>
<style>
  :root { color-scheme: dark; }
  body { max-width: 720px; margin: 0 auto; padding: 32px 20px; background: #0d0f12; color: #edf0f5; font: 16px/1.5 system-ui, sans-serif; }
  h1 { font-size: 1.6rem; margin: 0 0 8px; }
  h2 { font-size: 1.1rem; margin: 0; }
  a { color: #7fb2ff; }
  section { margin-top: 20px; padding: 20px; border: 1px solid #2c313c; border-radius: 12px; background: #171a21; }
  .archivo { margin: 2px 0 14px; color: #a3abbd; font: 0.85rem ui-monospace, monospace; }
  button { padding: 12px 20px; border: 0; border-radius: 8px; background: #00e676; color: #04130b; font: inherit; font-weight: 700; cursor: pointer; }
  button.listo { background: #2c313c; color: #edf0f5; }
  :focus-visible { outline: 2px solid #7fb2ff; outline-offset: 2px; }
  summary { cursor: pointer; color: #a3abbd; }
  pre { max-height: 380px; overflow: auto; padding: 12px; border-radius: 8px; background: #0d0f12; font-size: 0.8rem; }
</style>
<h1>SQL para pegar en Supabase</h1>
${
  archivos.length
    ? `<p>Copiá uno, pegalo en el <a href="${editor}" target="_blank" rel="noopener">SQL Editor</a> y tocá Run. De a uno y en orden. Si da error, no se aplica nada de ese archivo: pasale el mensaje a Claude.</p>`
    : "<p>No queda ninguno pendiente.</p>"
}
${tarjetas.join("\n")}
<script>
  document.addEventListener("click", async ({ target }) => {
    if (!target.dataset.copiar) return;
    const texto = document.getElementById(target.dataset.copiar).textContent;
    try {
      await navigator.clipboard.writeText(texto);
      target.textContent = "Copiado ✓ (copiar de nuevo)";
      target.classList.add("listo");
    } catch {
      target.textContent = "No se pudo: abrí «Ver el SQL» y copialo a mano";
    }
  });
</script>
</html>
`,
);
console.log(`${CARPETA}pegar.html: ${archivos.length} pendientes`);
