/* Service worker de Inka Burger: recibe los avisos y, al tocarlos, abre el pedido.
 * No guarda páginas ni datos: precios, agotados y estados tienen que ser siempre los de ahora. */

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let d = {};
  try {
    d = event.data ? event.data.json() : {};
  } catch {
    /* Mensaje ilegible: se muestra uno general. */
  }
  event.waitUntil(
    (async () => {
      await self.registration.showNotification(d.titulo || "Inka Burger", {
        body: d.cuerpo || "Hay novedades de tu pedido.",
        icon: "/iconos/app-192.png",
        badge: "/iconos/aviso-96.png",
        // Misma etiqueta: cada estado reemplaza al anterior del mismo pedido, y vuelve a sonar.
        tag: d.tag || undefined,
        renotify: Boolean(d.tag),
        data: { url: d.url || "/mi-cuenta" },
      });
      // Si el pedido está a la vista, que se actualice al tiro.
      const ventanas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      ventanas.forEach((v) => v.postMessage({ tipo: "aviso" }));
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const destino = new URL((event.notification.data && event.notification.data.url) || "/mi-cuenta", self.location.origin);
  if (destino.origin !== self.location.origin) return;
  event.waitUntil(
    (async () => {
      const ventanas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const abierta = ventanas.find((v) => new URL(v.url).pathname === destino.pathname);
      if (abierta) return abierta.focus();
      return self.clients.openWindow(destino.href);
    })(),
  );
});
