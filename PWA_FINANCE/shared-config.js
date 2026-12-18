// Valeurs par défaut si ../shared-config.js n'existe pas (PWA déployée seule).
// Si ../shared-config.js a été chargé avant ce fichier, il est conservé tel quel.
// Clé publishable uniquement : jamais de clé service_role.
window.ELIMU_SHARED_CONFIG = window.ELIMU_SHARED_CONFIG || {
  supabaseUrl: "",
  supabasePublishableKey: "",
  mobilePwaToken: ""
};
