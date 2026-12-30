import { APP_VERSION } from "./config.js";
import { iniciarCopiaLocal } from "./core/copiaLocal.js";
import { initSupervisorApp } from "./modules/supervisor/supervisorController.js";
import { renderAppVersionBadge } from "./ui/renderer.js";

console.log(`Stock Barra v${APP_VERSION}`);

initSupervisorApp();
renderAppVersionBadge(APP_VERSION);

const avisoSinInternet = document.getElementById("aviso-sin-internet");

function mostrarSinInternet() {
  avisoSinInternet.hidden = navigator.onLine !== false;
}

window.addEventListener("online", mostrarSinInternet);
window.addEventListener("offline", mostrarSinInternet);
mostrarSinInternet();

// No recarga mientras se administra o se escribe (ej. la contraseña).
iniciarCopiaLocal({
  estaLibre: () =>
    document.getElementById("seccion-admin").hidden &&
    !document.activeElement?.matches("input, select, textarea"),
});
