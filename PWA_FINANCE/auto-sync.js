// Synchronisation discrète de la PWA Finance : uniquement lorsque l'écran
// est visible. Les écritures restent toujours envoyées au logiciel PC.
(function () {
  const INTERVAL_MS = 60 * 1000;
  let running = false;

  async function refreshFinance() {
    if (document.hidden || !navigator.onLine || running || typeof window.refresh !== "function" || !window.configOk()) return;
    running = true;
    try { await window.refresh("supabase"); } catch (_) {}
    finally { running = false; }
  }

  window.setInterval(refreshFinance, INTERVAL_MS);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refreshFinance(); });
  window.addEventListener("focus", refreshFinance);
})();
