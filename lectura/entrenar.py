# Entrena un lector de digitos (0-9 y 10 = "raro": dos cifras, tachado, letra, garabato).
# Uso: .venv-gpu/bin/python entrenar.py <semilla> [pasos] [ancho] [carpeta]   (antes: bases.py)
# Las fotos de la planilla NO se usan aca: son el examen.
import math, os, sys, time
os.environ.setdefault('HSA_OVERRIDE_GFX_VERSION', '10.3.0')  # la RX 6700 XT no esta en la lista oficial de ROCm
import numpy as np, torch, torch.nn as nn, torch.nn.functional as F
D = 'cuda' if torch.cuda.is_available() else 'cpu'
N = 40  # lienzo de trabajo; al final todo pasa a 28x28 como en casillero.mjs
def u(n, a, b): return torch.rand(n, device=D) * (b - a) + a
def pt(n, y0, y1, x0, x1): return torch.stack([u(n, y0, y1), u(n, x0, x1)], -1)
def v(x): return x[:, None, None, None]
def eje(n): return torch.arange(n, device=D, dtype=torch.float32)

class Red(nn.Module):
    def __init__(s, w=32):
        super().__init__()
        c = lambda a, b: nn.Sequential(nn.Conv2d(a, b, 3, padding=1, bias=False), nn.BatchNorm2d(b), nn.ReLU())
        s.c = nn.Sequential(c(1, w), c(w, w), nn.MaxPool2d(2), c(w, 2 * w), c(2 * w, 2 * w), nn.MaxPool2d(2), c(2 * w, 3 * w), c(3 * w, 3 * w))
        s.f = nn.Linear(3 * w * 49, 96); s.o = nn.Linear(96, 11)
    def forward(s, x):
        x = x / x.amax((1, 2, 3), True).clamp_min(.2)  # la tinta mas fuerte siempre vale 1
        return s.o(F.dropout(F.relu(s.f(F.dropout(s.c(x).flatten(1), .2, s.training))), .4, s.training))

def dibujar(seg, r, lado):
    """seg (n,k,4) en caja de lado 1; r = medio grosor en pixeles; lado = tamaño en pixeles."""
    n = len(seg); g = torch.stack(torch.meshgrid(eje(N), eje(N), indexing='ij'), -1).view(1, 1, -1, 2)
    s = seg * lado[:, None, None] + N / 2 - .5; p, q = s[:, :, None, :2], s[:, :, None, 2:]
    d = q - p; t = (((g - p) * d).sum(-1) / (d * d).sum(-1).clamp_min(1e-4)).clamp(0, 1)
    dist = ((g - p - t[..., None] * d) ** 2).sum(-1).amin(1).clamp_min(1e-8).sqrt()
    return (r[:, None] + .5 - dist).clamp(0, 1).view(n, 1, N, N)

def mover(seg):
    """Cambia la letra: inclina, estira, gira y ondula los trazos, sin tocar el grosor."""
    n = len(seg); p = seg.reshape(n, -1, 2); y, x = p[..., 0], p[..., 1]
    f = lambda a, b: u(n, a, b)[:, None]
    dx = f(0, .07) * torch.sin(y * f(2, 8) + f(0, 6.3)) + f(0, .03) * torch.sin(y * f(8, 16) + f(0, 6.3))
    dy = f(0, .05) * torch.sin(x * f(2, 8) + f(0, 6.3)); x = x + dx; y = y + dy
    a = f(-.22, .22); x = x * f(.6, 1.3) + y * f(-.35, .35)
    y, x = y * a.cos() - x * a.sin(), y * a.sin() + x * a.cos()
    return torch.stack([y, x], -1).view(n, -1, 4)

