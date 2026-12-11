// api.js — Gestionnaire Supabase pour le portail parent.

const ELIMU_Api = {
  async directCall(action, payload) {
    const url = window.ELIMU_CONFIG.supabaseFunctionUrl;
    if (!url) throw new Error("Supabase direct non configuré.");
    const headers = { "Content-Type": "application/json" };
    if (window.ELIMU_CONFIG.supabasePublishableKey) headers.apikey = window.ELIMU_CONFIG.supabasePublishableKey;
    const response = await fetch(url, { method: "POST", headers, body: JSON.stringify(Object.assign({ action }, payload || {})), cache: "no-store" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.ok) throw Object.assign(new Error(data.message || data.error || "Supabase indisponible"), { code: data.error || "SUPABASE_ERROR" });
    return Object.prototype.hasOwnProperty.call(data, "result") ? data.result : data;
  },

  async call(action, payload) {
    let directError = null;
    try { return await this.directCall(action, payload); } catch (error) {
      directError = error;
      // Un endpoint Supabase configuré doit rester la source principale.
      // On ne bascule vers Google Sheets que pour une indisponibilité réseau
      // sans réponse HTTP, jamais pour une erreur métier ou d'autorisation.
      if (error && error.code && error.code !== "SUPABASE_ERROR") throw error;
    }
    const url = window.ELIMU_getAppsScriptUrl();
    if (!url || url.indexOf("A_REMPLACER") !== -1) {
      if (directError) throw directError;
      throw new Error("Connexion non configurée.");
    }
    const body = JSON.stringify(Object.assign({ action, schoolId: window.ELIMU_CONFIG.schoolId, role: window.ELIMU_CONFIG.role }, payload || {}));
    const readOnly = !["updateLicense", "registerInstallation"].includes(action);
    const target = readOnly ? url + "?" + new URLSearchParams(JSON.parse(body)) : url;
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 20000);
    let res;
    try {
      res = await fetch(target, Object.assign({ signal: ctl.signal }, readOnly ? {} : {
        method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body
      }));
    } catch (e) {
      throw new Error(e.name === "AbortError" ? "Le service n'a pas répondu." : "Connexion impossible. Vérifiez votre réseau.");
    } finally { clearTimeout(timer); }
    if (!res.ok) throw new Error("Erreur réseau (" + res.status + ")");
    const data = await res.json().catch(() => null);
    if (!data || !data.ok) throw new Error(data?.message || data?.error || "Erreur serveur");
    return Object.prototype.hasOwnProperty.call(data, "result") ? data.result : data;
  },

  async createParentSession(telephone) {
    return this.call("parentSessionCreate", { telephone });
  },

  async createParentSessionFromQr(qr) {
    return this.call("parentQrSessionCreate", { qr });
  },

  async restoreParentSession(token) {
    return this.call("parentSessionLookup", { token });
  },

  isOnline() {
    return navigator.onLine;
  }
};

window.ELIMU_Api = ELIMU_Api;
