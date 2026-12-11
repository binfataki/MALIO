// Configuration publique de l'école pour GitHub Pages.
// Ne jamais mettre ici une clé service_role ou une clé secrète.
const shared = window.ELIMU_SHARED_CONFIG || {};
window.SUPABASE_URL = shared.supabaseUrl || "";
window.SUPABASE_PUBLISHABLE_KEY = shared.supabasePublishableKey || "";
window.ELIMU_FINANCE_CONFIG = {
  supabaseUrl: window.SUPABASE_URL,
  supabasePublishableKey: window.SUPABASE_PUBLISHABLE_KEY,
  mobilePwaToken: shared.mobilePwaToken || ""
};