def centrar(x, sale=28):  # como casillero.mjs: caja de 20 y centro de masa en 28x28
    n, k = len(x), x.shape[-1]; m = (x[:, 0] > .3).float(); ys, xs, r = m.amax(2), m.amax(1), eje(k)
    y0 = torch.where(ys > 0, r, 99.).amin(1); y1 = torch.where(ys > 0, r, -1.).amax(1); x0 = torch.where(xs > 0, r, 99.).amin(1); x1 = torch.where(xs > 0, r, -1.).amax(1)
    vacio = y1 < 0; y0, y1, x0, x1 = [torch.where(vacio, torch.full_like(q, w), q) for q, w in ((y0, 5.), (y1, 25.), (x0, 5.), (x1, 25.))]
    esc = (torch.maximum(y1 - y0, x1 - x0) + 1).clamp_min(4) / 20 * sale / k
    def corte(img, cx, cy, e, m):
        T = torch.zeros(n, 2, 3, device=D); T[:, 0, 0] = e; T[:, 1, 1] = e; T[:, 0, 2] = (cx - (m - 1) / 2) / (m / 2); T[:, 1, 2] = (cy - (m - 1) / 2) / (m / 2)
        return F.grid_sample(img, F.affine_grid(T, (n, 1, sale, sale), align_corners=False), align_corners=False)
    x = corte(x, (x0 + x1) / 2, (y0 + y1) / 2, esc, k)
    s = x.sum((1, 2, 3)).clamp_min(1e-3); r = eje(sale)
    return corte(x, (x[:, 0].sum(1) * r).sum(1) / s, (x[:, 0].sum(2) * r).sum(1) / s, torch.ones(n, device=D), sale)

def torcer(x):  # deformacion para las bases que vienen como imagen
    n = len(x); a = u(n, -.22, .22); T = torch.zeros(n, 2, 3, device=D)
    T[:, 0, 0] = a.cos() * u(n, .8, 1.5); T[:, 0, 1] = -a.sin() + u(n, -.3, .3); T[:, 1, 0] = a.sin(); T[:, 1, 1] = a.cos() * u(n, .9, 1.1)
    g = F.affine_grid(T, (n, 1, N, N), align_corners=False) + F.interpolate(torch.randn(n, 2, 4, 4, device=D) * .045, size=N, mode='bicubic').permute(0, 2, 3, 1)
    return F.grid_sample(x, g, align_corners=False)

def seg1(p, q): return torch.cat([p, q], -1)[:, None]
def birome(x):
    """Lo que le pasa a la tinta en la foto: grosor, trazo cortado, desenfoque, contraste y ruido."""
    n = len(x); k = torch.rand(n, device=D)
    x = torch.where(v(k < .12), -F.max_pool2d(-x, 3, 1, 1) * .6 + x * .4, torch.where(v(k > .9), F.max_pool2d(x, 3, 1, 1), x))
    m = F.interpolate(torch.randn(n, 1, 7, 7, device=D), size=N, mode='bicubic'); x = x * (1 - v(u(n, 0, .8) * (torch.rand(n, device=D) < .35)) * torch.sigmoid(m * 4 - 2.5))
    b = F.avg_pool2d(x, 3, 1, 1, count_include_pad=False); x = torch.lerp(x, b, v(u(n, 0, 1)))
    b = F.avg_pool2d(x, 3, 1, 1, count_include_pad=False); return torch.lerp(x, b, v(u(n, 0, 1) * (torch.rand(n, device=D) < .3)))

def casillero(x):
    """A veces el borde del casillero corta una punta del numero, o deja un pedacito de linea."""
    n = len(x); m = (x[:, 0] > .3).float(); r = eje(N); cual = torch.rand(n, device=D); g = torch.rand(n, device=D) * .13
    filas, cols = m.amax(2), m.amax(1); y0 = torch.where(filas > 0, r, 99.).amin(1); y1 = (filas * r).amax(1); x0 = torch.where(cols > 0, r, 99.).amin(1); x1 = (cols * r).amax(1)
    Y, X = r.view(1, 1, N, 1), r.view(1, 1, 1, N); alto, ancho = y1 - y0, x1 - x0
    corte = torch.where(v(cual < .06), Y > v(y1 - g * alto), torch.where(v(cual < .1), Y < v(y0 + g * alto), torch.where(v(cual < .13), X > v(x1 - g * ancho), X < v(x0 + g * ancho) - 99 * v(cual >= .16))))
    x = x * ~corte; q = torch.rand(n, device=D); p = u(n, 4, 34); largo = u(n, 2, 9)
    lin = ((Y - v(y1 + u(n, 0, 3))).abs() < .8) & ((X - v(p)).abs() < v(largo)); lin2 = ((X - v(x1 + u(n, 0, 3))).abs() < .8) & ((Y - v(p)).abs() < v(largo))
    return torch.maximum(x, (torch.where(v(q < .025), lin, lin2 & v(q < .05)) * v(u(n, .3, .9))))

