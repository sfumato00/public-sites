export function initRouteFixture() {
  document.documentElement.dataset.moduleHydrated = "true";
  const btn = document.getElementById("route-toggle");
  const panel = document.getElementById("route-panel");
  if (btn && panel) {
    btn.addEventListener("click", () => {
      const next = btn.getAttribute("aria-expanded") !== "true";
      btn.setAttribute("aria-expanded", String(next));
      panel.hidden = !next;
    });
  }
}

initRouteFixture();
