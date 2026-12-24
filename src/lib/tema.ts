/** Colores de la barra del navegador en el teléfono, uno por modo (iguales a --color-fondo). */
export const COLOR_BARRA = { claro: "#fff8ec", oscuro: "#140b07" } as const;

/**
 * Se corre en <head> antes de pintar: pone el modo guardado (claro por defecto).
 * Borra "inka-paleta", que quedó guardado en quienes probaron las paletas alternativas.
 */
export const SCRIPT_TEMA = `(function(){try{var d=document.documentElement,g=localStorage;
if(g.getItem("inka-tema")==="oscuro")d.dataset.tema="oscuro";
g.removeItem("inka-paleta");
var m=document.querySelector('meta[name="theme-color"]');
if(m)m.content=d.dataset.tema==="oscuro"?"${COLOR_BARRA.oscuro}":"${COLOR_BARRA.claro}";}catch(e){}})()`;