class Datos:
    def __init__(s):
        d = np.load('datos/bases.npz'); t = lambda k: torch.tensor(d[k], device=D)
        s.E, s.EY, s.S, s.SY, s.O, s.OY, s.L, s.LS, s.T, s.TY = t('E'), t('EY').long(), t('S'), t('SY').long(), t('O'), t('OY').long(), t('L'), t('LS'), t('T'), t('TY').long()
        s.uji = torch.tensor(np.flatnonzero(d['SF'] == 0), device=D); s.pen = torch.tensor(np.flatnonzero(d['SF'] == 1), device=D)
    def de_trazos(s, n):
        a = n // 2; i = torch.cat([s.uji[torch.randint(len(s.uji), (a,), device=D)], s.pen[torch.randint(len(s.pen), (n - a,), device=D)]])
        y = s.SY[i]; seg = s.S[i]; q = torch.rand(n, device=D); nada = seg[:, :1]
        barra = seg1(pt(n, -.1, .12, -.4, -.1), pt(n, -.15, .1, .2, .5)); cruz = seg1(pt(n, .3, .6, -.5, -.2), pt(n, -.6, -.3, .2, .5))
        mas = torch.where(((y == 7) & (i >= len(s.uji)) & (q < .4))[:, None, None], barra, torch.where(((y == 0) & (q < .25))[:, None, None], cruz, nada))
        # Unos dibujados: palo, visera corta o larga y a veces base.
        uno = (y == 1) & (q < .35); c = int(uno.sum()); seg = torch.cat([seg, mas], 1)
        if c:
            top = pt(c, -.5, -.42, 0, .12); pie = torch.stack([u(c, .42, .5), top[:, 1] + u(c, -.12, .08)], -1); vis = top + torch.stack([u(c, .08, .5), -u(c, .1, .42)], -1)
            b = u(c, .1, .3)[:, None] * torch.tensor([0., 1.], device=D); hay = (torch.rand(c, device=D) < .25)[:, None]; sv = (torch.rand(c, device=D) < .8)[:, None]
            gancho = torch.where((torch.rand(c, device=D) < .3)[:, None], vis + torch.stack([u(c, -.14, .06), -u(c, .04, .2)], -1), vis)
            dib = torch.cat([seg1(top, pie), seg1(torch.where(sv, vis, pie), torch.where(sv, gancho, pie)), seg1(top, torch.where(sv, vis, pie)), seg1(torch.where(hay, pie - b, pie), torch.where(hay, pie + b, pie))], 1)
            seg[uno] = dib[:, torch.arange(seg.shape[1], device=D) % 4]
        return dibujar(mover(seg), u(n, .35, 1.) * u(n, .8, 2.), u(n, 24, 30)), y
    def de_imagenes(s, n):
        a = n * 9 // 10; i = torch.randint(len(s.E), (a,), device=D); j = torch.randint(len(s.O), (n - a,), device=D)
        x = torch.cat([F.pad(s.E[i][:, None].float() / 255, (6,) * 4), F.pad(s.O[j][:, None].float() / 255, (4,) * 4)]); y = torch.cat([s.EY[i], s.OY[j]])
        k = torch.rand(n, device=D); fino = -F.max_pool2d(-x, 2, 1, 0); x = torch.where(v(k < .55), F.pad(fino, (0, 1, 0, 1)), x)  # EMNIST viene mas gordo que una birome
        return torcer(x), y
    def raros(s, n):
        a = n // 2; b = n // 4; c = n - a - b
        x1, _ = s.de_trazos(a); x2, _ = s.de_trazos(a); i1, _ = s.de_imagenes(a); i2, _ = s.de_imagenes(a); q = v(torch.rand(a, device=D) < .5); x1, x2 = torch.where(q, i1, x1), torch.where(q, i2, x2)
        x1, x2 = [centrar(z, N) for z in (x1, x2)]
        def corte(img, lado):
            T = torch.zeros(a, 2, 3, device=D); T[:, 0, 0] = u(a, 1.8, 2.8); T[:, 1, 1] = u(a, 1., 1.6); T[:, 0, 2] = lado * u(a, .5, 1.); T[:, 1, 2] = u(a, -.2, .2)
            return F.grid_sample(img, F.affine_grid(T, (a, 1, N, N), align_corners=False), align_corners=False)
        dos = torch.maximum(corte(x1, 1), corte(x2, -1))
        ray = torch.cat([seg1(pt(b, -.45, .45, -.6, -.3), pt(b, -.45, .45, .3, .6)) for _ in range(6)], 1); k = torch.randint(1, 7, (b,), device=D)
        ray = torch.where((torch.arange(6, device=D)[None] < k[:, None])[..., None], ray, ray[:, :1]); ray[:, :, [0, 2]] *= torch.where(k < 2, .3, 1.)[:, None, None]  # una raya sola es raro si es un guion; parada puede ser un 1
        r = dibujar(ray, u(b, .4, 1.6), u(b, 22, 32))
        base = torch.cat([self_[0] for self_ in (s.de_trazos(b),)]); con = v((k >= 2) & (torch.rand(b, device=D) < .7)); tach = torch.where(con, torch.maximum(r, base), torch.where(v(k < 2), r * 1., r))
        h = c // 2; l1 = dibujar(mover(s.LS[torch.randint(len(s.LS), (h,), device=D)]), u(h, .4, 1.4), u(h, 22, 30))
        l2 = torcer(F.pad(s.L[torch.randint(len(s.L), (c - h,), device=D)][:, None].float() / 255, (6,) * 4))
        return torch.cat([dos, tach, l1, l2]), torch.full((n,), 10, device=D)
    def lote(s, n):
        r = n // 8; t = (n - r) // 2; x, y = zip(s.de_trazos(t), s.de_imagenes(n - r - t), s.raros(r)); x, y = torch.cat(x), torch.cat(y)
        x = birome(casillero(x)); x = x / x.amax((1, 2, 3), True).clamp_min(.05); x = centrar(x); x = x * v(u(n, .55, 1.4)) + torch.randn_like(x) * v(u(n, 0, .05)); return x.clamp(0, 1), y

