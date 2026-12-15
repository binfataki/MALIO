// ELIMU — configuration PWA du projet Supabase LIVRAISON / MASOMO
// Copier ce fichier dans IMPORT_GITHUB_LIVRAISON\shared-config.js.
// Ne jamais mettre ici une clé secrète Supabase ou VAPID privée.
window.ELIMU_SHARED_CONFIG = {
  supabaseUrl: "https://mqtdmgnoiejqiueaekkj.supabase.co",
  supabasePublishableKey: "sb_publishable_n-sZceMe-s8CdBIbL2lXGg_Ct2k8b7_",
  mobilePwaToken: "222222",
  webPushVapidPublicKey: "BEBXT06YD22wyG28E3ik4WVPD2uEZSWTg9X_yaOX8ffUQ0uvRUNSOTTpHbT-VFa-fyeXt4I3Jv8KBQbpul8RDXs",
  appsScriptUrl: "https://script.google.com/macros/s/A_COMPLETER/exec",
  schoolId: "",
  parentRole: "PARENTS",
  configVersion: "2026-12-15-livraison"
};
window.ELIMU_SHARED_CONFIG.supabaseFunctionUrl =
  window.ELIMU_SHARED_CONFIG.supabaseUrl.replace(/\/$/, "") + "/functions/v1/portal-api";
