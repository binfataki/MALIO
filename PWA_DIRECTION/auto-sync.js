// Synchronisation discrète de la PWA Direction : uniquement lorsque l'écran
// est visible. Les notifications push ne dépendent pas de cette minuterie.
(function () {
  const INTERVAL_MS = 3 * 60 * 1000;
  let running = false;

  async function refreshDirection() {
    if (document.hidden || !navigator.onLine || running || typeof state === "undefined" || !state.config) return;
    running = true;
    try { await window.sync(); } catch (_) {}
    finally { running = false; }
  }

  window.setInterval(refreshDirection, INTERVAL_MS);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refreshDirection(); });
  window.addEventListener("focus", refreshDirection);
})();
