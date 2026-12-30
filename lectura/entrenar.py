# Entrena el lector de digitos (0-9 y 10 = "raro": dos cifras, tachado, garabato). Uso: .venv/bin/python entrenar.py [epocas]
import gzip,json,math,sys,time,numpy as np,torch,torch.nn as nn,torch.nn.functional as F
S=int(sys.argv[2]) if len(sys.argv)>2 else 7; torch.manual_seed(S); torch.set_num_threads(2); t0=time.time()
def leer(n,o): return np.frombuffer(gzip.open(f'datos/{n}-ubyte.gz').read(),np.uint8,offset=o)
X=torch.tensor(leer('train-images-idx3',16).reshape(-1,1,28,28).copy()).float()/255; Y=torch.tensor(leer('train-labels-idx1',8).copy()).long()
Xt=torch.tensor(leer('t10k-images-idx3',16).reshape(-1,1,28,28).copy()).float()/255; Yt=torch.tensor(leer('t10k-labels-idx1',8).copy()).long()
g=torch.stack(torch.meshgrid(torch.arange(28.),torch.arange(28.),indexing='ij'),-1)
def trazo(p,q,r):  # segmentos p->q (n,2) en (y,x), grosor r (n)
    d=(q-p)[:,None,None]; v=g[None]-p[:,None,None]; t=((v*d).sum(-1)/(d*d).sum(-1).clamp_min(1e-3)).clamp(0,1)
    return (1.2-((v-t[...,None]*d).norm(dim=-1)-r[:,None,None])).clamp(0,1)[:,None]
def u(n,a,b): return torch.rand(n)*(b-a)+a
def pt(n,y0,y1,x0,x1): return torch.stack([u(n,y0,y1),u(n,x0,x1)],-1)
def centrar(x):  # como casillero.mjs: caja de 20 y centro de masa
    n=len(x); m=(x[:,0]>.3).float(); ys=m.amax(2); xs=m.amax(1); r=torch.arange(28.)
    y0=torch.where(ys>0,r,99.).amin(1);y1=torch.where(ys>0,r,-1.).amax(1);x0=torch.where(xs>0,r,99.).amin(1);x1=torch.where(xs>0,r,-1.).amax(1)
    e=(torch.maximum(y1-y0,x1-x0)+1).clamp(4,40)/20; T=torch.zeros(n,2,3); T[:,0,0]=e;T[:,1,1]=e;T[:,0,2]=((x0+x1)/2-13.5)/14;T[:,1,2]=((y0+y1)/2-13.5)/14
    x=F.grid_sample(x,F.affine_grid(T,x.shape,align_corners=False),align_corners=False)
    s=x.sum((1,2,3)).clamp_min(1e-3); cy=(x[:,0].sum(2)*r).sum(1)/s; cx=(x[:,0].sum(1)*r).sum(1)/s
    T=torch.zeros(n,2,3);T[:,0,0]=1;T[:,1,1]=1;T[:,0,2]=(cx-13.5)/14;T[:,1,2]=(cy-13.5)/14
    return F.grid_sample(x,F.affine_grid(T,x.shape,align_corners=False),align_corners=False)
def deformar(x):
    n=len(x); a=u(n,-.24,.24); sx=u(n,.8,1.25); sy=u(n,.9,1.12); sh=u(n,-.25,.25); T=torch.zeros(n,2,3)
    T[:,0,0]=a.cos()*sx;T[:,0,1]=-a.sin()+sh;T[:,1,0]=a.sin();T[:,1,1]=a.cos()*sy
    w=F.affine_grid(T,x.shape,align_corners=False)+F.interpolate(torch.randn(n,2,4,4)*.05,size=28,mode='bicubic').permute(0,2,3,1)
    x=F.grid_sample(x,w,align_corners=False); k=torch.rand(n)
    fino=-F.max_pool2d(-x,2,1,0); fino=F.pad(fino,(0,1,0,1)); grueso=F.max_pool2d(x,3,1,1)
    x=torch.where((k<.4)[:,None,None,None],fino,torch.where((k>.93)[:,None,None,None],grueso,x)); return x
