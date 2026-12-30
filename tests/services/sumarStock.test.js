import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.hoisted(() => vi.fn());

vi.mock("../../js/services/supabaseClient.js", () => ({ supabase: { rpc } }));

const { sumarStock } = await import("../../js/services/inventarioService.js");

const INGRESO = { id: "abc", sector_id: "5", empleado: "Karen", productos: { 61: 24 }, detalle: [] };

describe("sumarStock", () => {
  beforeEach(() => rpc.mockReset());

  it("manda solo lo que espera la RPC", async () => {
    rpc.mockResolvedValue({ data: { status: "sumado" }, error: null });

    await expect(sumarStock(INGRESO)).resolves.toEqual({ status: "sumado" });
    expect(rpc).toHaveBeenCalledWith("sumar_stock", {
      ingreso_id: "abc",
      sector_id: 5,
      empleado: "Karen",
      productos: { 61: 24 },
    });
  });

  it("si falta aplicar el SQL lo dice, y los demas errores pasan tal cual", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "PGRST202", message: "x" } });
    await expect(sumarStock(INGRESO)).rejects.toThrow("todavía no está activada");

    const error = { code: "22023", message: "Hay una cantidad que no se entiende." };
    rpc.mockResolvedValue({ data: null, error });
    await expect(sumarStock(INGRESO)).rejects.toBe(error);
  });
});
