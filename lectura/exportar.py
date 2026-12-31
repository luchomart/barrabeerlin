# Pasa las redes chicas a un archivo unico para el navegador (pesos en int8, un factor por canal).
# Uso: .venv-gpu/bin/python exportar.py <carpeta> <salida.bin>
import json, struct, sys, numpy as np, torch
from examen import cargar, D
R = [r.cpu() for r in cargar(sys.argv[1])]; capas, datos, pos = [], [], 0
def guardar(a):
    global pos
    b = a.tobytes(); b += b'\0' * (-len(b) % 4); datos.append(b); p = pos; pos += len(b); return p
for r in R:
    red = []
    for m in list(r.c) + [r.f, r.o]:
        if isinstance(m, torch.nn.MaxPool2d): red.append({'t': 'mitad'}); continue
        if isinstance(m, torch.nn.Sequential):  # convolucion + normalizacion fundidas en una sola cuenta
            c, n = m[0], m[1]; k = n.weight / (n.running_var + n.eps).sqrt(); W = c.weight * k[:, None, None, None]; b = n.bias - n.running_mean * k; t = 'conv'
        else: W, b, t = m.weight, m.bias, 'densa'
        W = W.detach().numpy(); b = b.detach().numpy().astype('<f4'); f = np.abs(W.reshape(len(W), -1)).max(1).clip(1e-9) / 127
        q = np.round(W.reshape(len(W), -1) / f[:, None]).astype(np.int8)
        red.append({'t': t, 'sale': W.shape[0], 'entra': W.shape[1], 'w': guardar(q), 'f': guardar(f.astype('<f4')), 'b': guardar(b)})
    capas.append(red)
cab = json.dumps({'version': 1, 'redes': capas}).encode(); cab += b' ' * (-(len(cab) + 4) % 4)
open(sys.argv[2], 'wb').write(struct.pack('<I', len(cab)) + cab + b''.join(datos)); print(sys.argv[2], len(cab) + 4 + pos, 'bytes', len(R), 'redes')
