# Lamina con los digitos que el grupo lee mal, de los mas seguros a los menos. Uso: ver_errores.py <carpeta>
import sys
from PIL import Image, ImageDraw
from examen import *
R = cargar(sys.argv[1]); x, y = cvl('prueba'); S = [votar(R, x[i:i + 3000]) for i in range(0, len(x), 3000)]; c, k = [torch.cat([s[j] for s in S]) for j in (0, 1)]
m = torch.nonzero(k != y)[:, 0]; m = m[c[m].argsort(descending=True)][:160]; im = Image.new('L', (16 * 72, 10 * 84), 40); dr = ImageDraw.Draw(im)
for n, i in enumerate(m.tolist()):
    X, Y = n % 16 * 72, n // 16 * 84; im.paste(Image.fromarray((x[i, 0].cpu().numpy() * 255).astype('uint8')).resize((68, 68)), (X, Y)); dr.text((X + 4, Y + 69), f'{y[i]}>{"0123456789R"[k[i]]} {c[i]:.2f}', fill=255)
im.save('datos/errores.png')
