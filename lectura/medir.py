# Mide la lectura contra datos/verdad.json con las reglas de la app. Uso: .venv/bin/python medir.py
import glob,json,torch,torch.nn as nn,torch.nn.functional as F
src=open('entrenar.py').read(); exec(src[src.index('class Red'):src.index('E=int(sys')])
C=json.load(open('datos/casilleros.json')); L=[c for c in C if c['imagen'] and c['tipo']=='digito']
x=torch.tensor([c['imagen'] for c in L]).view(-1,1,28,28); P=[]
for f in sorted(glob.glob('datos/red-*.pt')):
    r=Red(); r.load_state_dict(torch.load(f)); r.eval()
    # Cada red mira el digito tal cual y apenas inclinado a cada lado: si cambia de idea, hay duda.
    with torch.no_grad():
        for a in (-.12,0,.12):
            T=torch.tensor([[1,a,0],[0,1,0.]]).expand(len(x),2,3); P.append(r(F.grid_sample(x,F.affine_grid(T,x.shape,align_corners=False),align_corners=False)).softmax(1))
P=torch.stack(P); M=P.mean(0); conf,k=M.max(1); acuerdo=(P.argmax(2)==k).float().mean(0)
for c,a,b,q in zip(L,conf.tolist(),k.tolist(),acuerdo.tolist()): c['lee'],c['conf'],c['ac']='0123456789R'[b],a,q
D=[c for c in L if c['verdad'].isdigit()]; mal=[c for c in D if c['lee']!=c['verdad']]
print(f"redes {len(P)//3} | digitos sueltos: {len(D)-len(mal)} de {len(D)} bien")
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
