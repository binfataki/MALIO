// Le parent ne fait pas de polling permanent : les notifications push sont
// indépendantes. Au retour dans la PWA, on rattrape seulement un créneau prévu.
(function () {
  let running = false;

  async function refreshParentOnReturn() {
    if (document.hidden || !navigator.onLine || running || !window.App || !App.state || !App.state.sessionToken) return;
    running = true;
    try {
      await App.catchUpIfNeeded();
      await App.rebindPushSubscription();
    } catch (_) {}
    finally { running = false; }
  }

  document.addEventListener("visibilitychange", () => { if (!document.hidden) refreshParentOnReturn(); });
  window.addEventListener("focus", refreshParentOnReturn);
})();
