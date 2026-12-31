# Pasa la base austriaca CVL (300+ personas) a datos/cvl.npz con la misma limpieza que casillero.mjs.
# CVL es CC BY-NC: se usa SOLO para medir, nunca para entrenar. Uso: .venv-gpu/bin/python cvl.py
import glob, os, numpy as np
from PIL import Image
X, Y, W = [], [], []
def normal(t):
    ys, xs = np.nonzero(t > .35)
    if len(ys) < 8: return None
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1; lado = max(y1 - y0, x1 - x0) / 20; r = np.arange(28)
    def armar(ox, oy):
        s = np.zeros((28, 28))
        for a in (-1, 0, 1):
            for b in (-1, 0, 1):
                cx = np.floor((x0 + x1) / 2 + (r - 13.5 - ox + a / 3) * lado).astype(int); cy = np.floor((y0 + y1) / 2 + (r - 13.5 - oy + b / 3) * lado).astype(int)
                ok = ((cy >= y0) & (cy < y1))[:, None] & ((cx >= x0) & (cx < x1))[None]
                s += np.where(ok, t[np.clip(cy, 0, t.shape[0] - 1)][:, np.clip(cx, 0, t.shape[1] - 1)], 0)
        return s / 9
    c = armar(0, 0); s = c.sum(); return armar(13.5 - (c.sum(0) * r).sum() / s, 13.5 - (c.sum(1) * r).sum() / s)
for f in sorted(glob.glob('datos/bases/cvl/cvl-single-digits/*/*.png')):
    p = os.path.basename(f)[:-4].split('-'); g = np.asarray(Image.open(f).convert('L'), float)
    papel = np.percentile(g, 95); im = normal(np.clip((1 - g / papel - .1) / .3, 0, 1))
    if im is not None: X.append(im.astype(np.float32)); Y.append(int(p[0])); W.append(int(p[1]))
np.savez_compressed('datos/cvl.npz', X=np.stack(X), Y=np.array(Y), W=np.array(W)); print(len(X), 'digitos de', len(set(W)), 'personas')
g = np.stack([X[k * len(X) // 480] for k in range(480)]).reshape(20, 24, 28, 28).transpose(0, 2, 1, 3).reshape(560, 672); Image.fromarray((g * 255).astype('uint8')).resize((1344, 1120), 0).save('datos/cvl.png')