if __name__ == '__main__':
    S = int(sys.argv[1]); pasos = int(sys.argv[2]) if len(sys.argv) > 2 else 20000; w = int(sys.argv[3]) if len(sys.argv) > 3 else 32
    sal = sys.argv[4] if len(sys.argv) > 4 else 'datos/redes'; os.makedirs(sal, exist_ok=True); torch.manual_seed(S); d = Datos(); t0 = time.time()
    if S == 0:  # muestra de lo que ve la red
        from PIL import Image
        x, y = d.lote(400); im = F.pad(x, (1, 1, 1, 1), value=.4).view(20, 20, 30, 30).permute(0, 2, 1, 3).reshape(600, 600); print(y.view(20, 20).tolist())
        Image.fromarray((im.cpu().numpy() * 255).astype('uint8')).resize((1200, 1200), 0).save('datos/muestra.png'); sys.exit()
    red = Red(w).to(D); media = Red(w).to(D); media.load_state_dict(red.state_dict())  # promedio de los ultimos pasos: mas estable que la red suelta
    op = torch.optim.AdamW(red.parameters(), 2e-3, weight_decay=.02); sch = torch.optim.lr_scheduler.OneCycleLR(op, 3e-3, total_steps=pasos, pct_start=.1); ac = 0.; esc = torch.amp.GradScaler(D)
    for p in range(1, pasos + 1):
        x, y = d.lote(512)
        with torch.autocast(D, torch.float16, enabled=D == 'cuda'): l = F.cross_entropy(red(x).float(), y, label_smoothing=.02)
        op.zero_grad(); esc.scale(l).backward(); esc.step(op); esc.update(); sch.step()
        with torch.no_grad():  # al principio el promedio olvida rapido, para no arrastrar los pesos al azar
            k = min(.999, (1 + p) / (20 + p))
            for a, b in zip(media.state_dict().values(), red.state_dict().values()): a.lerp_(b, 1 - k) if a.is_floating_point() else a.copy_(b)
        ac += l.detach()
        if p % 1000 == 0:
            media.eval(); red.eval()
            with torch.no_grad(): bien, suelta = [sum((m(centrar(F.pad(d.T[i:i + 2000][:, None].float() / 255, (6,) * 4))).argmax(1) == d.TY[i:i + 2000]).sum().item() for i in range(0, 40000, 2000)) / 40000 for m in (media, red)]; red.train()
            print(f'red {S} paso {p} perdida {float(ac) / 1000:.3f} emnist {bien:.4f} suelta {suelta:.4f} {time.time() - t0:.0f}s', flush=True); ac = 0.
    torch.save({'w': w, 'red': media.state_dict()}, f'{sal}/red-{S}.pt')
