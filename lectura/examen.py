# Toma examen a un grupo de redes. Uso: .venv-gpu/bin/python examen.py <carpeta> [prueba|final]
# CVL se parte por persona: "prueba" (mitad) sirve para elegir entre opciones; "final" se mira una sola vez al cerrar.
import glob, sys, numpy as np, torch, torch.nn.functional as F
from entrenar import Red, D
def cargar(carpeta):
    R = []
    for f in sorted(glob.glob(carpeta + '/red-*.pt')):
        e = torch.load(f, map_location=D); r = Red(e['w']).to(D); r.load_state_dict(e['red']); R.append(r.eval())
    return R
@torch.no_grad()
def votar(R, x, giros=(-.12, 0, .12)):
    """Promedio de todas las redes, y que parte de los votos coincide con el resultado."""
    P = []
    for r in R:
        for a in giros:
            T = torch.tensor([[1, a, 0], [0, 1, 0.]], device=D).expand(len(x), 2, 3)
            P.append(r(F.grid_sample(x, F.affine_grid(T, x.shape, align_corners=False), align_corners=False)).softmax(1))
    P = torch.stack(P); M = P.mean(0); c, k = M.max(1); return c, k, (P.argmax(2) == k).float().mean(0), P
def cvl(parte):
    d = np.load('datos/cvl.npz'); m = (d['W'] % 2 == 0) == (parte == 'prueba'); return torch.tensor(d['X'][m], device=D)[:, None].float(), torch.tensor(d['Y'][m], device=D).long()
if __name__ == '__main__':
    R = cargar(sys.argv[1]); x, y = cvl(sys.argv[2] if len(sys.argv) > 2 else 'prueba')
    for n, G in [('una red', R[:1]), (f'{len(R)} redes', R)][: 2 if len(R) > 1 else 1]:
        S = [votar(G, x[i:i + 3000]) for i in range(0, len(x), 3000)]; c, k, a = [torch.cat([s[j] for s in S]) for j in range(3)]
        print(f'{n}: {(k == y).float().mean():.4%} bien de {len(y)}')
        for t in (.5, .6, .7, .8, .9, .95):
            ok = (c > t) & (a == 1) & (k < 10); mal = ok & (k != y); print(f'   umbral {t}: lee solo {ok.float().mean():.1%}, mal sin avisar {int(mal.sum())} = {mal.sum() / ok.sum():.3%}')
    e = torch.zeros(10, 11, dtype=int); [e.__setitem__((i, j), int(((y == i) & (k == j)).sum())) for i in range(10) for j in range(11)]
    e[range(10), range(10)] = 0; v = e.flatten().topk(8); print('confusiones (era>leyo):', ' '.join(f'{i // 11}>{"0123456789R"[i % 11]}:{n}' for n, i in zip(v[0].tolist(), v[1].tolist())))
