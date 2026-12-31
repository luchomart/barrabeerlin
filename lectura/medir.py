# Mide la lectura contra datos/verdad.json con las reglas de la app. Uso: .venv-gpu/bin/python medir.py [carpeta]
import json, sys, torch
from examen import cargar, votar, D as GPU
C=json.load(open('datos/casilleros.json')); L=[c for c in C if c['imagen'] and c['tipo']=='digito']
R=cargar(sys.argv[1] if len(sys.argv)>1 else 'datos/redes')
conf,k,acuerdo,_=votar(R,torch.tensor([c['imagen'] for c in L],device=GPU).view(-1,1,28,28))
for c,a,b,q in zip(L,conf.tolist(),k.tolist(),acuerdo.tolist()): c['lee'],c['conf'],c['ac']='0123456789R'[b],a,q
D=[c for c in L if c['verdad'].isdigit()]; mal=[c for c in D if c['lee']!=c['verdad']]
print(f"redes {len(R)} | digitos sueltos: {len(D)-len(mal)} de {len(D)} bien")
for c in mal: print('  ',c['foto'],c['fila'],'era',c['verdad'],'leyo',c['lee'],f"{c['conf']:.2f} acuerdo {c['ac']:.2f}")
G={}
for c in C:
    if c['tipo']=='digito': G.setdefault((c['foto'],c['n'],c['grupo'],c['fila']),[]).append(c)
def leer(g,u):
    llenos=[bool(c['imagen']) for c in g]
    if not any(llenos): return '',None
    if not llenos[-1] or any(a and not b for a,b in zip(llenos,llenos[1:])): return None,'corrido'
    v=[c for c in g if c['imagen']]
    if any(c['lee']=='R' for c in v): return None,'raro'
    if min(c['conf'] for c in v)<u or min(c['ac'] for c in v)<1: return None,'dudoso'
    return ''.join(c['lee'] for c in v),None
for u in (.6,.7,.8,.9):
    ask={};bad=[];ok=vac=0
    for k_,g in G.items():
        t=''.join(c['verdad'] for c in g).strip('.'); r,m=leer(g,u)
        if m: ask.setdefault(m,[]).append(f'{k_[0]} {k_[3]}')
        elif r!=t: bad.append((k_,t,r))
        elif t: ok+=1
        else: vac+=1
    print(f"umbral {u}: vacios bien {vac}, numeros solos bien {ok}, pregunta {sum(map(len,ask.values()))} {({a:len(b) for a,b in ask.items()})}, MAL SIN AVISAR {len(bad)} {bad}")
    if u==.8: print('   dudosos:',ask.get('dudoso'))
