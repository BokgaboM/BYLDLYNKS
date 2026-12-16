/* ==========================================================================
   BYLDLYNKS — Supabase connection
   Loaded on every page AFTER the supabase-js library and BEFORE script.js / dashboard.js.
   The publishable key is safe in the browser: Row Level Security (schema.sql)
   decides what it can read and write. NEVER put the secret key in this file.
   To switch Supabase off (back to prototype mode), set enabled to false.
   ========================================================================== */
window.BYLDLYNKS_SUPABASE = {
  enabled: true,
  url: 'https://wujzluraszwnpphdfmdz.supabase.co',
  publishableKey: 'sb_publishable_ITHkkDGdepjVdDfYMDMRfg_GNFFRv6E'
};

// Did we arrive from the "confirm your email" link? (read before Supabase tidies the address bar)
window.BYLDLYNKS_RECOVERY = /type=recovery/.test(location.hash + location.search);               // clicked a password-reset link
window.BYLDLYNKS_FROM_EMAIL = !window.BYLDLYNKS_RECOVERY && /access_token|type=(signup|magiclink|email)/.test(location.hash + location.search);

window.byldlynksDb = (window.BYLDLYNKS_SUPABASE.enabled && window.supabase)
  ? window.supabase.createClient(window.BYLDLYNKS_SUPABASE.url, window.BYLDLYNKS_SUPABASE.publishableKey)
  : null;

// Which dashboard belongs to which role
window.BYLDLYNKS_DASHBOARDS = {
  client: 'dashboard-client.html',
  professional: 'dashboard-professional.html',
  store: 'dashboard-hardware.html'
};
