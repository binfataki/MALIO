// Fichier unique de configuration publique des PWAs ELIMU.
// Ne jamais placer ici une cle service_role ou une cle Supabase secrete.
window.ELIMU_SHARED_CONFIG = {
  supabaseUrl: "https://ufcislpookwgedvfjxfr.supabase.co",
  supabasePublishableKey: "sb_publishable_wauhGRHIAQa-CEgEiK-UZw_ynwHPy0r",
  mobilePwaToken: "222222",
  webPushVapidPublicKey: "BEBXT06YD22wyG28E3ik4WVPD2uEZSWTg9X_yaOX8ffUQ0uvRUNSOTTpHbT-VFa-fyeXt4I3Jv8KBQbpul8RDXs",
  appsScriptUrl: "",
  schoolId: "",
  parentRole: "PARENTS"
};
window.ELIMU_SHARED_CONFIG.supabaseFunctionUrl =
  window.ELIMU_SHARED_CONFIG.supabaseUrl.replace(/\/$/, '') + '/functions/v1/portal-api';
window.ELIMU_SHARED_CONFIG.configVersion = '2026-12-11-client-1';
