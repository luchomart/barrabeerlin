// Con señal mala el pedido no falla: queda colgado. Pasado el limite se corta y se informa
// como un corte de internet ("Failed to fetch" lo reconoce esErrorDeRed).
export const LIMITE_RED_MS = 10000;

// Recibe la consulta de supabase-js sin esperar (o cualquier promesa) y devuelve su resultado.
export async function conLimite(consulta, ms = LIMITE_RED_MS) {
  const control = new AbortController();
  // abortSignal corta el pedido de verdad: que no llegue tarde y pise un conteo posterior.
  const pedido =
    typeof consulta?.abortSignal === "function" ? consulta.abortSignal(control.signal) : consulta;
  let timer;

  const limite = new Promise((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`Failed to fetch: sin respuesta en ${ms / 1000} segundos`));
      control.abort();
    }, ms);
  });

  try {
    return await Promise.race([pedido, limite]);
  } finally {
    clearTimeout(timer);
  }
}
