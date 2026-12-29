import "server-only";

import nodemailer from "nodemailer";
import { leerAjustes } from "./ajustes";
import { AJUSTES_BASE } from "./local";
import { NEGOCIO } from "./negocio";

export const escapar = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/**
 * SMTP de Teo Labs (Zoho, hola@teolabs.app). Acepta los nombres de variables que
 * ya usan las demás apps (EMAIL_*, ZOHO_SMTP_*) además de SMTP_*.
 */
const env = (...nombres: string[]) => nombres.map((n) => process.env[n]?.trim()).find(Boolean) ?? "";
const smtp = () => ({
  host: env("SMTP_HOST", "EMAIL_HOST") || "smtp.zoho.com",
  port: Number(env("SMTP_PORT", "EMAIL_PORT") || 465),
  user: env("SMTP_USER", "EMAIL_USER", "ZOHO_SMTP_USER"),
  pass: env("SMTP_PASS", "EMAIL_PASS", "ZOHO_SMTP_PASS"),
});

export const correoConfigurado = () => Boolean(smtp().user && smtp().pass);

export const sitio = () => (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

const PUNTOS = [[37, 99, 235], [168, 85, 247], [34, 197, 94]]; // azul → morado → verde

/** Los clientes de correo no hacen texto con degradado: cada letra lleva su color. */
export function teoLabsDegradado(): string {
  const texto = "Teo Labs";
  const n = texto.length - 1;
  return [...texto]
    .map((ch, i) => {
      const t = (i / n) * (PUNTOS.length - 1);
      const a = PUNTOS[Math.floor(t)];
      const b = PUNTOS[Math.min(Math.ceil(t), PUNTOS.length - 1)];
      const f = t - Math.floor(t);
      const c = a.map((v, k) => Math.round(v + (b[k] - v) * f));
      return `<span style="color:rgb(${c.join(",")});font-weight:700">${escapar(ch)}</span>`;
    })
    .join("");
}

export interface CorreoDatos {
  para: string;
  asunto: string;
  vistaPrevia: string;
  /** Debajo del nombre en la cabecera: "Pedido #1042", "Código de acceso"… */
  subtitulo: string;
  titulo: string;
  resumen: [string, string][];
  /** Líneas del pedido: [cantidad × nombre, monto] */
  lineas?: [string, string][];
  mensaje: string;
  boton?: { texto: string; url: string };
  codigo?: string;
  responderA?: string;
  /** Correos de publicidad: el enlace para no recibir más. */
  baja?: string;
  /** Por qué le llega, si no es por aceptar ofertas. */
  motivoBaja?: string;
}

/** Correo con la cara de Inka Burger: cabecera carbón con el logo, franja dorada, tarjeta y pie con Teo Labs. */
export async function enviarCorreo(d: CorreoDatos) {
  const { host, port, user, pass } = smtp();
  // El teléfono del pie es un detalle: que no se pueda leer no deja a nadie sin su correo.
  const { telefono } = await leerAjustes().catch(() => AJUSTES_BASE);
  const pie = [NEGOCIO.nombre, telefono].filter(Boolean).join(" · ");
  const filas = d.resumen
    .map(
      ([k, v]) =>
        `<tr><td style="padding:6px 0;color:#6b5a4c;font-size:14px;width:40%;vertical-align:top">${escapar(k)}</td><td style="padding:6px 0;color:#24140c;font-size:15px;font-weight:700">${escapar(v)}</td></tr>`,
    )
    .join("");
  const lineas = (d.lineas ?? [])
    .map(
      ([k, v]) =>
        `<tr><td style="padding:5px 0;color:#24140c;font-size:14px">${escapar(k)}</td><td style="padding:5px 0;color:#24140c;font-size:14px;text-align:right;white-space:nowrap">${escapar(v)}</td></tr>`,
    )
    .join("");
  const url = sitio();

  const html = `<!doctype html><html lang="es"><body style="margin:0;background:#efe6d3;font-family:Segoe UI,Arial,sans-serif">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapar(d.vistaPrevia)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#efe6d3"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px">
<tr><td style="background:#140b07;padding:18px 24px">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="padding-right:14px;vertical-align:middle"><img src="${escapar(url)}/marca/inka-correo.png" width="52" height="52" alt="Inka Burger" style="display:block"></td>
<td style="vertical-align:middle"><div style="font-size:24px;font-weight:800;letter-spacing:1px;color:#f1c600">INKA BURGER</div>
<div style="font-size:14px;color:#b8a898;margin-top:2px">${escapar(d.subtitulo)}</div></td></tr></table></td></tr>
<tr><td style="background:#f1c600;height:6px;line-height:6px;font-size:0">&nbsp;</td></tr>
<tr><td style="background:#fbf1dc;padding:24px">
<div style="font-size:21px;font-weight:800;color:#5a1e00;margin-bottom:14px">${escapar(d.titulo)}</div>
${filas ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px dashed #c9b48f;border-bottom:1px dashed #c9b48f;margin-bottom:16px">${filas}</table>` : ""}
${lineas ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:16px">${lineas}</table>` : ""}
<p style="font-size:15px;color:#24140c;line-height:1.55;margin:0 0 20px">${escapar(d.mensaje)}</p>
${d.codigo ? `<div style="background:#140b07;padding:16px;text-align:center;font-size:34px;font-weight:800;letter-spacing:10px;color:#f1c600;font-family:Consolas,Menlo,monospace">${escapar(d.codigo)}</div>` : ""}
${d.boton ? `<a href="${escapar(d.boton.url)}" style="display:inline-block;background:#f1c600;color:#140b07;font-weight:800;text-decoration:none;padding:14px 24px;font-size:15px;border:2px solid #24140c">${escapar(d.boton.texto)}</a>` : ""}
</td></tr>
<tr><td style="background:#22130c;padding:16px 24px;font-size:12px;color:#b8a898;line-height:1.7">
${escapar(pie)}<br>
Enviado desde <a href="${escapar(url)}" style="color:#f1c600">${escapar(url.replace(/^https?:\/\//, ""))}</a><br>
Desarrollado por <a href="https://www.teolabs.app" target="_blank" rel="noopener noreferrer" style="text-decoration:none">${teoLabsDegradado()}</a> ®
${d.baja ? `<br>${escapar(d.motivoBaja ?? "Te escribimos porque aceptaste recibir ofertas.")} <a href="${escapar(d.baja)}" style="color:#f1c600">No quiero recibir más</a>` : ""}
</td></tr></table></td></tr></table></body></html>`;

  const texto = [
    d.titulo,
    d.subtitulo,
    "",
    ...d.resumen.map(([k, v]) => `${k}: ${v}`),
    ...(d.lineas?.length ? ["", ...d.lineas.map(([k, v]) => `${k}  ${v}`)] : []),
    "",
    d.mensaje,
    ...(d.codigo ? ["", d.codigo] : []),
    ...(d.boton ? ["", `${d.boton.texto}: ${d.boton.url}`] : []),
    "",
    pie,
    "Desarrollado por Teo Labs ® — https://www.teolabs.app",
    ...(d.baja ? [`Para no recibir más ofertas: ${d.baja}`] : []),
  ].join("\n");

  await nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass } }).sendMail({
    from: process.env.SMTP_FROM || `"Inka Burger" <${user}>`,
    to: d.para,
    replyTo: d.responderA,
    ...(d.baja ? { headers: { "List-Unsubscribe": `<${d.baja}>` } } : {}),
    subject: d.asunto,
    html,
    text: texto,
  });
}
