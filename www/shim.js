/* Γλαύκα APK: replaces the Claude runtime with Gemini (AI), Android TTS and Android speech recognition.
   Data stays in this phone (localStorage). */
(function () {
  const K = 'glafka.gemini.';
  const get = k => { try { return localStorage.getItem(K + k) || '' } catch (e) { return '' } };
  const put = (k, v) => { try { localStorage.setItem(K + k, v) } catch (e) {} };
  const API = 'https://generativelanguage.googleapis.com/v1beta/';
  const cap = window.Capacitor;
  const plug = n => (cap && cap.isNativePlatform && cap.isNativePlatform() && cap.registerPlugin) ? cap.registerPlugin(n) : null;
  const err = (code, message) => Object.assign(new Error(message || code), { code });

  /* ---------- settings overlay (own layer, separate from the app's dialogs) ---------- */
  const css = document.createElement('style');
  css.textContent = `.gk-ov{position:fixed;inset:0;background:#0a0d1ccc;display:grid;place-items:center;z-index:50;padding:16px}
  .gk-d{background:var(--bg);color:var(--ink);border-radius:22px;padding:24px;width:min(560px,100%);max-height:90vh;overflow:auto;display:flex;flex-direction:column;gap:12px}
  .gk-d h3{font:800 22px Commissioner,sans-serif;margin:0}.gk-d ol{margin:0;padding-inline-start:1.2em}.gk-d a{color:var(--pri)}
  .gk-btn{margin-inline-start:auto}`;
  document.head.appendChild(css);
  let models = [];
  function listModels(key) {
    return fetch(API + 'models?pageSize=200&key=' + encodeURIComponent(key)).then(async r => {
      if (!r.ok) { const j = await r.json().catch(() => ({})); throw err('bad_key', (j.error && j.error.message) || ('HTTP ' + r.status)) }
      const j = await r.json();
      return (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent'))
        .map(m => m.name.replace('models/', '')).filter(n => /gemini|gemma/i.test(n) && !/tts|image|embed|audio|live|robotics/i.test(n));
    });
  }
  function pickDefault(list) {
    const pref = [/flash-lite(?!.*preview)/, /flash(?!.*preview)/, /flash-lite/, /flash/, /hydrogen/, /gemini/];
    for (const re of pref) { const m = list.filter(n => re.test(n)).sort().reverse()[0]; if (m) return m }
    return list[0] || '';
  }
  function settings(msg) {
    return new Promise(res => {
      const ov = document.createElement('div'); ov.className = 'gk-ov';
      ov.innerHTML = `<div class="gk-d"><h3>Ρυθμίσεις AI</h3>
      <p class="gk-msg" style="margin:0;color:var(--acc)"></p>
      <p style="margin:0">Η Γλαύκα χρησιμοποιεί το Gemini της Google με δωρεάν κλειδί.</p>
      <ol><li>Άνοιξε το <b>aistudio.google.com/apikey</b> και συνδέσου με τον λογαριασμό Google σου.</li><li>Πάτα «Create API key» και αντέγραψέ το.</li><li>Επικόλλησέ το εδώ.</li></ol>
      <input class="gk-key" placeholder="Κλειδί Gemini (AIza…)" autocomplete="off" spellcheck="false">
      <label>Μοντέλο <select class="gk-model"><option value="">Αυτόματη επιλογή</option></select></label>
      <p class="gk-st" style="margin:0;color:var(--mut);font-size:14px">Το κλειδί μένει μόνο σε αυτό το κινητό.</p>
      <div class="row"><button class="p gk-ok">Αποθήκευση</button><button class="gk-chk">Έλεγχος κλειδιού</button><button class="gk-x">Κλείσιμο</button></div></div>`;
      document.body.appendChild(ov);
      const $ = s => ov.querySelector(s), sel = $('.gk-model'), st = $('.gk-st');
      $('.gk-msg').textContent = msg || ''; if (!msg) $('.gk-msg').remove();
      $('.gk-key').value = get('key');
      const fill = list => { sel.innerHTML = '<option value="">Αυτόματη επιλογή</option>' + list.map(n => `<option>${n.replace(/[<>&"]/g, '')}</option>`).join(''); sel.value = list.includes(get('model')) ? get('model') : '' };
      const check = async () => {
        const k = $('.gk-key').value.trim(); if (!k) { st.textContent = 'Βάλε πρώτα το κλειδί.'; return false }
        st.textContent = 'Έλεγχος…';
        try { models = await listModels(k); fill(models); st.textContent = models.length ? `Το κλειδί δουλεύει. Διαθέσιμα μοντέλα: ${models.length}.` : 'Το κλειδί δουλεύει αλλά δεν βρέθηκαν μοντέλα.'; return true }
        catch (e) { st.textContent = 'Το κλειδί δεν δουλεύει: ' + e.message; return false }
      };
      if (get('key')) check();
      const close = v => { ov.remove(); res(v) };
      $('.gk-chk').onclick = check;
      $('.gk-x').onclick = () => close(false);
      $('.gk-ok').onclick = async () => { const k = $('.gk-key').value.trim(); if (k !== get('key')) { if (!await check()) return } put('key', k); put('model', sel.value); close(true) };
    });
  }
  document.addEventListener('DOMContentLoaded', () => {
    const top = document.querySelector('.top'); if (!top) return;
    const b = document.createElement('button'); b.className = 'gk-btn'; b.setAttribute('aria-label', 'Ρυθμίσεις AI');
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg><span>AI</span>';
    b.onclick = () => settings(); top.appendChild(b);
    const setTh = () => document.documentElement.style.setProperty('--th', top.offsetHeight + 'px');
    setTh(); try { new ResizeObserver(setTh).observe(top) } catch (e) { addEventListener('resize', setTh) }
  });

  /* ---------- sample (Gemini) ---------- */
  async function model(key) {
    if (get('model')) return get('model');
    if (!models.length) { try { models = await listModels(key) } catch (e) { } }
    return pickDefault(models) || 'gemini-flash-latest';
  }
  function b64(blob) { return new Promise((r, j) => { const f = new FileReader(); f.onload = () => r(String(f.result).split(',')[1]); f.onerror = j; f.readAsDataURL(blob) }) }
  async function call(input, opts = {}, json) {
    const key = get('key');
    if (!key) { settings('Για να δουλέψει το AI χρειάζεται ένα δωρεάν κλειδί Gemini.'); throw err('no_key') }
    const msgs = typeof input === 'string' ? [{ role: 'user', content: input }] : input;
    const contents = msgs.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
    if (opts.images && opts.images.length) {
      const last = contents[contents.length - 1];
      for (const im of opts.images) last.parts.push({ inline_data: { mime_type: im.type || 'image/jpeg', data: await b64(im) } });
    }
    const body = { contents, generationConfig: json ? { responseMimeType: 'application/json' } : {} };
    const m = await model(key);
    const stream = typeof opts.onText === 'function';
    const url = API + 'models/' + encodeURIComponent(m) + (stream ? ':streamGenerateContent?alt=sse&key=' : ':generateContent?key=') + encodeURIComponent(key);
    let r;
    try { r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: opts.signal }) }
    catch (e) { throw err('network', 'Δεν υπάρχει σύνδεση στο internet.') }
    if (!r.ok) {
      const j = await r.json().catch(() => ({})); const msg = (j.error && j.error.message) || ('HTTP ' + r.status);
      if (r.status === 429) throw err('rate_limited', msg);
      if (r.status === 404) { put('model', ''); models = [] }
      if (r.status === 400 && /api key/i.test(msg)) { settings('Το κλειδί Gemini δεν είναι έγκυρο.') }
      throw err('api', msg);
    }
    const pick = j => ((j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || []).filter(p => !p.thought).map(p => p.text || '').join('');
    if (!stream) { const j = await r.json(); const t = pick(j); if (!t) throw err('api', 'Κενή απάντηση από το AI (ίσως φιλτραρίστηκε).'); return { text: t, truncated: false } }
    const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '', text = '';
    for (;;) {
      const { done, value } = await rd.read(); if (done) break;
      buf += dec.decode(value, { stream: true }); let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line.startsWith('data:')) continue;
        try { const d = pick(JSON.parse(line.slice(5))); if (d) { text += d; opts.onText({ text, delta: d }) } } catch (e) { }
      }
    }
    if (!text) throw err('api', 'Κενή απάντηση από το AI.');
    return { text, truncated: false };
  }
  const loose = t => { t = String(t || '').replace(/```(json)?/g, ''); const a = Math.min(...['{', '['].map(c => { const i = t.indexOf(c); return i < 0 ? 1e9 : i })); const b = Math.max(t.lastIndexOf('}'), t.lastIndexOf(']')); return JSON.parse(t.slice(a, b + 1)) };
  const sample = (input, opts) => call(input, opts, false);
  sample.json = async (input, opts) => loose((await call(input, opts || {}, true)).text);
  sample.limits = async () => ({ images: true });

  /* ---------- tts (Android) ---------- */
  const TTS = plug('TextToSpeech');
  let tts = null;
  if (TTS) {
    let rate = 1, stopped = false, stateCbs = [];
    const state = (s, reason) => stateCbs.forEach(f => { try { f({ state: s, reason }) } catch (e) { } });
    tts = {
      async speak(text, o = {}) {
        if (o.rate) rate = o.rate;
        const lines = Array.isArray(text) ? text : [{ text, language: o.language }];
        stopped = false; state('speaking');
        try {
          for (const l of lines) {
            if (stopped) throw err('viewer_stopped');
            const lang = l.language || o.language;
            await TTS.speak({ text: String(l.text || '').slice(0, 3900), lang: lang === 'el' ? 'el-GR' : (lang || undefined), rate: l.rate || rate, queueStrategy: 0 });
          }
          if (stopped) throw err('viewer_stopped');
          state('idle', 'completed');
        } catch (e) { state('idle', 'viewer_stopped'); throw e.code ? e : err('tts', e.message) }
      },
      add(lines) { return this.speak(lines) },
      stop() { stopped = true; TTS.stop().catch(() => { }) },
      setRate(r) { rate = r },
      pause() { this.stop() }, resume() { },
      onState(f) { stateCbs.push(f); return () => { stateCbs = stateCbs.filter(x => x !== f) } },
      onLine() { return () => { } }, onPosition() { return () => { } }
    };
  }

  /* ---------- dictation (Android speech recognition, auto-restarts for long lectures) ---------- */
  const SR = plug('SpeechRecognition');
  let dict = null;
  if (SR) {
    let want = false, last = '', partialCbs = [], finalCbs = [], stateCbs = [], bound = false;
    const emit = (arr, v) => arr.forEach(f => { try { f(v) } catch (e) { } });
    const sub = (arr, f) => { arr.push(f); return () => { const i = arr.indexOf(f); if (i >= 0) arr.splice(i, 1) } };
    const begin = () => SR.start({ language: 'el-GR', partialResults: true, popup: false, maxResults: 1 }).catch(() => { if (want) setTimeout(begin, 600) });
    async function bind() {
      if (bound) return; bound = true;
      await SR.addListener('partialResults', d => { last = (d.matches && d.matches[0]) || last; emit(partialCbs, { text: last }) });
      await SR.addListener('listeningState', d => {
        if (d.status === 'started') { emit(stateCbs, { state: 'listening' }); return }
        if (last) { emit(finalCbs, { text: last }); last = ''; emit(partialCbs, { text: '' }) }
        if (want) setTimeout(begin, 250); else emit(stateCbs, { state: 'idle', reason: 'stopped' });
      });
    }
    dict = {
      start() {
        return (async () => {
          let p = await SR.checkPermissions();
          if (p.speechRecognition !== 'granted') p = await SR.requestPermissions();
          if (p.speechRecognition !== 'granted') throw err('not_granted');
          const a = await SR.available(); if (!a.available) throw err('unavailable', 'Η αναγνώριση φωνής δεν υπάρχει σε αυτό το κινητό.');
          await bind(); want = true; emit(stateCbs, { state: 'listening' }); begin();
        })();
      },
      async stop() { want = false; try { await SR.stop() } catch (e) { } if (last) { emit(finalCbs, { text: last }); last = '' } emit(stateCbs, { state: 'idle', reason: 'stopped' }) },
      onPartial: f => sub(partialCbs, f), onFinal: f => sub(finalCbs, f), onState: f => sub(stateCbs, f)
    };
  }

  /* ---------- runtime object the app expects ---------- */
  const caps = { sample, tts, dictation: dict, db: null, user: null };
  window.claude = { use: n => Promise.resolve(caps[n] || null) };
  window.glafkaSettings = settings;
})();
