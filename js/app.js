import { APP_VERSION } from "./config.js";
import { iniciarCopiaLocal } from "./core/copiaLocal.js";
import { initStockApp } from "./modules/stock/stockController.js";
import { renderAppVersionBadge } from "./ui/renderer.js";

console.log(`Stock Barra v${APP_VERSION}`);

const { estaLibre } = initStockApp();
renderAppVersionBadge(APP_VERSION);
iniciarCopiaLocal({ estaLibre });
