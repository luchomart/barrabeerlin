export const appState = {
  empleado: "",
  sector: "",
  cambiosPendientes: false,
  productos: [],
  categorias: [],
  sectores: [],

  setCatalogo({ productos = [], categorias = [], sectores = [] } = {}) {
    this.productos = Array.isArray(productos) ? [...productos] : [];
    this.categorias = Array.isArray(categorias) ? [...categorias] : [];
    this.sectores = Array.isArray(sectores) ? [...sectores] : [];
  },

  setEmpleado(empleado = "") {
    this.empleado = empleado;
  },

  setSector(sectorId = "") {
    this.sector = sectorId;
  },

  resetSector() {
    this.sector = "";
    this.cambiosPendientes = false;
  },

  setCambiosPendientes(cambiosPendientes) {
    this.cambiosPendientes = Boolean(cambiosPendientes);
  },
};
