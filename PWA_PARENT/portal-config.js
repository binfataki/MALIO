// Configuration du portail parent via Supabase.
window.ELIMU_CONFIG = {
  appsScriptUrl: window.ELIMU_getCentralAppsScriptUrl(),
  supabaseUrl: window.ELIMU_ESTABLISHMENT_CONFIG.supabaseUrl,
  supabaseFunctionUrl: window.ELIMU_ESTABLISHMENT_CONFIG.supabaseFunctionUrl,
  supabasePublishableKey: window.ELIMU_ESTABLISHMENT_CONFIG.supabasePublishableKey,
  webPushVapidPublicKey: window.ELIMU_ESTABLISHMENT_CONFIG.webPushVapidPublicKey,
  schoolId: window.ELIMU_SHARED_CONFIG.schoolId || "",
  role: window.ELIMU_SHARED_CONFIG.parentRole || "PARENTS",
  configVersion: window.ELIMU_SHARED_CONFIG.configVersion || ""
};

window.ELIMU_PARENT_SESSION_KEY = "elimu_parent_session_" + window.ELIMU_CONFIG.configVersion;

const ELIMU_URL_STORAGE_KEY = "elimu_parent_online_config";
window.ELIMU_getAppsScriptUrl = function () {
  try {
    const saved = JSON.parse(localStorage.getItem(ELIMU_URL_STORAGE_KEY) || "null");
    if (saved && saved.configVersion === window.ELIMU_CONFIG.configVersion && saved.appsScriptUrl) return saved.appsScriptUrl;
  } catch (e) {}
  return window.ELIMU_CONFIG.appsScriptUrl;
};
window.ELIMU_setAppsScriptUrl = function (url) {
  localStorage.setItem(ELIMU_URL_STORAGE_KEY, JSON.stringify({ appsScriptUrl: url.trim(), configVersion: window.ELIMU_CONFIG.configVersion }));
};

