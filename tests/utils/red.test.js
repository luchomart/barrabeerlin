import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { esErrorDeRed } from "../../js/modules/stock/stockBorrador.js";
import { conLimite } from "../../js/utils/red.js";

describe("conLimite", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("devuelve el resultado si llega a tiempo y deja pasar los errores", async () => {
    await expect(conLimite(Promise.resolve({ data: 1 }))).resolves.toEqual({ data: 1 });
    await expect(conLimite(Promise.reject(new Error("otro")))).rejects.toThrow("otro");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("si queda colgado lo corta y cuenta como corte de internet", async () => {
    let signal;
    const consulta = {
      abortSignal(valor) {
        signal = valor;
        return new Promise(() => {});
      },
    };
    const resultado = conLimite(consulta, 10000).catch((error) => error);

    await vi.advanceTimersByTimeAsync(9999);
    expect(signal.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    expect(esErrorDeRed(await resultado, true)).toBe(true);
    expect(signal.aborted).toBe(true);
  });
});
