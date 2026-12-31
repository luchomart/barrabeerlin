# Una red chica (para el celu) aprende a imitar el promedio de las redes grandes, dudas incluidas.
# Uso: .venv-gpu/bin/python destilar.py <carpeta maestras> <semilla> [pasos] [ancho] [salida]
import os, sys, time
from entrenar import *
from examen import cargar, cvl
if __name__ == '__main__':
    M = cargar(sys.argv[1]); S = int(sys.argv[2]); pasos = int(sys.argv[3]) if len(sys.argv) > 3 else 20000; w = int(sys.argv[4]) if len(sys.argv) > 4 else 16
    sal = sys.argv[5] if len(sys.argv) > 5 else 'datos/chicas'; os.makedirs(sal, exist_ok=True); torch.manual_seed(1000 + S); d = Datos(); t0 = time.time()
    red = Red(w).to(D); media = Red(w).to(D); media.load_state_dict(red.state_dict()); esc = torch.amp.GradScaler(D); ac = 0.
    op = torch.optim.AdamW(red.parameters(), 2e-3, weight_decay=.01); sch = torch.optim.lr_scheduler.OneCycleLR(op, 4e-3, total_steps=pasos, pct_start=.1)
    for p in range(1, pasos + 1):
        x, y = d.lote(512)
        with torch.autocast(D, torch.float16, enabled=D == 'cuda'):
            with torch.no_grad(): m = sum(r(x).float().softmax(1) for r in M) / len(M)
            s = red(x).float().log_softmax(1)
        meta = .9 * m + .1 * F.one_hot(y, 11); l = (meta * (meta.clamp_min(1e-6).log() - s)).sum(1).mean()
        op.zero_grad(); esc.scale(l).backward(); esc.step(op); esc.update(); sch.step()
        with torch.no_grad():
            k = min(.999, (1 + p) / (20 + p))
            for a, b in zip(media.state_dict().values(), red.state_dict().values()): a.lerp_(b, 1 - k) if a.is_floating_point() else a.copy_(b)
        ac += l.detach()
        if p % 1000 == 0: print(f'chica {S} paso {p} distancia {float(ac) / 1000:.4f} {time.time() - t0:.0f}s', flush=True); ac = 0.
    torch.save({'w': w, 'red': media.state_dict()}, f'{sal}/red-{S}.pt')