def lote(i):
    x=X[i].clone(); y=Y[i].clone(); n=len(i); q=torch.rand(n)
    m=(y==7)&(q<.45); c=int(m.sum())  # siete con barra
    if c: x[m]=torch.maximum(x[m],trazo(pt(c,12,16,7,11),pt(c,11,16,18,22),u(c,.3,1)))
    m=(y==0)&(q<.3); c=int(m.sum())  # cero cruzado
    if c: x[m]=torch.maximum(x[m],trazo(pt(c,20,26,3,8),pt(c,2,8,20,25),u(c,.3,1)))
    m=(y==1)&(q<.6); c=int(m.sum())  # uno con visera, y a veces con base
    if c:
        top=pt(c,3,6,13,18); r=u(c,.3,1.2); base=torch.stack([u(c,22,25),top[:,1]+u(c,-3,2)],-1); vis=top+torch.stack([u(c,4,15),-u(c,3,8)],-1)
        d=torch.maximum(trazo(top,base,r),trazo(top,vis,r)); s=trazo(base+torch.tensor([0.,-5.]),base+torch.tensor([0.,5.]),r)
        x[m]=torch.where((torch.rand(c)<.25)[:,None,None,None],torch.maximum(d,s),d)
    x=deformar(x)
    m=q>.86; c=int(m.sum()); j=torch.randint(0,len(X),(c,))  # raros
    A=torch.zeros(c,2,3);A[:,0,0]=u(c,1.7,2.3);A[:,1,1]=u(c,1,1.3);B=A.clone();A[:,0,2]=u(c,.75,1.05);B[:,0,2]=-u(c,.75,1.05)
    dos=torch.maximum(F.grid_sample(x[m],F.affine_grid(A,(c,1,28,28),align_corners=False),align_corners=False),F.grid_sample(deformar(X[j]),F.affine_grid(B,(c,1,28,28),align_corners=False),align_corners=False))
    ray=torch.zeros(c,1,28,28)
    for k in range(5):
        a=pt(c,4,24,1,7);b=torch.stack([a[:,0]+u(c,-6,6),u(c,20,27)],-1); ray=torch.maximum(ray,trazo(a,b,u(c,.3,1))*(torch.rand(c)<(.95 if k<2 else .55))[:,None,None,None])
    tach=torch.where((torch.rand(c)<.7)[:,None,None,None],torch.maximum(ray,x[m]),ray)
    x[m]=torch.where((torch.rand(c)<.6)[:,None,None,None],dos,tach); y[m]=10
    x=centrar(x); return (x*u(n,.6,1.3)[:,None,None,None]+torch.randn_like(x)*.03).clamp(0,1),y
class Red(nn.Module):
    def __init__(s):
        super().__init__(); s.c=nn.ModuleList([nn.Conv2d(1,16,3,padding=1),nn.Conv2d(16,16,3,padding=1),nn.Conv2d(16,32,3,padding=1),nn.Conv2d(32,32,3,padding=1)]); s.f=nn.Linear(32*49,64); s.o=nn.Linear(64,11)
    def forward(s,x):
        x=F.max_pool2d(F.relu(s.c[1](F.relu(s.c[0](x)))),2); x=F.max_pool2d(F.relu(s.c[3](F.relu(s.c[2](x)))),2)
        return s.o(F.dropout(F.relu(s.f(x.flatten(1))),.3,s.training))
E=int(sys.argv[1]) if len(sys.argv)>1 else 4; B=128; red=Red(); N=len(X)//B; op=torch.optim.AdamW(red.parameters(),2e-3,weight_decay=1e-3); sch=torch.optim.lr_scheduler.OneCycleLR(op,4e-3,total_steps=E*N)
for e in range(E):
    red.train(); P=torch.randperm(len(X)); ac=0
    for b in range(N):
        x,y=lote(P[b*B:b*B+B]); l=F.cross_entropy(red(x),y,label_smoothing=.03); op.zero_grad(); l.backward(); op.step(); sch.step(); ac+=l.item()
    red.eval()
    with torch.no_grad(): print(f'epoca {e+1} perdida {ac/N:.3f} mnist {(red(centrar(Xt)).argmax(1)==Yt).float().mean():.4f} {time.time()-t0:.0f}s',flush=True)
torch.save(red.state_dict(),f"datos/red-{S}.pt")
