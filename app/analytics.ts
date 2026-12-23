export function track(event: string, category?: number) {
  // Local event hook only. No analytics provider or persistent identifier.
  window.dispatchEvent(
    new CustomEvent("relay:analytics", { detail: { event, category } }),
  );
}
