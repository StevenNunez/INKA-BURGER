/**
 * El splash arma el logo por piezas. Todas salen del mismo archivo (public/marca/inka-splash.webp, igual al
 * logo de la portada): cada una muestra su pedazo, así al terminar queda el logo exacto.
 */
export const LOGO = { archivo: "/marca/inka-splash.webp", ancho: 756, alto: 670 } as const;

type Punto = readonly [x: number, y: number];
export type Pieza = { clase: "base" | "cae" | "entera" | "corona" | "rayo" | "letra"; caja: readonly [x: number, y: number, ancho: number, alto: number]; corte?: readonly Punto[]; retraso: number };

/* Los bordes entre capas de la hamburguesa, de izquierda a derecha, en píxeles del logo. */
const LECHUGA_TOMATE: Punto[] = [[161, 350], [183, 365], [203, 353], [230, 358], [247, 348], [253, 361], [282, 354], [297, 348], [323, 364], [340, 361], [362, 342], [370, 351], [383, 354], [397, 365], [422, 359], [440, 357], [458, 339], [497, 344], [500, 337], [527, 347], [555, 351], [588, 343]];
const TOMATE_QUESO: Punto[] = [[206, 372], [250, 381], [317, 389], [383, 391], [450, 388], [510, 380], [551, 370]];
const QUESO_CARNE: Punto[] = [[164, 433], [210, 415], [250, 405], [290, 404], [337, 411], [383, 426], [428, 443], [483, 415], [540, 408], [584, 419]];
const CARNE_LECHUGA: Punto[] = [[204, 421], [223, 423], [240, 427], [252, 440], [268, 426], [290, 442], [297, 433], [330, 433], [352, 448], [355, 438], [383, 441], [390, 453], [397, 441], [427, 452], [447, 445], [460, 435], [478, 423], [503, 425], [515, 430], [541, 421]];
/** El contorno del pan, sin las puntas de los rayos que tiene al lado. */
const PAN: Punto[] = [[160, 260], [180, 255], [195, 222], [235, 170], [290, 143], [465, 143], [520, 170], [560, 222], [574, 255], [594, 260]];
const alReves = (p: Punto[]) => [...p].reverse();

/** Letra por letra: dónde se corta cada una (arriba, abajo) y dónde termina. */
const CORTES: [arriba: number, abajo: number][] = [[0, 0], [45, 45], [134, 127], [212, 203], [288, 288], [390, 390], [473, 466], [535, 535], [613, 611], [679, 672], [756, 756]];
const [Y0, Y1] = [548, 670];

const CAPAS = 0.15;
export const HAMBURGUESA: Pieza[] = [
  { clase: "base", caja: [185, 415, 400, 118], corte: [[186, 445], ...CARNE_LECHUGA, [586, 425], [586, 533], [186, 533]], retraso: 0 },
  { clase: "cae", caja: [200, 400, 346, 60], corte: [[204, 414], ...QUESO_CARNE.slice(1, -1), ...alReves(CARNE_LECHUGA)], retraso: CAPAS },
  { clase: "cae", caja: [160, 368, 436, 78], corte: [...TOMATE_QUESO, [594, 398], ...alReves(QUESO_CARNE), [161, 420]], retraso: CAPAS * 2 },
  { clase: "cae", caja: [200, 336, 356, 58], corte: [[202, 353], ...LECHUGA_TOMATE.slice(2, -1), ...alReves(TOMATE_QUESO)], retraso: CAPAS * 3 },
  { clase: "cae", caja: [160, 143, 436, 224], corte: [...PAN, ...alReves(LECHUGA_TOMATE)], retraso: CAPAS * 4 },
  // Al caer la última, la hamburguesa entera tapa las uniones.
  { clase: "entera", caja: [160, 143, 436, 390], corte: [...PAN, [594, 533], [160, 533]], retraso: CAPAS * 4 + 0.38 },
];

export const ADORNOS: Pieza[] = [
  { clase: "corona", caja: [276, 0, 208, 130], retraso: 0.95 },
  ...(
    [
      [38, 316, 103, 27], [48, 240, 103, 39], [87, 154, 94, 67], [147, 85, 78, 87], [225, 32, 55, 104],
      [481, 37, 63, 101], [535, 89, 82, 86], [575, 157, 95, 68], [600, 240, 104, 44], [608, 318, 105, 28],
    ] as const
  ).map((caja, i): Pieza => ({ clase: "rayo", caja, retraso: 1.3 + Math.abs(i - 4.5) * 0.02 })),
  ...CORTES.slice(0, -1).map(([arriba, abajo], i): Pieza => {
    const [a2, b2] = CORTES[i + 1];
    const x = Math.min(arriba, abajo);
    return { clase: "letra", caja: [x, Y0, Math.max(a2, b2) - x, Y1 - Y0], corte: [[arriba, Y0], [a2, Y0], [b2, Y1], [abajo, Y1]], retraso: 1.05 + i * 0.055 };
  }),
];

/** Los rayos crecen desde el centro de la hamburguesa. */
export const CENTRO: Punto = [377, 330];

/**
 * Se corre en <head>, antes de pintar: decide si toca splash. Solo al llegar a la portada, una vez por visita,
 * nunca con «reducir movimiento», y se cancela solo si la imagen tarda o si algo falla. `espera` = en pausa
 * hasta tener la imagen; `corre` = animando.
 */
export const SCRIPT_SPLASH = `(function(){try{var d=document.documentElement,s=sessionStorage;
if(location.pathname!=="/"||location.hash||s.getItem("inka-splash")||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
s.setItem("inka-splash","1");d.dataset.splash="espera";
var f=function(){delete d.dataset.splash},i=new Image();
i.onload=function(){if(d.dataset.splash)d.dataset.splash="corre"};i.onerror=f;i.fetchPriority="high";i.src="${LOGO.archivo}";
setTimeout(function(){if(d.dataset.splash==="espera")f()},1800);setTimeout(f,7000);}catch(e){}})()`;
