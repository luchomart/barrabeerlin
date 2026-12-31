export const APP_VERSION = "0.14.0";

export const SUPABASE_URL = "https://bcfnqbhrfjaqjdcwynqw.supabase.co";

export const SUPABASE_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJjZm5xYmhyZmphcWpkY3d5bnF3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzMwOTQ5OTksImV4cCI6MjA4ODY3MDk5OX0.wR7mM5FMCgOvQqqmBu4FAbSKU6luu_sQ4NTbRhaD58U";

export const CATEGORIA_VIRTUAL_BARRILES = {
  id: "barriles",
  nombre: "Barriles (sin pinchar)",
};

// Nombre de la categoria real cuyos productos se cuentan como barriles en Camara.
export const NOMBRE_CATEGORIA_BARRILES = "Barriles";

// Respaldo: barriles reconocidos por nombre aunque no esten en esa categoria.
export const PRODUCTOS_BARRILES_CAMARA = [
  "IPA",
  "Session IPA",
  "Mexican Lager",
  "Amber",
  "Stout",
  "Honey",
  "Barley Wine",
  "Red Ipa",
];

export const ORDEN_CATEGORIAS_SECTOR = {
  camara: [
    "Gaseosas",
    "Aguas",
    "Cervezas",
    "Aguas saborizadas",
    "Energ\u00E9ticas",
    "Espumantes",
    "Vinos",
    "Destilados, licores y aperitivos",
    "Cafeteria",
    "Produccion",
    "Deposito",
  ],

  "deposito superior": [
    "Vinos",
    "Espumantes",
    "Destilados, licores y aperitivos",
  ],

  "barra delante": [
    "Gaseosas",
    "Aguas",
    "Aguas saborizadas",
    "Cervezas",
    "Energ\u00E9ticas",
    "Vinos",
    "Destilados, licores y aperitivos",
  ],
};

// Sectores que van juntos en la planilla de todos los dias (una hoja doble faz). El primero que
// exista marca el orden de los productos. Los demas sectores tienen su propia planilla.
export const SECTORES_PLANILLA_DIARIA = ["camara", "barra delante"];

// Categorias que no se reparten por sector: se cuenta todo lo que hay en el bar, una sola vez, y
// se guarda en SECTOR_SIN_SECTOR. Los demas sectores no las muestran.
export const CATEGORIAS_SIN_SECTOR = ["cafeteria", "produccion", "deposito"];
export const SECTOR_SIN_SECTOR = "camara";

// `productos.unidad` -> singular y plural. Una unidad que no esta aca se muestra tal cual.
export const UNIDADES = {
  kg: ["kg", "kg"],
  cajon: ["cajón", "cajones"],
  bolsa: ["bolsa", "bolsas"],
  caja: ["caja", "cajas"],
  unidad: ["unidad", "unidades"],
  mazo: ["mazo", "mazos"],
  placa: ["placa", "placas"],
  lata: ["lata", "latas"],
  tira: ["tira", "tiras"],
};

// Con unidad "nivel" no se cuenta: se elige una opcion y se guarda su posicion (0, 1 o 2).
export const UNIDAD_NIVEL = "nivel";
export const NIVELES = ["Nada", "Pocos", "Bien"];
