(() => {
  const $ = selector => document.querySelector(selector);
  const REFRESH_HOURS = [6, 12, 18];
  const state = { fin: 12, ops: 10, data: null, financial: [], operations: [], refreshTimer: null, ownerCode: "", scanner: null, scanFrame: null };
  window.ELIMU_OWNER_STATE = state;
  const cacheKey = () => "elimu-owner-dashboard:" + String((window.ELIMU_ESTABLISHMENT_CONFIG || {}).supabaseFunctionUrl || "default").replace(/[^a-z0-9]/gi, "_");
  const saveCache = data => { try { localStorage.setItem(cacheKey(), JSON.stringify({ savedAt: new Date().toISOString(), data })); } catch (_) {} };
  const readCache = () => { try { const value = JSON.parse(localStorage.getItem(cacheKey()) || "null"); return value && value.data ? value : null; } catch (_) { return null; } };
  const money = (value, currency) => Number(value || 0).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " " + (currency || "USD");
  const esc = value => String(value == null ? "" : value).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", "\"":"&quot;", "'":"&#039;" }[c]));
  const isoDate = value => { const raw = String(value || "").slice(0, 10); if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw; const m = raw.match(/^(\d{2})[\/.-](\d{2})[\/.-](\d{4})$/); return m ? m[3] + "-" + m[2] + "-" + m[1] : ""; };
  const localDateKey = value => [value.getFullYear(), String(value.getMonth() + 1).padStart(2, "0"), String(value.getDate()).padStart(2, "0")].join("-");
  const dateLabel = value => value ? new Date(value + "T12:00:00").toLocaleDateString("fr-FR") : "Date inconnue";
  const today = () => {
    // La période « Aujourd’hui » doit suivre la date de l’établissement,
    // pas le fuseau parfois différent du navigateur utilisé pour consulter le portail.
    const published = String(state.data?.snapshot?.generatedAt || "");
    const match = published.match(/\b(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+([A-Z][a-z]{2})\s+(\d{1,2})\s+(\d{4})\b/);
    const months = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
    if (match && months[match[1]] !== undefined) return new Date(Number(match[3]), months[match[1]], Number(match[2]));
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lubumbashi", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
    const values = Object.fromEntries(parts.filter(p => p.type !== "literal").map(p => [p.type, p.value]));
    return new Date(Number(values.year), Number(values.month) - 1, Number(values.day));
  };
  function selectedPeriod() {
    const now = today(), preset = $("#period").value; let start = new Date(now), end = new Date(now);
    if (preset === "yesterday") { start.setDate(start.getDate() - 1); end.setDate(end.getDate() - 1); }
    if (preset === "week") { const day = (now.getDay() + 6) % 7; start.setDate(start.getDate() - day); }
    if (preset === "14d") start.setDate(start.getDate() - 13);
    if (preset === "month") start = new Date(now.getFullYear(), now.getMonth(), 1);
    if (preset === "all") return { start: "", end: "", label: "Toute la période publiée" };
    if (preset === "custom") return { start: $("#period-start").value, end: $("#period-end").value, label: "Période personnalisée" };
    return { start: localDateKey(start), end: localDateKey(end), label: start.toLocaleDateString("fr-FR") + " → " + end.toLocaleDateString("fr-FR") };
  }
  const inPeriod = (date, period) => { const d = isoDate(date); if (!d) return false; return (!period.start || d >= period.start) && (!period.end || d <= period.end); };
  function extractOwnerCode(raw) {
    const value = String(raw || "").trim();
    if (!value) return "";
    try {
      if (value[0] === "{" || value[0] === "[") {
        const parsed = JSON.parse(value);
        return String(parsed.ownerToken || parsed.token || parsed.code || parsed.value || "").trim();
      }
      const parsedUrl = new URL(value);
      return String(parsedUrl.searchParams.get("ownerToken") || parsedUrl.searchParams.get("token") || parsedUrl.searchParams.get("code") || value).trim();
    } catch (_) { return value; }
  }
  function stopScanner() {
    if (state.scanFrame) cancelAnimationFrame(state.scanFrame);
    state.scanFrame = null;
    if (state.scanner) state.scanner.getTracks().forEach(track => track.stop());
    state.scanner = null;
    const video = $("#owner-video");
    if (video) video.srcObject = null;
    document.getElementById("owner-torch")?.remove();
    $("#owner-scanner").classList.add("hidden");
  }
  async function startScanner() {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error("La caméra n'est pas disponible dans ce navigateur.");
    if (!("BarcodeDetector" in window)) throw new Error("Le scan QR n'est pas pris en charge ici. Utilisez la saisie manuelle.");
    stopScanner();
    const detector = new BarcodeDetector({ formats: ["qr_code"] });
    const video = $("#owner-video");
    $("#owner-scanner").classList.remove("hidden");
    $("#scanner-status").textContent = "Autorisez la caméra puis présentez le QR code.";
    state.scanner = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
    video.srcObject = state.scanner;
    const torchTrack = state.scanner.getVideoTracks?.()[0];
    const torchButton = document.getElementById("owner-torch");
    if (!torchButton) {
      const supported = Boolean(torchTrack?.getCapabilities?.().torch);
      const button = document.createElement("button"); button.id = "owner-torch"; button.type = "button"; button.className = "quiet torch-button"; button.textContent = supported ? "Allumer le flash" : "Flash indisponible sur cet appareil"; button.disabled = !supported;
      let torchOn = false; button.onclick = async () => { torchOn = !torchOn; try { await torchTrack.applyConstraints({ advanced: [{ torch: torchOn }] }); button.textContent = torchOn ? "Éteindre le flash" : "Allumer le flash"; } catch (_) { button.textContent = "Flash indisponible"; button.disabled = true; } };
      video.insertAdjacentElement("afterend", button);
    }
    await video.play();
    const scan = async () => {
      if (!state.scanner) return;
      try {
        const codes = await detector.detect(video);
        if (codes.length && codes[0].rawValue) {
          const code = extractOwnerCode(codes[0].rawValue);
          if (code) {
            if (navigator.vibrate) navigator.vibrate(80);
            stopScanner();
            $("#login-error").textContent = "QR code lu. Ouverture de votre espace…";
            $("#sync-status").textContent = "Connexion…";
            load(code).catch(failure);
            return;
          }
        }
      } catch (_) {}
      state.scanFrame = requestAnimationFrame(scan);
    };
    state.scanFrame = requestAnimationFrame(scan);
  }
  async function load(ownerCode) {
    $("#sync-status").textContent = "Lecture…";
    const code = String(ownerCode == null ? state.ownerCode : ownerCode).trim();
    state.ownerCode = code;
    const directUrl = window.ELIMU_ESTABLISHMENT_CONFIG && window.ELIMU_ESTABLISHMENT_CONFIG.supabaseFunctionUrl;
    if (directUrl) {
      try {
        const headers = { "Content-Type": "application/json" };
        const key = window.ELIMU_ESTABLISHMENT_CONFIG.supabasePublishableKey;
        if (key) headers.apikey = key;
        const directResponse = await fetch(directUrl, { method: "POST", headers, body: JSON.stringify({ action: "ownerDashboard", code }), cache: "no-store" });
        const directData = await directResponse.json().catch(() => ({}));
        if (directResponse.ok && directData.ok) {
          state.data = directData; saveCache(directData); render(directData); $("#cache-note").classList.add("hidden"); $("#sync-status").textContent = "À jour · Supabase"; startAutoRefresh(); offerPushButton(); rebindPushSubscription(); return;
        }
        if (directResponse.status === 401 || directResponse.status === 403 || directData.error === "ACCES_PROPRIETAIRE_REFUSE") {
          const error = new Error(directData.message || directData.error || "Code propriétaire refusé.");
          error.code = directData.error || "ACCES_PROPRIETAIRE_REFUSE";
          throw error;
        }
      } catch (error) {
        if (error && error.code === "ACCES_PROPRIETAIRE_REFUSE") throw error;
      }
    }
    const fallback = window.ELIMU_APPS_SCRIPT_URL;
    if (!fallback || fallback.indexOf("A_REMPLACER") !== -1) throw new Error("Supabase est indisponible et le secours Google Sheets n'est pas configuré.");
    const url = fallback + "?" + new URLSearchParams({ action: "ownerDashboard", ownerToken: code, token: code, code, _: Date.now() });
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 20000);
    let response, data;
    try { response = await fetch(url, { cache: "no-store", signal: ctl.signal }); data = await response.json(); }
    catch (e) { throw new Error(e.name === "AbortError" ? "Le service n'a pas répondu." : "Connexion impossible."); }
    finally { clearTimeout(timer); }
    if (!response.ok || !data.ok) throw new Error(data.message || data.error || "Publication indisponible");
    state.data = data; saveCache(data); render(data); $("#cache-note").classList.add("hidden"); $("#sync-status").textContent = "À jour · secours Google Sheets"; startAutoRefresh(); offerPushButton(); rebindPushSubscription();
  }
  function base64ToBytes(value) {
    const pad = "=".repeat((4 - value.length % 4) % 4);
    const raw = atob((value + pad).replace(/-/g, "+").replace(/_/g, "/"));
    return Uint8Array.from(raw, c => c.charCodeAt(0));
  }
  async function enablePush() {
    const cfg = window.ELIMU_ESTABLISHMENT_CONFIG || {};
    if (!cfg.webPushVapidPublicKey || cfg.webPushVapidPublicKey.indexOf("VOTRE_") === 0) throw new Error("La clé publique VAPID n'est pas configurée.");
    if (!window.isSecureContext) throw new Error("Les notifications exigent HTTPS. Ouvrez le portail depuis GitHub Pages, pas en fichier local.");
    if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) throw new Error("Les notifications push ne sont pas prises en charge ici.");
    const permission = await Notification.requestPermission();
    if (permission !== "granted") throw new Error(permission === "denied" ? "Notifications bloquées par le navigateur : autorisez-les dans les réglages du site puis réessayez." : "Permission de notification non accordée.");
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription() || await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64ToBytes(cfg.webPushVapidPublicKey) });
    const ownerCode = String(state.ownerCode || "").trim() || String(window.prompt("Code propriétaire pour activer les notifications :") || "").trim();
    if (!ownerCode) throw new Error("Le code propriétaire est nécessaire pour enregistrer cet appareil.");
    state.ownerCode = ownerCode;
    const response = await fetch(cfg.supabaseFunctionUrl, { method: "POST", headers: { "Content-Type": "application/json", ...(cfg.supabasePublishableKey ? { apikey: cfg.supabasePublishableKey } : {}) }, body: JSON.stringify({ action: "ownerPushSubscribe", code: ownerCode, subscription: subscription.toJSON() }), cache: "no-store" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.ok) throw new Error(data.message || data.error || `Abonnement push impossible (${response.status}). Vérifiez le code propriétaire et le déploiement Supabase.`);
    $("#enable-notifications").textContent = "Notifications activées";
    $("#enable-notifications").disabled = true;
  }
  async function rebindPushSubscription() {
    const cfg = window.ELIMU_ESTABLISHMENT_CONFIG || {};
    if (!state.ownerCode || typeof Notification === "undefined" || Notification.permission !== "granted" || !window.isSecureContext || !("serviceWorker" in navigator) || !("PushManager" in window)) return;
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (!subscription) return;
    const response = await fetch(cfg.supabaseFunctionUrl, { method: "POST", headers: { "Content-Type": "application/json", ...(cfg.supabasePublishableKey ? { apikey: cfg.supabasePublishableKey } : {}) }, body: JSON.stringify({ action: "ownerPushSubscribe", code: state.ownerCode, subscription: subscription.toJSON(), userAgent: navigator.userAgent }), cache: "no-store" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.ok) return;
    const button = $("#enable-notifications");
    if (button) { button.textContent = "Notifications activées"; button.disabled = true; }
  }
  function offerPushButton() {
    const button = $("#enable-notifications");
    if (!button || !window.isSecureContext) return;
    button.onclick = () => enablePush().catch(error => { $("#sync-status").textContent = error.message; });
  }
  function offerFirstRunNotificationPrompt() {
    if (!state.data || document.getElementById("push-first-run-prompt") || localStorage.getItem("elimu-owner-push-prompt-seen") === "1") return;
    if (!window.isSecureContext || typeof Notification === "undefined" || Notification.permission !== "default" || !("serviceWorker" in navigator) || !("PushManager" in window)) return;
    const overlay = document.createElement("div");
    overlay.id = "push-first-run-prompt";
    overlay.style.cssText = "position:fixed;inset:0;z-index:100;background:rgba(4,20,48,.58);display:grid;place-items:center;padding:20px";
    overlay.innerHTML = '<section role="dialog" aria-modal="true" aria-labelledby="owner-push-first-run-title" style="width:min(430px,100%);background:#fff;border-radius:18px;padding:24px;box-shadow:0 18px 50px rgba(0,0,0,.3);color:#12233f"><p style="margin:0 0 6px;color:#8e6814;font-weight:800;letter-spacing:.08em;text-transform:uppercase;font-size:12px">Notifications</p><h2 id="owner-push-first-run-title" style="margin:0 0 10px;color:#092c63;font-size:22px">Recevoir les alertes financières ?</h2><p style="margin:0 0 18px;color:#5b6b83">Autorisez les notifications sur ce téléphone pour recevoir les nouvelles opérations et alertes de l’établissement.</p><div style="display:flex;gap:10px;justify-content:flex-end"><button type="button" data-push-dismiss style="min-height:44px;padding:0 14px;border:1px solid #d8e3f1;border-radius:10px;background:#fff;color:#092c63;font-weight:700">Plus tard</button><button type="button" data-push-allow style="min-height:44px;padding:0 16px;border:0;border-radius:10px;background:#092c63;color:#fff;font-weight:700">Autoriser</button></div></section>';
    const close = () => { localStorage.setItem("elimu-owner-push-prompt-seen", "1"); overlay.remove(); };
    overlay.querySelector("[data-push-dismiss]").addEventListener("click", close);
    overlay.querySelector("[data-push-allow]").addEventListener("click", async () => { try { await enablePush(); } finally { close(); } });
    document.body.appendChild(overlay);
  }
  function nextRefreshAt(now) {
    const current = now || new Date();
    for (const hour of REFRESH_HOURS) {
      const candidate = new Date(current);
      candidate.setHours(hour, 0, 0, 0);
      if (candidate.getTime() > current.getTime()) return candidate;
    }
    const tomorrow = new Date(current);
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(REFRESH_HOURS[0], 0, 0, 0);
    return tomorrow;
  }
  function startAutoRefresh() {
    if (state.refreshTimer) clearTimeout(state.refreshTimer);
    // Les opérations financières doivent apparaître rapidement dans le
    // tableau propriétaire, même entre deux créneaux de synthèse.
    state.refreshTimer = setTimeout(() => {
      if (!document.hidden && navigator.onLine) {
        load().catch(() => { $("#sync-status").textContent = "Actualisation en attente"; startAutoRefresh(); });
      } else {
        startAutoRefresh();
      }
    }, 60000);
  }
  function render(data) {
    $("#login").classList.add("hidden"); $("#empty").classList.add("hidden"); $("#dashboard").classList.remove("hidden");
    const school = data.etablissement || {};
    $("#school-name").textContent = school.school_name || "Établissement";
    $("#dashboard-title").textContent = school.school_name || "Votre établissement";
    $("#snapshot-meta").textContent = "Année " + (school.school_year || "—") + " · dernière publication " + (data.snapshot?.generatedAt || "—");
    const details = data.details || {}, currency = data.synthese?.devise || "USD";
    state.financial = [];
    (details.paiements || []).forEach(r => state.financial.push({ id: r.id, direction: "in", type: "Paiement scolaire", person: r.eleveNom, label: r.type || "Scolarité", amount: r.montant, currency: r.devise || currency, date: r.date, actor: r.enregistrePar }));
    (details.recettes || []).forEach(r => state.financial.push({ id: r.id, direction: "in", type: "Recette", person: r.libelle, label: r.libelle, amount: r.montant, currency: r.devise || currency, date: r.date, actor: r.enregistrePar }));
    (details.depenses || []).forEach(r => state.financial.push({ id: r.id, direction: "out", type: "Dépense", person: r.libelle, label: r.libelle, amount: r.montant, currency: r.devise || currency, date: r.date, actor: r.enregistrePar }));
    (details.salaires || []).forEach(r => state.financial.push({ id: r.id, direction: "out", type: "Salaire / prime", person: r.professeurNom, label: r.periode || "Versement", amount: r.montantPaye, currency, date: r.date, actor: r.enregistrePar }));
    state.operations = [...(details.operations || [])];
    const hasOperation = row => state.operations.some(o => String(o.entityId || o.entity_id || o.id || "") === String(row.id || ""));
    const addMissing = (rows, type, subject, amount) => (rows || []).forEach(r => { if (!hasOperation(r)) state.operations.push({ id: r.id, type, libelle: type === "PAIEMENT" ? "Paiement scolaire" : type === "RECETTE" ? "Recette" : type === "DEPENSE" ? "Dépense" : "Versement de salaire", date: r.date, montant: r[amount], devise: r.devise || currency, objet: subject(r), motif: r.type || r.periode || "", enregistrePar: r.enregistrePar || "Système ELIMU", entityId: r.id }); });
    addMissing(details.paiements, "PAIEMENT", r => (r.eleveNom || r.eleveId || "Élève") + (r.classe ? " · " + r.classe : ""), "montant");
    addMissing(details.recettes, "RECETTE", r => r.libelle || "Recette", "montant");
    addMissing(details.depenses, "DEPENSE", r => r.libelle || "Dépense", "montant");
    addMissing(details.salaires, "SALAIRE", r => r.professeurNom || r.professeurId || "Enseignant", "montantPaye");
    const uniqueOperations = new Map();
    state.operations.forEach(o => {
      const key = String(o.entityType || "") + "|" + String(o.entityId || o.entity_id || o.id || "") + "|" + String(o.type || o.libelle || "");
      if (!key.endsWith("||") && uniqueOperations.has(key)) {
        const previous = uniqueOperations.get(key);
        const previousLooksLikeId = String(previous.objet || "") === String(previous.entityId || previous.entity_id || "");
        const currentLooksMoreDescriptive = String(o.objet || "").trim() && !/^([A-Z]+-)?\d+$/.test(String(o.objet || "").trim());
        if (previousLooksLikeId && currentLooksMoreDescriptive) uniqueOperations.set(key, o);
      } else uniqueOperations.set(key, o);
    });
    state.operations = [...uniqueOperations.values()];
    // Secours : certaines publications historiques exposent les dépenses dans
    // le journal des opérations sans remplir le bloc details.depenses.
    state.operations.forEach(o => {
      const kind = String(o.type || o.libelle || "").toUpperCase();
      const isOut = /DEPENSE|DÉPENSE|SALAIRE|PRIME|SORTIE/.test(kind);
      if (!isOut || !Number(o.montant || 0)) return;
      const operationId = String(o.entityId || o.entity_id || o.id || "");
      const alreadyListed = state.financial.some(r => (operationId && String(r.id || "") === operationId) || (isoDate(r.date) === isoDate(o.date) && Number(r.amount || 0) === Number(o.montant || 0) && String(r.type || "") === String(o.libelle || "")));
      if (!alreadyListed) state.financial.push({ id: operationId, direction: "out", type: o.libelle || "Dépense", person: o.objet || "Établissement", label: o.motif || o.libelle, amount: o.montant, currency: o.devise || currency, date: o.date, actor: o.enregistrePar });
    });
    renderPeriod();
    offerPushButton();
    rebindPushSubscription().catch(() => {});
    offerFirstRunNotificationPrompt();
  }
  function renderPeriod() {
    const period = selectedPeriod(), rows = state.financial.filter(r => inPeriod(r.date, period)), s = state.data?.synthese || {}, currency = s.devise || "USD";
    const entries = rows.filter(r => r.direction === "in").reduce((n, r) => n + Number(r.amount || 0), 0);
    const exits = rows.filter(r => r.direction === "out").reduce((n, r) => n + Number(r.amount || 0), 0);
    $("#period-label").textContent = period.label;
    $("#summary").innerHTML = [["Élèves actifs", s.eleves || 0, "indigo"], ["Classes", s.classes || 0, "blue"], ["Enseignants", s.enseignants || 0, "gold"], ["Mouvements", rows.length, "rose"]].map(item => `<article class="metric ${item[2]}"><span>${item[0]}</span><strong>${esc(item[1])}</strong></article>`).join("");
    $("#finance-summary").innerHTML = `<div class="flow-card income"><span>Entrées</span><strong>+${esc(money(entries, currency))}</strong></div><div class="flow-card expense"><span>Sorties</span><strong>−${esc(money(exits, currency))}</strong></div><div class="flow-card balance"><span>Solde de la période</span><strong>${esc(money(entries - exits, currency))}</strong></div>`;
    renderFinance(rows); renderOperations(period);
  }
  function renderFinance(rows) {
    const ordered = [...rows].sort((a, b) => isoDate(b.date).localeCompare(isoDate(a.date)));
    $("#finance-count").textContent = rows.length + " mouvement" + (rows.length > 1 ? "s" : "");
    $("#finance-rows").innerHTML = ordered.length ? ordered.slice(0, state.fin).map(r => `<article class="operation finance-row ${r.direction}"><span class="flow-sign">${r.direction === "in" ? "+" : "−"}</span><div><b>${esc(r.type)}</b><p>${esc(r.person || r.label || "Établissement")}</p><small>${esc(dateLabel(isoDate(r.date)))}</small></div><strong class="amount">${esc(money(r.amount, r.currency))}</strong></article>`).join("") : `<p class="muted">Aucun mouvement financier pour cette période.</p>`;
    moreBtn("#finance-rows", ordered.length, state.fin, "fin");
  }
  function renderOperations(period) {
    const rows = state.operations.filter(o => inPeriod(o.date, period)).sort((a, b) => isoDate(b.date).localeCompare(isoDate(a.date)));
    $("#operation-count").textContent = rows.length + " opération" + (rows.length > 1 ? "s" : "");
    $("#operations").innerHTML = rows.length ? rows.slice(0, state.ops).map(o => `<article class="operation"><span class="operation-dot"></span><div><b>${esc(o.libelle || "Opération")}</b><p>${esc(o.objet || "Établissement")}</p><small>${esc(dateLabel(isoDate(o.date)))}</small></div><strong class="amount">${o.montant ? esc(money(o.montant, o.devise)) : "—"}</strong></article>`).join("") : `<p class="muted">Aucune activité pour cette période.</p>`;
    moreBtn("#operations", rows.length, state.ops, "ops");
  }
  function moreBtn(sel, total, shown, key) {
    if (total <= shown) return;
    const left = total - shown;
    $(sel).insertAdjacentHTML("beforeend", `<button type="button" class="quiet more" data-more="${key}">Afficher plus (${left} restant${left > 1 ? "s" : ""})</button>`);
  }
  document.addEventListener("click", e => { const b = e.target.closest("[data-more]"); if (!b) return; state[b.dataset.more] += 10; renderPeriod(); });
  ["#period-start", "#period-end"].forEach(s => $(s).addEventListener("change", renderPeriod));
  document.addEventListener("visibilitychange", () => { if (!document.hidden && navigator.onLine && state.data) load().catch(() => {}); });
  function showLogin(message) {
    $("#login").classList.remove("hidden"); $("#dashboard").classList.add("hidden");
    if (message) $("#login-error").textContent = message;
  }
  function failure(error) {
    const cached = readCache();
    const authFailure = error && ["ACCES_PROPRIETAIRE_REFUSE", "OWNER_TOKEN_REQUIRED"].includes(error.code);
    if (cached && state.ownerCode && !authFailure) {
      render(cached.data); startAutoRefresh();
      $("#cache-note").textContent = "Copie locale affichée · dernière synchronisation réussie le " + new Date(cached.savedAt).toLocaleString("fr-FR") + ".";
      $("#cache-note").classList.remove("hidden"); $("#sync-status").textContent = "Copie locale"; return;
    }
    showLogin(error?.message || "Code refusé ou publication momentanément indisponible. Vérifiez le code puis réessayez.");
    $("#empty").classList.add("hidden");
    $("#sync-status").textContent = "Hors ligne";
  }
  const boot = () => state.ownerCode ? load(state.ownerCode).catch(failure) : showLogin("Scannez le QR code ou saisissez votre code d’accès pour continuer.");
  $("#scan-owner-qr").addEventListener("click", () => startScanner().catch(error => { stopScanner(); $("#login-error").textContent = error.message; }));
  $("#stop-owner-qr").addEventListener("click", stopScanner);
  $("#owner-login").addEventListener("click", () => { stopScanner(); load($("#owner-code").value).catch(failure); });
  $("#owner-code").addEventListener("keydown", event => { if (event.key === "Enter") $("#owner-login").click(); });
  $("#retry").addEventListener("click", () => { $("#empty").classList.add("hidden"); showLogin(); boot(); });
  $("#period").addEventListener("change", () => { state.fin = 12; state.ops = 10; $("#custom-period").classList.toggle("hidden", $("#period").value !== "custom"); if ($("#period").value !== "custom") renderPeriod(); });
  $("#apply-period").addEventListener("click", () => {
    $("#sync-status").textContent = "Actualisation…";
    load(state.ownerCode).catch(() => { $("#sync-status").textContent = "Actualisation impossible"; });
  });
  showLogin("Scannez le QR code ou saisissez votre code d’accès pour continuer.");
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
})();
