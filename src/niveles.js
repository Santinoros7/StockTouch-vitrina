// =========================================================
//  Fuente única de verdad de los niveles visuales del cierre.
//  La importan el backend (validación y cálculo) y el frontend
//  (botones y colores), así nunca pueden quedar desincronizados.
// =========================================================

export const NIVELES = Object.freeze({
  LLENO: 100,
  MITAD: 50,
  POCO: 25, // "casi vacío"
  VACIO: 0,
});

/** Valores permitidos, de más lleno a más vacío: [100, 50, 25, 0] */
export const VALORES_NIVEL = Object.freeze([NIVELES.LLENO, NIVELES.MITAD, NIVELES.POCO, NIVELES.VACIO]);

export const ETIQUETAS_NIVEL = Object.freeze({
  [NIVELES.LLENO]: 'Lleno',
  [NIVELES.MITAD]: 'Mitad',
  [NIVELES.POCO]: 'Casi vacío',
  [NIVELES.VACIO]: 'Vacío',
});

// Ojo: Number(null) y Number('') dan 0, por eso se descartan antes.
export const esNivelValido = (valor) =>
  valor !== null && valor !== undefined && valor !== '' && VALORES_NIVEL.includes(Number(valor));
