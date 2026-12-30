/**
 * Shows what the backend pushes to this browser, and opens the panel on a press.
 *
 * It caches nothing and answers no request: a panel served from a cache would
 * show an operator yesterday's queue.
 */
self.addEventListener("push", (event) => {
  let message = {};
  try {
    message = event.data?.json() ?? {};
  } catch {
    // Not the shape the backend sends. Something is shown all the same: a
    // browser takes the permission back from a push that shows nothing.
  }
  const { body, data, tag, title } = message;
  event.waitUntil(
    self.registration.showNotification(title || self.location.host, {
      body,
      data,
      // A newer one with the same tag takes the place of the one shown.
      ...(tag ? { tag, renotify: true } : {}),
      icon: "/images/logo/quarkino-mark.png",
    }),
  );
});

/** Only an address of this panel is opened, whatever the message says. */
function addressIn(data) {
  try {
    const url = new URL(data?.url ?? "/", self.location.origin);
    return url.origin === self.location.origin ? url.href : self.location.origin;
  } catch {
    return self.location.origin;
  }
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const address = addressIn(event.notification.data);
  const leads = Boolean(event.notification.data?.url);
  event.waitUntil(
    (async () => {
      const [open] = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      if (open && !leads) return open.focus();
      return self.clients.openWindow(address);
    })(),
  );
});
