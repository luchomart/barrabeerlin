// Registra sw.js (la app abre sin internet) y cambia de version cuando no molesta.
const REVISAR_CADA_MS = 30 * 60 * 1000;
const INTENTAR_CADA_MS = 5000;

// En la PC de desarrollo la copia taparia los cambios: solo se usa si se pide para probarla.
function corresponde() {
  if (!("serviceWorker" in navigator)) return false;
  if (!["localhost", "127.0.0.1"].includes(location.hostname)) return true;

  try {
    return localStorage.getItem("probar-sw") === "1";
  } catch {
    return false;
  }
}

// estaLibre: true si recargar la pagina ahora no le corta nada a nadie.
export async function iniciarCopiaLocal({ estaLibre = () => false } = {}) {
  if (!corresponde()) return;

  const sw = navigator.serviceWorker;
  let conCopia = Boolean(sw.controller);
  let recargar = false;
  let registro = null;

  function intentarActualizar() {
    if ((!recargar && !registro?.waiting) || !estaLibre()) return;

    if (recargar) {
      location.reload();
    } else {
      registro.waiting.postMessage("activar");
    }
  }

  sw.addEventListener("controllerchange", () => {
    // La primera instalacion no cambia nada de lo que se ve.
    if (!conCopia) {
      conCopia = true;
      return;
    }

    recargar = true;
    intentarActualizar();
  });

  // Pide que el celular no borre los conteos ni la copia si le falta espacio.
  navigator.storage?.persist?.().catch(() => {});

  try {
    registro = await sw.register("sw.js", { updateViaCache: "none" });
  } catch (error) {
    // Sin internet o con una descarga incompleta: se reintenta la proxima vez que se abra.
    console.warn("No se pudo preparar la copia sin internet", error);
    return;
  }

  const revisar = () => registro.update().catch(() => {});

  setInterval(intentarActualizar, INTENTAR_CADA_MS);
  setInterval(revisar, REVISAR_CADA_MS);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") revisar();
  });
  intentarActualizar();
}
