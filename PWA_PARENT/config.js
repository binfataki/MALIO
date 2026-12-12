// Configuration Supabase de l'établissement client.
// Remplir ces valeurs pour chaque école ; aucune clé secrète ici.
const shared = window.ELIMU_SHARED_CONFIG || {};
window.ELIMU_ESTABLISHMENT_CONFIG = {
  appsScriptUrl: shared.appsScriptUrl || "",
  configVersion: shared.configVersion || "",
  supabaseUrl: shared.supabaseUrl || "",
  supabaseFunctionUrl: shared.supabaseFunctionUrl || "",
  supabasePublishableKey: shared.supabasePublishableKey || "",
  webPushVapidPublicKey: shared.webPushVapidPublicKey || ""
};

window.ELIMU_APPS_SCRIPT_URL = window.ELIMU_ESTABLISHMENT_CONFIG.appsScriptUrl;
window.ELIMU_getCentralAppsScriptUrl = function () { return window.ELIMU_ESTABLISHMENT_CONFIG.appsScriptUrl; };


