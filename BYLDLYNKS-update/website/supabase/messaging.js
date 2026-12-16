/* ==========================================================================
   BYLDLYNKS — real messaging in the dashboards (Messages section)
   Load on each dashboard AFTER dashboard.js. With Supabase on and a signed-in
   user it replaces the sample chat with real conversations from the
   conversations / conversation_members / messages tables.
   - "New message": search people by name and start a chat
   - dashboard-x.html?to=<user id>#messages opens a chat with that person
   - new messages arrive live (Supabase Realtime) with a 10-second check as backup
   Security: the database's Row Level Security only lets members of a
   conversation read or write it. Message text is always shown as plain text.
   ========================================================================== */
(() => {
  'use strict';
  const db = window.byldlynksDb;
  const oldChat = document.querySelector('#view-messages .chat');
  if (!db || !oldChat) return;                                   // prototype mode: keep the sample chat

  const $ = (sel, root = document) => root.querySelector(sel);
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const initials = name => (name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || '?';
  const ROLE = { client: 'Client', professional: 'Professional', store: 'Hardware store', admin: 'BYLDLYNKS team' };
  const when = iso => {
    const d = new Date(iso), now = new Date();
    return d.toDateString() === now.toDateString()
      ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : d.toLocaleDateString([], { day: 'numeric', month: 'short' });
  };

  (async () => {
    const { data: { session } } = await db.auth.getSession();
    if (!session) return;                                        // ?preview without a real sign-in: keep the sample
    const me = session.user;

    // ---- Build the live chat (a fresh element, so the sample chat's handlers are gone)
    const chat = el('div', 'chat chat--live');
    chat.innerHTML = `
      <div class="chat-list">
        <div class="chat-list-head"><button class="btn btn-primary btn-sm" type="button" data-new-chat>New message</button></div>
        <div class="chat-new" hidden>
          <label class="field-label" for="chat-search">Find a person</label>
          <div class="field"><input id="chat-search" type="search" placeholder="Type a name" autocomplete="off"></div>
          <ul class="chat-results"></ul>
        </div>
        <div data-conv-list></div>
        <p class="chat-empty" data-conv-empty>No conversations yet. Start one with “New message”.</p>
      </div>
      <div class="chat-thread">
        <div class="chat-thread-head"><b data-thread-name>Choose a conversation</b><small data-thread-role></small></div>
        <div class="chat-log" aria-live="polite"></div>
        <form class="chat-compose" hidden>
          <div class="field"><input name="message" placeholder="Type a message…" autocomplete="off" aria-label="Message" maxlength="5000"></div>
          <button class="btn btn-primary btn-sm" type="submit">Send</button>
        </form>
        <p class="chat-error" role="status"></p>
      </div>`;
    oldChat.replaceWith(chat);

    const listBox = $('[data-conv-list]', chat), empty = $('[data-conv-empty]', chat);
    const log = $('.chat-log', chat), form = $('.chat-compose', chat), input = $('input', form);
    const errLine = $('.chat-error', chat);
    const newBox = $('.chat-new', chat), search = $('#chat-search', chat), results = $('.chat-results', chat);
    const badge = document.querySelector('.dash-link[data-view="messages"] .dash-count');
    let convs = [];                    // [{ id, other: {id, full_name, role}, last, unread, lastReadAt }]
    let openId = null;

    function showError(e) {
      const m = (e?.message || '').toLowerCase();
      errLine.textContent = m.includes('permission') || m.includes('schema cache')
        ? 'Messaging isn’t switched on yet: the site admin needs to run the database setup files (002 and 003).'
        : 'Something went wrong. Please try again.';
    }

    // ---- Load every conversation I'm in, who it's with, the last message and unread count
    async function loadConversations() {
      const { data: mine, error } = await db.from('conversation_members').select('conversation_id, last_read_at').eq('profile_id', me.id);
      if (error) { showError(error); return; }
      const ids = (mine || []).map(m => m.conversation_id);
      if (!ids.length) { convs = []; renderList(); return; }
      const [{ data: others }, { data: msgs }] = await Promise.all([
        db.from('conversation_members').select('conversation_id, profile_id, profiles(full_name, role)').in('conversation_id', ids).neq('profile_id', me.id),
        db.from('messages').select('conversation_id, sender_id, body, created_at').in('conversation_id', ids).order('created_at', { ascending: false }).limit(300)
      ]);
      convs = ids.map(id => {
        const o = (others || []).find(x => x.conversation_id === id);
        const lastReadAt = mine.find(m => m.conversation_id === id)?.last_read_at;
        const inConv = (msgs || []).filter(m => m.conversation_id === id);
        return {
          id,
          other: { id: o?.profile_id, full_name: o?.profiles?.full_name || 'BYLDLYNKS member', role: o?.profiles?.role },
          last: inConv[0] || null,
          unread: inConv.filter(m => m.sender_id !== me.id && (!lastReadAt || m.created_at > lastReadAt)).length
        };
      }).sort((a, b) => (b.last?.created_at || '').localeCompare(a.last?.created_at || ''));
      renderList();
    }

    function renderList() {
      listBox.replaceChildren(...convs.map(c => {
        const b = el('button', 'chat-item' + (c.id === openId ? ' is-active' : ''));
        b.type = 'button';
        const av = el('span', 'avatar', initials(c.other.full_name));
        const txt = el('div');
        txt.append(el('b', '', c.other.full_name), el('small', '', c.last ? (c.last.sender_id === me.id ? 'You: ' : '') + c.last.body : 'No messages yet'));
        b.append(av, txt);
        if (c.unread && c.id !== openId) b.append(el('span', 'dash-count', String(c.unread)));
        b.addEventListener('click', () => openConversation(c.id));
        return b;
      }));
      empty.hidden = convs.length > 0;
      const total = convs.reduce((n, c) => n + (c.id === openId ? 0 : c.unread), 0);
      if (badge) { badge.textContent = String(total); badge.hidden = total === 0; }
    }

    async function openConversation(id) {
      openId = id;
      const c = convs.find(x => x.id === id);
      $('[data-thread-name]', chat).textContent = c?.other.full_name || 'Conversation';
      $('[data-thread-role]', chat).textContent = ROLE[c?.other.role] || '';
      form.hidden = false; errLine.textContent = '';
      await loadMessages();
      log.scrollTop = log.scrollHeight;
      if (c) c.unread = 0;
      renderList();
      await db.from('conversation_members').update({ last_read_at: new Date().toISOString() }).eq('conversation_id', id).eq('profile_id', me.id);
      input.focus();
    }

    async function loadMessages() {
      if (!openId) return;
      const { data, error } = await db.from('messages').select('id, sender_id, body, created_at').eq('conversation_id', openId).order('created_at', { ascending: true }).limit(500);
      if (error) { showError(error); return; }
      const atBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 40;
      log.replaceChildren(...(data || []).map(bubble));
      if (!data?.length) log.append(el('p', 'chat-empty', 'Say hello to start the conversation.'));
      if (atBottom) log.scrollTop = log.scrollHeight;            // don't jump if they scrolled up to read
    }

    function bubble(m) {
      const b = el('div', 'bubble' + (m.sender_id === me.id ? ' me' : ''));
      b.append(m.body);                                           // plain text only
      b.append(el('time', '', when(m.created_at)));
      return b;
    }

    form.addEventListener('submit', async e => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text || !openId) return;
      input.value = '';
      log.querySelector('.chat-empty')?.remove();
      log.append(bubble({ sender_id: me.id, body: text, created_at: new Date().toISOString() }));   // show it straight away
      log.scrollTop = log.scrollHeight;
      const { error } = await db.from('messages').insert({ conversation_id: openId, sender_id: me.id, body: text });
      if (error) { showError(error); input.value = text; return; }
      await db.from('conversation_members').update({ last_read_at: new Date().toISOString() }).eq('conversation_id', openId).eq('profile_id', me.id);
      loadConversations();
    });

    // ---- Start a conversation with someone (reuses an existing one with the same person)
    async function startWith(otherId) {
      if (!otherId || otherId === me.id) return;
      await loadConversations();
      const existing = convs.find(c => c.other.id === otherId);
      if (existing) return openConversation(existing.id);
      const id = crypto.randomUUID();                             // made here: the database only lets members read a conversation back
      let r = await db.from('conversations').insert({ id });
      if (!r.error) r = await db.from('conversation_members').insert({ conversation_id: id, profile_id: me.id, last_read_at: new Date().toISOString() });
      if (!r.error) r = await db.from('conversation_members').insert({ conversation_id: id, profile_id: otherId });
      if (r.error) { showError(r.error); return; }
      await loadConversations();
      openConversation(id);
    }

    $('[data-new-chat]', chat).addEventListener('click', () => { newBox.hidden = !newBox.hidden; if (!newBox.hidden) search.focus(); });
    let searchTimer;
    search.addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(async () => {
        const q = search.value.trim();
        results.replaceChildren();
        if (q.length < 2) return;
        const { data, error } = await db.from('profiles').select('id, full_name, role').ilike('full_name', `%${q.replace(/[%_]/g, '')}%`).neq('id', me.id).limit(8);
        if (error) { showError(error); return; }
        if (!data?.length) { results.append(el('li', 'chat-empty', 'No one found with that name.')); return; }
        results.append(...data.map(p => {
          const li = el('li'); const b = el('button', 'chat-result'); b.type = 'button';
          b.append(el('span', 'avatar', initials(p.full_name)), el('b', '', p.full_name || 'BYLDLYNKS member'), el('small', '', ROLE[p.role] || ''));
          b.addEventListener('click', () => { newBox.hidden = true; search.value = ''; results.replaceChildren(); startWith(p.id); });
          li.append(b); return li;
        }));
      }, 250);
    });

    // ---- Live updates: Realtime if it is switched on for the messages table, plus a gentle 10-second check
    try {
      db.channel('byldlynks-messages')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, payload => {
          if (payload.new?.conversation_id === openId && payload.new.sender_id !== me.id) loadMessages();
          loadConversations();
        })
        .subscribe();
    } catch { /* Realtime not available: the timer below still works */ }
    setInterval(() => { if (!document.hidden) { loadConversations(); if (openId) loadMessages(); } }, 10000);

    await loadConversations();
    const to = new URLSearchParams(location.search).get('to');      // opened from "Message client" on a job
    if (to && /^[0-9a-f-]{36}$/i.test(to)) startWith(to);
  })();
})();
