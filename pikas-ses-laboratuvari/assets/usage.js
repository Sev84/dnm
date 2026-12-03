(() => {
  'use strict';

  const root = document.querySelector('[data-usage-inventory]');
  if (!root) return;

  const visitCount = root.querySelector('[data-usage-visits]');
  const experimentCount = root.querySelector('[data-usage-experiments]');
  const share = root.querySelector('[data-usage-share]');
  const status = root.querySelector('[data-usage-status]');
  const phase = document.getElementById('phase');
  if (!visitCount || !experimentCount || !status || !phase) return;

  let endpoint;
  try {
    endpoint = new URL(root.dataset.usageEndpoint || '/api/usage', document.baseURI);
    if (!['https:', 'http:'].includes(endpoint.protocol) || endpoint.username || endpoint.password) throw new Error();
  } catch {
    status.textContent = 'Kullanım sayacı şu anda kullanılamıyor.';
    return;
  }

  const readOnly = root.dataset.usageReadOnly === 'true' || new URLSearchParams(location.search).get('usage') === 'off';
  const key = 'pikas.usage.v1.' + endpoint.origin + endpoint.pathname;
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const formatter = new Intl.NumberFormat('tr-TR');
  const percent = new Intl.NumberFormat('tr-TR', {style: 'percent', maximumFractionDigits: 1});
  let session = null, changedWhileOpening = false, opening = null, epoch = 0;
  let releaseTab = null, sending = false, refreshAfter = false, resultAvailable = false;
  let retries = 0, retryTimer = 0;
  let previousPhase = phase.value;
  const presetStarts = new WeakMap();

  // Browser session storage is copied by some "duplicate tab" and opener paths.
  // A non-blocking, origin-scoped lock gives simultaneous documents distinct IDs.
  async function ownId(id) {
    if (!navigator.locks) return true;
    return new Promise(resolve => {
      navigator.locks.request(key + '.' + id, {ifAvailable: true}, lock => {
        if (!lock) { resolve(false); return; }
        return new Promise(release => { releaseTab = release; resolve(true); });
      }).catch(() => resolve(true));
    });
  }

  function save() {
    if (!session) return;
    try { sessionStorage.setItem(key, JSON.stringify(session)); } catch { /* Keep existing in-memory state until the tab closes. */ }
  }

  async function openSession(token) {
    if (readOnly) return;
    let candidate;
    try {
      const raw = sessionStorage.getItem(key);
      if (raw) candidate = JSON.parse(raw);
      const nav = performance.getEntriesByType('navigation')[0];
      if (candidate && window.opener && nav && nav.type === 'navigate') candidate = null;
      if (!candidate || !uuid.test(candidate.id) || !(await ownId(candidate.id))) {
        candidate = {id: crypto.randomUUID(), visited: false, engaged: false, wanted: false};
        await ownId(candidate.id);
      }
      if (token !== epoch) { if (releaseTab) releaseTab(); releaseTab = null; return; }
      session = {id: candidate.id, visited: candidate.visited === true, engaged: candidate.engaged === true,
        wanted: candidate.wanted === true || changedWhileOpening};
      sessionStorage.setItem(key, JSON.stringify(session));
    } catch {
      // With no durable per-tab key, reloading would create extra visits. Read only.
      session = null;
      if (releaseTab) releaseTab();
      releaseTab = null;
    }
  }

  async function request(method, event) {
    const abort = new AbortController();
    const timeout = setTimeout(() => abort.abort(), 5000);
    try {
      const init = {method, credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', signal: abort.signal};
      if (method === 'POST') {
        init.headers = {'Content-Type': 'application/json'};
        init.body = JSON.stringify({sessionId: session.id, event});
      }
      const response = await fetch(endpoint, init);
      if (!response.ok) throw new Error('counter unavailable');
      if (method === 'GET') return await response.json();
    } finally {
      clearTimeout(timeout);
    }
  }

  function retryLater() {
    if (retryTimer || retries >= 4 || navigator.onLine === false) return;
    const delay = [1500, 4500, 12000, 30000][retries++];
    retryTimer = setTimeout(() => { retryTimer = 0; void refresh(); }, delay);
  }

  async function refresh() {
    if (sending) { refreshAfter = true; return; }
    sending = true;
    let writeFailed = false;
    try {
      if (session) {
        try {
          if (!session.visited) { await request('POST', 'visit'); session.visited = true; save(); }
          if (session.wanted && !session.engaged) { await request('POST', 'experiment'); session.engaged = true; save(); }
        } catch { writeFailed = true; }
      }
      const result = await request('GET');
      const {visits, experiments} = result;
      if (!Number.isSafeInteger(visits) || visits < 0 || !Number.isSafeInteger(experiments) || experiments < 0 || experiments > visits) throw new Error('invalid totals');
      visitCount.textContent = formatter.format(visits);
      experimentCount.textContent = formatter.format(experiments);
      if (share) share.textContent = visits === 0 ? '—' : percent.format(experiments / visits);
      resultAvailable = true;
      status.textContent = writeFailed ? 'Oturum kaydı bekliyor. Görünen sayılar sunucudaki son toplamlardır.' :
        session || readOnly ? '' : 'Sunucu toplamları gösteriliyor. Bu sekmede oturum kaydı kullanılamıyor.';
      if (writeFailed) retryLater();
      else { retries = 0; clearTimeout(retryTimer); retryTimer = 0; }
    } catch {
      retryLater();
      status.textContent = resultAvailable ? 'Güncelleme yapılamadı. Son alınan toplamlar gösteriliyor.' :
        'Kullanım sayıları şu anda alınamıyor.';
    } finally {
      sending = false;
      if (refreshAfter) { refreshAfter = false; void refresh(); }
    }
  }

  function begin() {
    if (!opening) {
      const token = epoch;
      opening = openSession(token).then(() => { if (token === epoch) return refresh(); });
    }
    return opening;
  }

  function markExperiment() {
    if (readOnly || changedWhileOpening || session?.wanted) return;
    changedWhileOpening = true;
    if (!session) return;
    session.wanted = true; save(); void refresh();
  }

  // The optional live-audio component emits this only after a learner initiated
  // recording and the first qualifying real tone was plotted. It contains no data.
  document.addEventListener('pikas:mic-analysis', markExperiment);

  // Ranges emit trusted input when operated using pointer, keyboard or touch.
  // A scripted demonstration sets the same control and dispatches untrusted input.
  phase.addEventListener('input', event => {
    const next = phase.value;
    if (event.isTrusted && next !== previousPhase) markExperiment();
    previousPhase = next;
  });
  document.addEventListener('click', event => {
    if (event.target.closest?.('button[data-deg]')) presetStarts.set(event, phase.value);
  }, true);
  document.addEventListener('click', event => {
    // The lab's preset handler has already applied its value at this point.
    if (!presetStarts.has(event)) return;
    const before = presetStarts.get(event);
    if (event.isTrusted && phase.value !== before) markExperiment();
    previousPhase = phase.value;
  });

  function resume() {
    retries = 0;
    clearTimeout(retryTimer);
    retryTimer = 0;
    if (opening) void refresh(); else void begin();
  }

  window.addEventListener('online', resume);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') resume();
  });
  window.addEventListener('pagehide', () => {
    epoch++; opening = null;
    clearTimeout(retryTimer); retryTimer = 0;
    if (releaseTab) releaseTab();
    releaseTab = null;
  });
  window.addEventListener('pageshow', event => { if (event.persisted) void begin(); });
  if (document.prerendering) document.addEventListener('prerenderingchange', begin, {once: true});
  else void begin();
})();
