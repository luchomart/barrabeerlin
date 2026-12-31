# Junta las bases publicas de letra manuscrita en datos/bases.npz. Uso: .venv/bin/python bases.py
# - EMNIST (NIST, dominio publico): 240.000 digitos y letras (las letras enseñan que es "raro").
# - UJI Pen Characters v2 (CC BY 4.0): 60 personas de España escribiendo dentro de casilleros, como trazos.
# - Pendigits (CC BY 4.0): 44 personas, tambien trazos. - Optdigits (CC BY 4.0): 43 personas, imagenes.
import gzip, re, subprocess, numpy as np
B = 'datos/bases/'
def idx(n, o): return np.frombuffer(gzip.open(f'{B}emnist/gzip/emnist-{n}-ubyte.gz').read(), np.uint8, offset=o)
def imagenes(n): return idx(n, 16).reshape(-1, 28, 28).transpose(0, 2, 1).copy()  # EMNIST viene acostado
P = 48  # puntos por digito
def trazos(lista):
    """Lleva los trazos a P segmentos (y0,x0,y1,x1) en una caja de lado 1 centrada en 0."""
    lista = [np.array(t, float).reshape(-1, 2)[:, ::-1] for t in lista if len(t) >= 2]
    todo = np.concatenate(lista); lo, hi = todo.min(0), todo.max(0); lado = max((hi - lo).max(), 1e-6)
    lista = [(t - (lo + hi) / 2) / lado for t in lista]
    largos = np.array([np.linalg.norm(np.diff(t, axis=0), axis=1).sum() + .02 for t in lista])
    cupos = np.maximum(1, np.floor(largos / largos.sum() * P)).astype(int)
    while cupos.sum() > P: cupos[cupos.argmax()] -= 1
    cupos[largos.argmax()] += P - cupos.sum()
    seg = []
    for t, n in zip(lista, cupos):
        d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(t, axis=0), axis=1))] if len(t) > 1 else np.zeros(1)
        s = np.linspace(0, d[-1], n + 1); q = np.stack([np.interp(s, d, t[:, k]) for k in (0, 1)], 1)
        seg.append(np.c_[q[:-1], q[1:]])
    return np.concatenate(seg).astype(np.float32)
S, SY, SF, letras = [], [], [], []
txt = open(B + 'uji/ujipenchars2.txt', encoding='latin1').read()
for m in re.finditer(r'WORD (\S+) (\S+)\n\s*NUMSTROKES \d+\n((?:\s*POINTS.*\n?)+)', txt):
    pts = [[int(v) for v in l.split('#')[1].split()] for l in m[3].strip().splitlines()]
    pts = [[(a, b) for a, b in zip(p[::2], p[1::2])] for p in pts]; pts = [p * 2 if len(p) == 1 else p for p in pts]
    if m[1].isdigit(): S.append(trazos(pts)); SY.append(int(m[1])); SF.append(0)
    elif m[1] in set('EHMNRWXwx') : letras.append(trazos(pts))
print('uji', len(S), 'letras', len(letras))
for f in ('tra', 'tes'):
    txt = subprocess.run(['zcat', f'{B}pendigits/pendigits-orig.{f}.Z'], capture_output=True).stdout.decode('latin1')
    for b in txt.split('.SEGMENT DIGIT')[1:]:
        y = int(re.search(r'"(\d)"', b)[1]); pts = [[(int(a), -int(c)) for a, c in re.findall(r'(-?\d+)\s+(-?\d+)', p.split('.PEN_UP')[0])] for p in b.split('.PEN_DOWN')[1:]]
        pts = [p * 2 if len(p) == 1 else p for p in pts if p]
        if pts: S.append(trazos(pts)); SY.append(y); SF.append(1)
print('con pendigits', len(S))
O, OY = [], []
for f in ('tra', 'cv', 'wdep', 'windep'):
    txt = subprocess.run(['zcat', f'{B}optdigits/optdigits-orig.{f}.Z'], capture_output=True).stdout.decode()
    for m in re.finditer(r'((?:[01]{32}\n){32})\s*(\d)', txt):
        O.append(np.array([[int(c) for c in l] for l in m[1].split()], np.uint8) * 255); OY.append(int(m[2]))
print('optdigits', len(O))
L = imagenes('letters-train-images-idx3'); LY = idx('letters-train-labels-idx1', 8)
sirve = np.isin(LY, [ord(c) - 64 for c in 'EHMNRWX']); L = L[sirve]  # letras que no se confunden con un digito
np.savez('datos/bases.npz', E=imagenes('digits-train-images-idx3'), EY=idx('digits-train-labels-idx1', 8), T=imagenes('digits-test-images-idx3'), TY=idx('digits-test-labels-idx1', 8),
    S=np.stack(S), SY=np.array(SY), SF=np.array(SF), LS=np.stack(letras), O=np.stack(O), OY=np.array(OY), L=L)
