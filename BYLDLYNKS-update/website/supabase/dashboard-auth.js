/* ==========================================================================
   BYLDLYNKS — keeps the dashboards in step with the real Supabase sign-in.
   Load on each dashboard AFTER config.js and BEFORE dashboard.js.
   - No real session  -> back to the home page (except with ?preview)
   - Wrong dashboard for your role -> sent to the right one (admins can open any)
   - Log out signs you out of Supabase too
   ========================================================================== */
(() => {
  'use strict';
  const db = window.byldlynksDb;
  if (!db) return;                                   // Supabase switched off: dashboard.js works as before

  const KEY = 'byldlynks.session';
  const preview = new URLSearchParams(location.search).has('preview');
  const here = location.pathname.split('/').pop() || 'index.html';

  // New tab or refresh: dashboard.js only knows about sessionStorage, so copy the saved Supabase sign-in into it
  // straight away (synchronously, before dashboard.js runs its check). The async check below confirms it.
  if (!sessionStorage.getItem(KEY)) {
    try {
      const ref = new URL(window.BYLDLYNKS_SUPABASE.url).hostname.split('.')[0];
      const saved = JSON.parse(localStorage.getItem(`sb-${ref}-auth-token`) || 'null');
      const user = saved?.user;
      if (user) sessionStorage.setItem(KEY, JSON.stringify({
        name: user.user_metadata?.full_name || '', email: user.email, role: user.user_metadata?.role || 'client', signedInAt: Date.now()
      }));
    } catch { /* nothing saved */ }
  }

  // Log out: end the Supabase session first, then leave (capture phase runs before dashboard.js)
  document.addEventListener('click', async e => {
    if (!e.target.closest('[data-logout]')) return;
    e.preventDefault(); e.stopImmediatePropagation();
    try { await db.auth.signOut(); } catch { /* offline: still leave */ }
    sessionStorage.removeItem(KEY);
    location.href = 'index.html';
  }, true);

  (async () => {
    const { data: { session } } = await db.auth.getSession();
    if (!session) {
      if (!preview) { sessionStorage.removeItem(KEY); location.replace('index.html'); }
      return;
    }
    let profile = null;
    try { ({ data: profile } = await db.from('profiles').select('full_name, role').eq('id', session.user.id).single()); } catch { /* fall back below */ }
    const role = profile?.role || session.user.user_metadata?.role || 'client';   // role chosen at sign-up if the table can't be read
    const own = window.BYLDLYNKS_DASHBOARDS[role];
    if (own && own !== here && !preview) { location.replace(own); return; }   // admins have no "own" page, so they may stay
  })();
})();
