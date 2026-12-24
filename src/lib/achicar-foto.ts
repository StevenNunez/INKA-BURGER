/**
 * Achica una foto en el navegador antes de subirla: las del teléfono pesan varios MB y no hace falta.
 * Queda en JPG, con 1600 px de lado como máximo. Si el navegador no la puede leer, se devuelve igual
 * y el servidor dirá si la acepta.
 */
export async function achicarFoto(archivo: File): Promise<File> {
  try {
    const imagen = await createImageBitmap(archivo, { imageOrientation: "from-image" });
    const escala = Math.min(1, 1600 / Math.max(imagen.width, imagen.height));
    const lienzo = document.createElement("canvas");
    lienzo.width = Math.round(imagen.width * escala);
    lienzo.height = Math.round(imagen.height * escala);
    const c = lienzo.getContext("2d");
    if (!c) return archivo;
    c.fillStyle = "#ffffff"; // una foto con fondo transparente quedaría negra en JPG
    c.fillRect(0, 0, lienzo.width, lienzo.height);
    c.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
    imagen.close();
    for (const calidad of [0.85, 0.7, 0.55]) {
      const b = await new Promise<Blob | null>((listo) => lienzo.toBlob(listo, "image/jpeg", calidad));
      if (b && b.size < 900_000) return new File([b], "foto.jpg", { type: "image/jpeg" });
    }
    return archivo;
  } catch {
    return archivo;
  }
}
