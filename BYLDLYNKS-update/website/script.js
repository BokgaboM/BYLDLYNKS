/* ==========================================================================
   BYLDLYNKS — script.js (Step 3 of 3)
   Works with index.html + styles.css. Plain JavaScript, no libraries.
   Sections: 0 Settings · 1 Helpers · 2 Mobile menu · 3 Nav highlight ·
             4 Modals · 5 Forms + sign-in flow (credentials -> role -> password check -> dashboard) ·
             6 Search & filters · 7 Small extras (includes the logo fallback)
   Everything sits inside one function so nothing leaks into the global scope.
   ========================================================================== */
(() => {
  'use strict';

  /* ---------- 0. SETTINGS — flip useServer to true once your PHP endpoints exist ---------- */
  const CONFIG = {
    useServer: false,                                            // false = pretend the server replied (prototype)
    endpoints: { login: 'php/login.php', register: 'php/register.php', confirm: 'php/confirm.php' },
    sessionKey: 'byldlynks.session',                                // what the dashboards read: { name, email, role, signedInAt } (never the password)
    dashboardsReady: { client: true, professional: true, store: true }   // flip each to true once its dashboard page exists
  };

  /* ---------- 1. HELPERS ---------- */
  const $  = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const scrollBehavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  const ERROR_RED = '#ff6b6b';

  /* ---------- 2. MOBILE MENU (styles.css shows it when .primary-nav has .is-open) ---------- */
  const nav = $('#primary-nav');
  const toggle = $('.nav-toggle');

  function setMenu(open) {
    nav.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    $('use', toggle).setAttribute('href', open ? '#i-close' : '#i-menu');   // hamburger <-> close icon
  }
  toggle.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
  nav.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });        // choosing a link closes it
  document.addEventListener('click', e => { if (!e.target.closest('.site-header')) setMenu(false); });   // so does tapping outside
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) { setMenu(false); toggle.focus(); }
  });
  matchMedia('(min-width: 1081px)').addEventListener('change', e => { if (e.matches) setMenu(false); });

  /* ---------- 3. NAV HIGHLIGHT — each page marks its own link with aria-current in the HTML ---------- */

  /* ---------- 4. MODALS — native <dialog>: Esc key and focus trapping come free ---------- */
  function unlockPage() {
    if ($('dialog[open]')) return;                               // another modal is still open (e.g. switching)
    document.documentElement.style.overflow = '';
    document.documentElement.style.paddingRight = '';
  }
  function openModal(name) {
    const dlg = $('#modal-' + name);
    if (!dlg) return;
    setMenu(false);
    const scrollbar = innerWidth - document.documentElement.clientWidth;   // stop the page jumping sideways
    document.documentElement.style.overflow = 'hidden';                    // lock background scrolling
    if (scrollbar > 0) document.documentElement.style.paddingRight = scrollbar + 'px';
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    $('input, select', dlg)?.focus();                                      // start typing straight away
  }
  function closeModal(dlg) { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); }

  document.addEventListener('click', e => {                     // one listener handles every modal control
    const opener = e.target.closest('[data-modal-open]');
    if (opener) return openModal(opener.dataset.modalOpen);
    const swap = e.target.closest('[data-modal-switch]');
    if (swap) { e.preventDefault(); closeModal(swap.closest('dialog')); return openModal(swap.dataset.modalSwitch); }
    const closer = e.target.closest('[data-modal-close]');
    if (closer) return closeModal(closer.closest('dialog'));
    // (the access pop-up ignores backdrop clicks: closing it would throw the sign-in away)
    if (e.target.matches('dialog.modal') && e.target.id !== 'modal-access') {                     // a click on the dark backdrop closes the modal
      const r = e.target.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeModal(e.target);
    }
    if (e.target.closest('a[href="#"]')) e.preventDefault();    // placeholder links (legal pages not built yet)
  });

  /* ---------- 5. FORMS — client-side checks for a good experience; PHP must re-check everything ---------- */
  function setPasswordVisible(btn, show) {
    $('input', btn.closest('.field')).type = show ? 'text' : 'password';
    btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    btn.setAttribute('aria-pressed', String(show));
    btn.style.color = show ? 'var(--orange)' : '';               // orange eye = password is visible
  }
  $$('[data-toggle-password]').forEach(btn =>
    btn.addEventListener('click', () => setPasswordVisible(btn, btn.getAttribute('aria-pressed') !== 'true')));

  function say(form, text, ok = false) {                        // message line under the submit button
    const line = $('.form-status', form);
    line.textContent = text;
    line.style.color = ok ? '' : ERROR_RED;
  }
  function clearState(form) {
    say(form, '', true);
    $$('input, select', form).forEach(el => {
      el.setCustomValidity('');
      el.removeAttribute('aria-invalid');
      const box = el.closest('.field'); if (box) box.style.boxShadow = '';
    });
  }

  // Live checks on the Register form
  const pw = $('#reg-password'), confirm = $('#reg-confirm'), phone = $('#reg-phone');
  const checkMatch = () => confirm.setCustomValidity(confirm.value && pw.value !== confirm.value ? 'Passwords do not match.' : '');
  const checkPhone = () => {
    const digits = phone.value.replace(/\D/g, '').length;
    phone.setCustomValidity(phone.value && (digits < 9 || digits > 13) ? 'Enter a valid phone number.' : '');
  };
  pw.addEventListener('input', checkMatch);
  confirm.addEventListener('input', checkMatch);
  phone.addEventListener('input', checkPhone);

  async function sendAuth(form, kind) {
    if (!CONFIG.useServer) {                                    // prototype mode
      await new Promise(done => setTimeout(done, 700));
      return { ok: true, message: (kind === 'login' ? 'Welcome back!' : 'Account created!') + ' (prototype mode: no server connected yet)' };
    }
    const res = await fetch(CONFIG.endpoints[kind], { method: 'POST', body: new FormData(form) });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, message: data.message || (res.ok ? 'Success.' : 'Something went wrong. Please try again.') };
  }

  function firstProblem(form) {                                  // highlight every invalid field, hand back the first one
    const invalid = $$('input, select', form).filter(el => !el.checkValidity());
    invalid.forEach(el => {
      el.setAttribute('aria-invalid', 'true');
      const box = el.closest('.field'); if (box) box.style.boxShadow = `inset 0 0 0 1px ${ERROR_RED}`;
    });
    return invalid[0] || null;
  }
  function busy(form, on) {                                      // stop double-clicks while waiting
    const btn = $('[type="submit"]', form);
    btn.disabled = on; btn.style.opacity = on ? '.6' : '';
  }
  $$('.auth-form').forEach(form => form.addEventListener('input', e => {   // typing removes the red highlight
    e.target.removeAttribute('aria-invalid');
    const box = e.target.closest('.field'); if (box) box.style.boxShadow = '';
  }));

  /* ---------- 5a. SUPABASE (real accounts) — on when supabase/config.js set window.byldlynksDb ---------- */
  const db = window.byldlynksDb || null;
  const DASH = window.BYLDLYNKS_DASHBOARDS || {};
  let mode = null;                                               // 'register' | 'admin' while the role pop-up is open in Supabase mode
  let supaUser = null;                                           // { user, profile } after an admin logs in
  function friendly(err) {                                       // Supabase's messages, in plain words
    const m = (err?.message || '').toLowerCase();
    if (m.includes('invalid login')) return 'Wrong email or password. Please try again.';
    if (m.includes('not confirmed')) return 'Please confirm your email first. Check your inbox for the link from BYLDLYNKS.';
    if (m.includes('already registered') || m.includes('already been registered')) return 'That email already has an account. Log in instead.';
    if (m.includes('rate limit') || m.includes('too many')) return 'Too many attempts. Please wait a minute and try again.';
    if (m.includes('fetch') || m.includes('network')) return 'Network problem. Please check your connection and try again.';
    return err?.message || 'Something went wrong. Please try again.';
  }
  function startSession(user, profile, role) {                   // what the dashboards read to show your name
    sessionStorage.setItem(CONFIG.sessionKey, JSON.stringify({ name: profile?.full_name || '', email: user.email, role, signedInAt: Date.now() }));
  }
  // The person's name and role. Read from the profiles table; if the database can't be read yet
  // (for example before 002_permissions_and_contact.sql is run) fall back to what they chose at sign-up.
  async function getProfile(user) {
    try {
      const { data, error } = await db.from('profiles').select('full_name, role').eq('id', user.id).single();
      if (!error && data) return data;
    } catch { /* fall through */ }
    const meta = user.user_metadata || {};
    return { full_name: meta.full_name || '', role: meta.role || 'client' };
  }

  async function supabaseLogin(form) {
    const data = new FormData(form);
    const { data: auth, error } = await db.auth.signInWithPassword({ email: data.get('email'), password: data.get('password') });
    if (error) { say(form, friendly(error)); return false; }
    const profile = await getProfile(auth.user);
    if ($('#job-form') && profile.role === 'client') {           // logged in to post a job: stay on this page
      startSession(auth.user, profile, profile.role);
      closeModal(form.closest('dialog'));
      $('[data-job-signin]')?.setAttribute('hidden', '');
      const st = $('#job-form .form-status'); st.style.color = ''; st.textContent = `Welcome back${profile.full_name ? ', ' + profile.full_name.split(' ')[0] : ''}! You can post your job now.`;
      return true;
    }
    if (profile && DASH[profile.role]) {                         // client / professional / store: straight to their dashboard
      startSession(auth.user, profile, profile.role);
      say(form, 'Welcome back! Opening your dashboard…', true);
      location.href = DASH[profile.role];
      return true;
    }
    supaUser = { user: auth.user, profile }; mode = 'admin';     // admin: choose which dashboard to open
    closeModal(form.closest('dialog'));
    openAccess();
    $('[data-role-sub]', access).textContent = 'You’re an admin. Choose which dashboard to open.';
    return true;
  }

  function supabaseRegisterStart(form) {                         // keep the details, then ask which role
    const data = new FormData(form);
    pending = { name: data.get('name') || '', email: data.get('email'), phone: data.get('phone') || '', password: data.get('password') };
    mode = 'register';
    closeModal(form.closest('dialog'));
    openAccess();
    $('[data-role-sub]', access).textContent = 'How will you use BYLDLYNKS? This sets up your account.';
  }

  async function finishWithRole(card) {
    const role = card.dataset.role, status = $('[data-role-status]', access);
    const cards = $$('.role-card', access);
    if (mode === 'admin') { startSession(supaUser.user, supaUser.profile, role); location.href = card.dataset.dashboard; return; }
    if (mode === 'oauth') {                                      // signed in with Google/Apple: save the role once, then open the dashboard
      cards.forEach(c => { c.disabled = true; c.style.opacity = '.6'; });
      status.style.color = ''; status.textContent = 'Setting up your account…';
      const { error } = await db.rpc('set_my_role', { new_role: role });
      if (error) {
        cards.forEach(c => { c.disabled = false; c.style.opacity = ''; });
        status.style.color = ERROR_RED; status.textContent = friendly(error); return;
      }
      const profile = await getProfile(supaUser.user);
      startSession(supaUser.user, profile, profile.role || role);
      location.href = DASH[profile.role] || card.dataset.dashboard;
      return;
    }
    cards.forEach(c => { c.disabled = true; c.style.opacity = '.6'; });
    status.style.color = ''; status.textContent = 'Creating your account…';
    const { data, error } = await db.auth.signUp({
      email: pending.email,
      password: pending.password,
      options: { data: { full_name: pending.name, phone: pending.phone, role }, emailRedirectTo: new URL('index.html', location.href).href }
    });
    const taken = data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0;
    if (error || taken) {
      cards.forEach(c => { c.disabled = false; c.style.opacity = ''; });
      status.style.color = ERROR_RED;
      status.textContent = taken ? 'That email already has an account. Close this and log in instead.' : friendly(error);
      return;
    }
    if (data.session) {                                          // email confirmation is off: signed in straight away
      startSession(data.user, { full_name: pending.name }, role);
      status.textContent = 'Account created! Opening your dashboard…';
      location.href = card.dataset.dashboard;
      return;
    }
    // Email confirmation is on: show a clear "check your inbox" screen instead of the role cards
    $('.role-grid', access).hidden = true;
    $('[data-role-sub]', access).textContent = '';
    status.style.color = '';
    status.textContent = '';
    const box = document.createElement('div');
    box.className = 'check-email';
    const h = document.createElement('h3'); h.textContent = 'Check your email to finish';
    const p1 = document.createElement('p');
    p1.append('We sent a confirmation link to ', Object.assign(document.createElement('b'), { textContent: pending.email }),
      `. Click it and you’ll land straight in your ${card.querySelector('.role-name')?.textContent.trim() || ''} dashboard.`);
    const p2 = document.createElement('p'); p2.className = 'check-email-small'; p2.textContent = 'Can’t find it? Check your spam folder, or send it again.';
    const again = Object.assign(document.createElement('button'), { type: 'button', className: 'btn btn-ghost', textContent: 'Send the email again' });
    const email = pending.email;
    again.addEventListener('click', async () => {
      again.disabled = true;
      const { error: err } = await db.auth.resend({ type: 'signup', email, options: { emailRedirectTo: new URL('index.html', location.href).href } });
      p2.textContent = err ? friendly(err) : 'Sent again. It can take a minute to arrive.';
      again.disabled = false;
    });
    box.append(h, p1, p2, again);
    status.append(box);
  }

  /* Step 1 of the flow: Login / Register credentials. Accepted -> swap straight to the access pop-up. */
  let pending = null;                                            // { name, email, password } kept in memory only, never saved anywhere
  ['login-form', 'register-form'].forEach(id => {
    const form = $('#' + id);
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const bad = firstProblem(form);
      if (bad) { say(form, bad.validationMessage || 'Please complete the highlighted fields.'); bad.focus(); return; }
      busy(form, true); say(form, 'Please wait…', true);
      try {
        if (db) {                                                // real accounts
          if (id === 'login-form') await supabaseLogin(form); else supabaseRegisterStart(form);
          return;
        }
        const result = await sendAuth(form, id === 'login-form' ? 'login' : 'register');
        if (!result.ok) { say(form, result.message); return; }
        const data = new FormData(form);                         // grab the values BEFORE closing, because closing resets the form
        pending = { name: data.get('name') || '', email: data.get('email'), password: data.get('password') };
        closeModal(form.closest('dialog'));
        openAccess();
      } catch {
        say(form, 'Network problem. Please try again.');
      } finally {
        busy(form, false);
      }
    });
  });

  /* Steps 2 and 3: choose a role, then re-enter the password. Both stages live in #modal-access. */
  const access = $('#modal-access');
  const stages = $$('.stage', access);
  const confirmForm = $('#confirm-form');
  const confirmField = $('#confirm-password');
  let chosen = null;                                             // { role, dashboard, label, icon, card }

  function showStage(name, { focus = true } = {}) {
    stages.forEach(s => { s.hidden = s.dataset.stage !== name; });
    access.setAttribute('aria-labelledby', $('.stage:not([hidden]) h2', access).id);   // screen readers announce the stage
    if (!focus) return;
    if (name === 'role') (chosen?.card || $('.role-card', access)).focus(); else confirmField.focus();
  }
  function openAccess() { openModal('access'); showStage('role'); }

  $$('.role-card', access).forEach(card => card.addEventListener('click', () => {
    if (db && mode) { finishWithRole(card); return; }
    chosen = { role: card.dataset.role, dashboard: card.dataset.dashboard, label: $('.role-name', card).textContent,
               icon: $('use', card).getAttribute('href'), card };
    $('[data-role-label]', access).textContent = chosen.label;                 // the chip above the heading
    $('[data-role-icon]', access).setAttribute('href', chosen.icon);
    $('.modal-sub', confirmForm.closest('.stage')).textContent = `Enter your password again to open your ${chosen.label} dashboard`;
    showStage('confirm');
  }));
  $('[data-stage-back]', access).addEventListener('click', e => {
    e.preventDefault();
    confirmForm.reset(); clearState(confirmForm);
    showStage('role');
  });

  async function verifyPassword(typed) {
    if (!CONFIG.useServer) {                                     // prototype: compare with what was typed a moment ago
      await new Promise(done => setTimeout(done, 500));
      return typed === pending?.password ? { ok: true } : { ok: false, message: 'That password does not match. Please try again.' };
    }
    const body = new FormData(confirmForm); body.append('role', chosen.role);   // real mode: PHP checks the password (and should limit attempts)
    const res = await fetch(CONFIG.endpoints.confirm, { method: 'POST', body });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, message: data.message || 'Verification failed. Please try again.' };
  }

  confirmForm.addEventListener('submit', async e => {
    e.preventDefault();
    const bad = firstProblem(confirmForm);
    if (bad) { say(confirmForm, 'Please enter your password.'); bad.focus(); return; }
    let leaving = false;
    busy(confirmForm, true); say(confirmForm, 'Verifying…', true);
    try {
      const result = await verifyPassword(confirmField.value);
      if (!result.ok) {                                          // wrong password: stay here and let them retry
        confirmField.setAttribute('aria-invalid', 'true');
        confirmField.closest('.field').style.boxShadow = `inset 0 0 0 1px ${ERROR_RED}`;
        say(confirmForm, result.message); confirmField.select(); return;
      }
      sessionStorage.setItem(CONFIG.sessionKey, JSON.stringify({ name: pending.name, email: pending.email, role: chosen.role, signedInAt: Date.now() }));
      if (CONFIG.dashboardsReady[chosen.role]) {
        leaving = true;
        say(confirmForm, `Verified. Opening your ${chosen.label} dashboard…`, true);
        setTimeout(() => { location.href = chosen.dashboard; }, 500);
      } else {                                                   // page not built yet: say so instead of landing on a browser error
        say(confirmForm, `Verified as ${chosen.label}. ${chosen.dashboard} is not built yet. Set it to true in CONFIG.dashboardsReady when it exists.`, true);
      }
    } catch {
      say(confirmForm, 'Network problem. Please try again.');
    } finally {
      if (!leaving) busy(confirmForm, false);
    }
  });

  $$('dialog.modal').forEach(dlg => dlg.addEventListener('close', () => {   // tidy up whenever a modal closes
    const form = $('form', dlg);
    form.reset(); clearState(form);
    $$('[data-toggle-password]', dlg).forEach(btn => setPasswordVisible(btn, false));
    if (dlg === access) {
      pending = null; chosen = null; mode = null; supaUser = null; showStage('role', { focus: false });
      const st = $('[data-role-status]', access); if (st) st.textContent = '';
      $('[data-role-sub]', access).textContent = 'Select how you want to use BYLDLYNKS today';
      $$('.role-card', access).forEach(c => { c.disabled = false; c.style.opacity = ''; });
      $('.role-grid', access).hidden = false;
    }   // a closed sign-in starts over
    unlockPage();
  }));

  /* ---------- 5b. FORGOT PASSWORD — email a code, confirm it, choose a new password, log straight in ----------
     Needs the Supabase "Reset Password" email template to show {{ .Token }} (see supabase/README.md). */
  const resetDlg = $('#modal-reset');
  if (resetDlg) {
    const emailForm = $('#reset-email-form'), codeForm = $('#reset-code-form'), passForm = $('#reset-pass-form');
    const sub = $('[data-reset-sub]', resetDlg);
    let resetEmail = '';
    function step(n) {
      [emailForm, codeForm, passForm].forEach((f, i) => { f.hidden = i !== n - 1; });
      $$('.reset-steps li', resetDlg).forEach(li => li.classList.toggle('is-on', Number(li.dataset.step) <= n));
      sub.textContent = n === 1 ? 'Enter the email you signed up with and we’ll send you a code.'
        : n === 2 ? `We emailed ${resetEmail}. Click the reset link in that email, or type the code here if your email shows one.`
        : 'Code confirmed. Choose a new password.';
      $('input', [emailForm, codeForm, passForm][n - 1])?.focus();
    }
    async function sendCode(form) {
      const { error } = await db.auth.resetPasswordForEmail(resetEmail, { redirectTo: new URL('index.html', location.href).href });
      if (error) { say(form, friendly(error)); return false; }
      return true;
    }
    emailForm.addEventListener('submit', async e => {
      e.preventDefault();
      const email = emailForm.email.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { say(emailForm, 'Please enter a valid email address.'); emailForm.email.focus(); return; }
      if (!db) { say(emailForm, 'Password reset works once Supabase is connected (supabase/config.js).'); return; }
      resetEmail = email;
      busy(emailForm, true); say(emailForm, 'Sending your code…', true);
      const sent = await sendCode(emailForm);
      busy(emailForm, false);
      if (sent) { say(emailForm, '', true); step(2); }
    });
    codeForm.addEventListener('submit', async e => {
      e.preventDefault();
      const token = codeForm.code.value.replace(/\D/g, '');
      if (token.length < 6) { say(codeForm, 'Enter the code from your email (at least 6 digits).'); codeForm.code.focus(); return; }
      busy(codeForm, true); say(codeForm, 'Checking…', true);
      const { error } = await db.auth.verifyOtp({ email: resetEmail, token, type: 'recovery' });
      busy(codeForm, false);
      if (error) {
        const m = (error.message || '').toLowerCase();
        say(codeForm, m.includes('expired') || m.includes('invalid') ? 'That code is wrong or has expired. Check it, or send a new one.' : friendly(error));
        return;
      }
      say(codeForm, '', true); step(3);                          // verified: Supabase has signed them in for the password change
    });
    $('[data-reset-resend]', resetDlg).addEventListener('click', async () => {
      say(codeForm, 'Sending a new code…', true);
      if (await sendCode(codeForm)) say(codeForm, 'New code sent. It can take a minute to arrive.', true);
    });
    $('[data-reset-restart]', resetDlg).addEventListener('click', () => { codeForm.reset(); say(codeForm, '', true); step(1); });
    passForm.addEventListener('submit', async e => {
      e.preventDefault();
      const pw = passForm.password.value, again = passForm.confirm.value;
      if (pw.length < 8) { say(passForm, 'Your new password needs at least 8 characters.'); passForm.password.focus(); return; }
      if (pw !== again) { say(passForm, 'The two passwords don’t match. Please retype it.'); passForm.confirm.focus(); return; }
      busy(passForm, true); say(passForm, 'Saving your new password…', true);
      const { data, error } = await db.auth.updateUser({ password: pw });
      if (error) {
        busy(passForm, false);
        const m = (error.message || '').toLowerCase();
        say(passForm, m.includes('different') || m.includes('same') ? 'Please choose a password different from your old one.' : friendly(error));
        return;
      }
      const user = data.user || (await db.auth.getUser()).data.user;   // already signed in: open their dashboard
      const profile = await getProfile(user);
      const target = DASH[profile.role];
      say(passForm, 'Password changed! Logging you in…', true);
      if (target) { startSession(user, profile, profile.role); location.href = target; return; }
      busy(passForm, false);
      closeModal(resetDlg);                                         // admin: let them pick a dashboard
      supaUser = { user, profile }; mode = 'admin'; openAccess();
      $('[data-role-sub]', access).textContent = 'You’re an admin. Choose which dashboard to open.';
    });
    // Arrived from the reset link in the email: Supabase has signed them in for the change, so go straight to step 3
    function startNewPassword(user) {
      if (resetDlg.open && !passForm.hidden) return;
      resetEmail = user?.email || '';
      openModal('reset'); step(3);
      sub.textContent = `Choose a new password${resetEmail ? ' for ' + resetEmail : ''}.`;
    }
    if (db) {
      db.auth.onAuthStateChange((event, session) => { if (event === 'PASSWORD_RECOVERY') startNewPassword(session?.user); });
      if (window.BYLDLYNKS_RECOVERY) db.auth.getSession().then(({ data: { session } }) => { if (session) startNewPassword(session.user); });
    }

    resetDlg.addEventListener('close', () => {                      // closing starts over next time
      [emailForm, codeForm, passForm].forEach(f => { f.reset(); say(f, '', true); });
      resetEmail = ''; step(1);
    });
  }

  /* ---------- 6. SEARCH & CATEGORY FILTERS ----------
     On a list page (Find Professionals, Hardware Stores) it filters the rows in place.
     On the home page there is nothing to filter, so it opens the right list page with the search in the address. */
  const searchForm = $('#search-form'), queryInput = $('#search-q'), categorySelect = $('#search-cat');
  const panelsBox = $('.panels');
  const CATEGORY_MATCH = {                                      // how each category recognises rows (matched on the row's text)
    Builders: /\bbuilder\b|construction|renovation/, Electricians: /electric/, Plumbers: /plumb/, Painters: /paint/,
    Architects: /architect/, Carpenters: /carpent|timber|wood/, Roofing: /roof|iron sheet/
  };
  const pageFor = category => (category === 'Hardware Stores' ? 'hardware.html' : 'professionals.html');

  function goSearch(term, category) {                            // home page: jump to the list page with the search filled in
    const url = new URL(pageFor(category), location.href);
    if (term) url.searchParams.set('q', term);
    if (category && category !== 'Hardware Stores') url.searchParams.set('cat', category);
    location.href = url.href;
  }

  if (searchForm && !panelsBox) {
    searchForm.addEventListener('submit', e => { e.preventDefault(); goSearch(queryInput.value.trim(), categorySelect.value); });
  }

  if (searchForm && panelsBox) {
    const results = document.createElement('div');
    results.className = 'form-status search-results';
    results.setAttribute('role', 'status');
    results.style.display = 'none';
    const resultsText = document.createElement('span');
    const clearBtn = Object.assign(document.createElement('button'), { type: 'button', className: 'btn btn-ghost btn-sm', textContent: 'Clear search' });
    results.append(resultsText, clearBtn);
    panelsBox.prepend(results);
    const chips = $$('.chip-filter');

    function rowMatches(row, term, category) {
      const text = row.textContent.toLowerCase();
      if (term && !text.includes(term)) return false;
      if (!category || category === 'Hardware Stores') return true;
      return CATEGORY_MATCH[category]?.test(text) ?? true;
    }
    function runSearch() {
      const term = queryInput.value.trim().toLowerCase();
      let category = categorySelect.value;
      if (category && pageFor(category) !== location.pathname.split('/').pop() && !$('#' + (category === 'Hardware Stores' ? 'hardware' : 'professionals'))) {
        goSearch(queryInput.value.trim(), category); return;     // e.g. "Hardware Stores" chosen on the professionals page
      }
      if ($('#hardware') && category === 'Hardware Stores') category = '';
      const active = Boolean(term || category);
      let total = 0;
      $$('.panel .row').forEach(row => {
        const ok = rowMatches(row, term, category);
        row.style.display = ok ? '' : 'none';                   // inline style: [hidden] would lose to .row{display:grid}
        if (ok) total++;
      });
      chips.forEach(c => c.classList.toggle('is-on', c.dataset.category === (categorySelect.value || '')));
      results.style.display = active ? 'flex' : 'none';
      const what = [term && `for “${queryInput.value.trim()}”`, category && `in ${category}`].filter(Boolean).join(' ');
      resultsText.textContent = total ? `${total} result${total === 1 ? '' : 's'} ${what}` : `No results ${what}. Try another keyword or trade.`;
    }
    function resetSearch() { queryInput.value = ''; categorySelect.value = $('#hardware') ? 'Hardware Stores' : ''; runSearch(); }

    searchForm.addEventListener('submit', e => { e.preventDefault(); runSearch(); });
    queryInput.addEventListener('search', () => { if (!queryInput.value) runSearch(); });   // the little × in the field
    clearBtn.addEventListener('click', resetSearch);
    chips.forEach(chip => chip.addEventListener('click', () => { categorySelect.value = chip.dataset.category; runSearch(); }));

    // Arrived from the home page search or a category tile: apply it
    const params = new URLSearchParams(location.search);
    if (params.get('q')) queryInput.value = params.get('q');
    if (params.get('cat') && [...categorySelect.options].some(o => o.text === params.get('cat'))) categorySelect.value = params.get('cat');
    if (params.get('q') || params.get('cat')) runSearch();
  }

  /* ---------- 7. SMALL EXTRAS ---------- */
  // Contact form (prototype): thank the visitor; connect it to Supabase or an email service later
  const contactForm = $('#contact-form');
  contactForm?.addEventListener('submit', async e => {
    e.preventDefault();
    const line = $('.form-status', contactForm);
    const first = contactForm.name.value.trim().split(' ')[0];
    line.style.color = '';
    if (db) {                                                    // saved to the contact_messages table
      busy(contactForm, true); line.textContent = 'Sending…';
      const { error } = await db.from('contact_messages').insert({
        name: contactForm.name.value.trim(), email: contactForm.email.value.trim(), message: contactForm.message.value.trim()
      });
      busy(contactForm, false);
      if (error) { line.style.color = ERROR_RED; line.textContent = 'Sorry, your message could not be sent. Please try again later.'; return; }
    }
    line.textContent = `Thanks, ${first}! We'll get back to you soon.`;
    contactForm.reset();
  });

  /* ---------- 5c. GOOGLE / APPLE SIGN-IN ---------- */
  // Each button only shows once that provider is switched on in Supabase (Authentication → Sign In / Providers).
  const OAUTH_FLAG = 'byldlynks.oauth';
  async function needsRole(user) {                               // Google/Apple accounts pick their role once (004_social_login.sql)
    try {
      const { data, error } = await db.rpc('my_profile');
      const row = Array.isArray(data) ? data[0] : data;
      return !error && row?.role_chosen === false;
    } catch { return false; }
  }
  function askRole(user) {
    supaUser = { user, profile: null }; mode = 'oauth';
    openAccess();
    const first = (user.user_metadata?.full_name || user.user_metadata?.name || '').split(' ')[0];
    $('[data-role-sub]', access).textContent = `Welcome${first ? ', ' + first : ''}! One last step: how will you use BYLDLYNKS?`;
  }
  if (db) {
    const cfg = window.BYLDLYNKS_SUPABASE;
    fetch(cfg.url + '/auth/v1/settings', { headers: { apikey: cfg.publishableKey } })
      .then(r => (r.ok ? r.json() : null))
      .then(settings => {
        const on = settings?.external || {};
        $$('[data-oauth]').forEach(b => { b.hidden = !on[b.dataset.oauth]; });
        $$('[data-social]').forEach(box => { box.hidden = !$$('[data-oauth]', box).some(b => !b.hidden); });
      })
      .catch(() => {});
    $$('[data-oauth]').forEach(btn => btn.addEventListener('click', async () => {
      const form = btn.closest('form'), name = btn.dataset.oauth === 'apple' ? 'Apple' : 'Google';
      btn.disabled = true; say(form, `Opening ${name}…`, true);
      sessionStorage.setItem(OAUTH_FLAG, '1');
      const { error } = await db.auth.signInWithOAuth({ provider: btn.dataset.oauth, options: { redirectTo: location.href.split('#')[0] } });
      if (error) { sessionStorage.removeItem(OAUTH_FLAG); btn.disabled = false; say(form, friendly(error)); }
    }));
  }

  // Already signed in (or just clicked the email confirmation link)? Turn "Log in" into "My dashboard".
  if (db) {
    db.auth.getSession().then(async ({ data: { session } }) => {
      const backFromOAuth = sessionStorage.getItem(OAUTH_FLAG); sessionStorage.removeItem(OAUTH_FLAG);
      if (!session) return;
      if (window.BYLDLYNKS_RECOVERY) return;                   // reset link: the password pop-up takes over
      if (await needsRole(session.user)) { askRole(session.user); return; }   // new Google/Apple account: choose a role first
      const profile = await getProfile(session.user);
      const role = profile?.role;
      const target = DASH[role];
      if ((window.BYLDLYNKS_FROM_EMAIL || backFromOAuth) && target) {   // just confirmed the email / signed in with Google or Apple: go straight to their dashboard
        startSession(session.user, profile, role);
        location.replace(target);
        return;
      }
      $$('[data-modal-open="login"]').forEach(btn => {
        btn.textContent = 'My dashboard';
        btn.removeAttribute('data-modal-open');
        btn.addEventListener('click', () => {
          if (target) { startSession(session.user, profile, role); location.href = target; }
          else { supaUser = { user: session.user, profile }; mode = 'admin'; openAccess(); $('[data-role-sub]', access).textContent = 'You’re an admin. Choose which dashboard to open.'; }
        });
      });
    });
  }

  $$('[data-year]').forEach(el => { el.textContent = new Date().getFullYear(); });      // footer © year
  $('[data-back-to-top]')?.addEventListener('click', e => {
    e.preventDefault();
    scrollTo({ top: 0, behavior: scrollBehavior });
  });

  // Logo: the HTML points at images/byldlynks-mark.png. If that file is missing try the .png twin, then show the dashed placeholder box.
  $$('img.logo-img').forEach(img => {
    const svg = img.getAttribute('src'), png = svg.replace(/\.svg$/i, '.png');
    let triedPng = false;
    img.addEventListener('error', () => {
      if (!triedPng && png !== svg) { triedPng = true; img.src = png; return; }
      const slot = document.createElement('span');
      slot.className = 'logo-slot'; slot.setAttribute('aria-hidden', 'true');
      img.replaceWith(slot);
    });
    img.src = svg;                                               // restart the load now the listener exists, so an early failure is not missed
  });

  /* ---------- 8. POST A JOB — saves to the jobs table for signed-in clients; lists the latest open jobs ---------- */
  const jobForm = $('#job-form');
  if (jobForm) {
    const status = $('.form-status', jobForm);
    const signinNote = $('[data-job-signin]', jobForm);
    const list = $('[data-jobs-list]');
    const ICON = { Builders: 'crane', Electricians: 'bolt', Plumbers: 'tap', Painters: 'roller', Architects: 'ruler', Carpenters: 'saw', Roofing: 'roof' };
    const TILE = ['sand', 'blue', 'green', 'grey'];
    const ago = iso => {
      const mins = Math.max(1, Math.round((Date.now() - new Date(iso)) / 60000));
      return mins < 60 ? `posted ${mins}m ago` : mins < 1440 ? `posted ${Math.round(mins / 60)}h ago` : `posted ${Math.round(mins / 1440)}d ago`;
    };
    function jobRow(job, i) {                                      // built with textContent: job text comes from other people
      const li = document.createElement('li'); li.className = 'row';
      const icon = ICON[job.categories?.name] || 'briefcase';
      li.innerHTML = `<span class="thumb tile--${TILE[i % TILE.length]}" aria-hidden="true"><svg class="i" width="24" height="24"><use href="#i-${icon}"/></svg></span><div class="row-main"><h4></h4><p></p></div><span class="badge badge--open">Open</span>`;
      $('h4', li).textContent = job.title;
      if (viewerRole === 'professional' && job.client_id && job.client_id !== viewerId) {   // pros can message the client
        const a = document.createElement('a');
        a.className = 'btn btn-ghost btn-sm row-action';
        a.href = `dashboard-professional.html?to=${encodeURIComponent(job.client_id)}#messages`;
        a.textContent = 'Message client';
        li.lastElementChild.replaceWith(a);
      }
      $('p', li).textContent = [[job.city, job.province].filter(Boolean).join(', '), ago(job.created_at)].filter(Boolean).join(' · ');
      return li;
    }
    async function loadJobs() {
      if (!db) return;
      const { data, error } = await db.from('jobs').select('title, city, province, created_at, client_id, categories(name)')
        .eq('status', 'open').order('created_at', { ascending: false }).limit(8);
      if (error || !data?.length) return;                        // keep the sample jobs
      list.replaceChildren(...data.map(jobRow));
      $('[data-jobs-note]')?.remove();
    }
    async function currentUser() {
      if (!db) return null;
      const { data: { session } } = await db.auth.getSession();
      return session?.user || null;
    }
    let viewerRole = null, viewerId = null;
    currentUser().then(async user => {
      if (!user && db) signinNote.hidden = false;
      if (user) { viewerId = user.id; viewerRole = (await getProfile(user)).role; }
      loadJobs();
    });

    jobForm.addEventListener('submit', async e => {
      e.preventDefault();
      status.style.color = ERROR_RED;
      const f = new FormData(jobForm);
      const need = ['title', 'trade', 'description', 'city', 'province'].filter(k => !String(f.get(k) || '').trim());
      if (need.length) { status.textContent = 'Please fill in the job title, trade, description, town and province.'; jobForm.elements[need[0]].focus(); return; }
      const min = f.get('budget_min') ? Number(f.get('budget_min')) : null, max = f.get('budget_max') ? Number(f.get('budget_max')) : null;
      if (min != null && max != null && max < min) { status.textContent = 'The top of your budget must be more than the bottom.'; return; }
      if (!db) { status.style.color = ''; status.textContent = 'This is the prototype: connect Supabase in supabase/config.js to save jobs.'; return; }
      const user = await currentUser();
      if (!user) { signinNote.hidden = false; status.textContent = 'Please log in or join as a client to post your job.'; openModal('login'); return; }
      const profile = await getProfile(user);
      if (profile.role !== 'client' && profile.role !== 'admin') { status.textContent = 'Only client accounts can post jobs. Professionals can find work in their dashboard.'; return; }
      busy(jobForm, true); status.style.color = ''; status.textContent = 'Posting your job…';
      let categoryId = null;                                       // look up the trade's id (skipped if the categories table can't be read yet)
      try { const { data } = await db.from('categories').select('id').eq('name', f.get('trade')).single(); categoryId = data?.id ?? null; } catch { /* leave empty */ }
      const { error } = await db.from('jobs').insert({
        client_id: user.id, category_id: categoryId, title: String(f.get('title')).trim(), description: String(f.get('description')).trim(),
        city: String(f.get('city')).trim(), province: f.get('province'), budget_min: min, budget_max: max, start_by: f.get('start') || null, status: 'open'
      });
      busy(jobForm, false);
      if (error) { status.style.color = ERROR_RED; status.textContent = 'Sorry, your job could not be posted. Please try again in a moment.'; return; }
      status.textContent = 'Your job is live! Professionals near you can now send quotes. Track it in your dashboard.';
      jobForm.reset();
      loadJobs();
    });
  }
})();
