/* আরবি শিক্ষা v2 — অ্যাপের সব স্ক্রিন */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const KEY = 'arabi_shikkha_v1';
  const A = window.Android || null;

  // ---------- দিন গণনা (স্থানীয় সময়) ----------
  const dayOf = (d) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 864e5);
  const today = () => dayOf(new Date());

  // ---------- অবস্থা (ফোনেই সেভ থাকে) ----------
  const S = Object.assign({
    stars: {}, seen: {}, xp: 0, streak: { last: 0, n: 0, best: 0 }, mistakes: {},
    rate: 0.8, showTr: true, goal: 30, srs: {}, hist: {}, badges: {}, ans: 0, ok: 0,
    theme: 'auto', remind: { on: false, h: 20, m: 0 }, traced: {}
  }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })());
  // v1 থেকে আসা ডেটা ঠিক করি
  if (typeof S.streak.last === 'string') {
    const p = S.streak.last.split('-').map(Number);
    S.streak.last = p.length === 3 ? dayOf(new Date(p[0], p[1] - 1, p[2])) : 0;
  }
  if (S.today && S.today.d) { const p = S.today.d.split('-').map(Number); if (p.length === 3) S.hist[dayOf(new Date(p[0], p[1] - 1, p[2]))] = S.today.xp; }
  delete S.today;
  S.streak.best = Math.max(S.streak.best || 0, S.streak.n || 0);
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

  function addXp(n) {
    const t = today();
    S.hist[t] = (S.hist[t] || 0) + n; S.xp += n;
    if (S.streak.last !== t) {
      S.streak.n = S.streak.last === t - 1 ? S.streak.n + 1 : 1;
      S.streak.last = t;
      S.streak.best = Math.max(S.streak.best, S.streak.n);
    }
    save();
  }
  const todayXp = () => S.hist[today()] || 0;
  const streakNow = () => (S.streak.last >= today() - 1 ? S.streak.n : 0);

  const bn = D.toBn;
  const unitById = (id) => D.units.find((u) => u.id === id);
  const itemByKey = (k) => { if (!k) return null; const [u, i] = k.split(':'); const un = unitById(u); return un && un.items[+i] ? { u: un, i: +i, it: un.items[+i] } : null; };

  // ---------- স্মার্ট রিভিউ (লাইটনার পদ্ধতি) ----------
  const IV = [0, 1, 2, 4, 7, 15, 30];
  function srsHit(key, ok) {
    if (!key || !itemByKey(key)) return;
    const t = today(), r = S.srs[key] || { b: 0, d: t };
    if (ok) { r.b = Math.min(6, r.b + 1); r.d = t + IV[r.b]; } else { r.b = 0; r.d = t; }
    S.srs[key] = r;
  }
  const dueKeys = () => Object.keys(S.srs).filter((k) => S.srs[k].d <= today() && itemByKey(k));
  const mastered = () => Object.values(S.srs).filter((r) => r.b >= 5).length;

  // ---------- থিম ----------
  function applyTheme() {
    let dark = S.theme === 'dark';
    if (S.theme === 'auto') {
      if (A && A.isNight) { try { dark = A.isNight(); } catch (e) {} }
      else dark = !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    }
    document.documentElement.classList.toggle('dark', dark);
  }
  applyTheme();

  // ---------- উচ্চারণ ----------
  let arVoiceWeb = null;
  function pickWebVoice() { if (!window.speechSynthesis) return; arVoiceWeb = speechSynthesis.getVoices().find((v) => /^ar/i.test(v.lang)) || null; }
  if (window.speechSynthesis) { pickWebVoice(); speechSynthesis.onvoiceschanged = pickWebVoice; }
  let sid = 0; const doneCbs = {};
  window.onTtsDone = (id) => { const f = doneCbs[id]; delete doneCbs[id]; if (f) f(); };
  window.onTtsReady = () => { if (cur() && cur().name === 'home') render(); };
  let audioEl = null;
  const Speech = {
    canAr() {
      if (A && A.langStatus) { try { return A.langStatus('ar') === 1; } catch (e) { return false; } }
      return !!arVoiceWeb;
    },
    speak(items, done) {
      Speech.stopAudio();
      const id = 's' + (++sid);
      if (done) doneCbs[id] = done;
      if (A && A.speak) { A.speak(JSON.stringify({ id, rate: S.rate, items })); return; }
      if (!window.speechSynthesis) { if (done) setTimeout(done, 300); return; }
      speechSynthesis.cancel();
      items.forEach((it, k) => {
        const u = new SpeechSynthesisUtterance(it.t);
        u.lang = it.l === 'ar' ? 'ar-SA' : it.l === 'bn' ? 'bn-BD' : 'en-US';
        if (it.l === 'ar' && arVoiceWeb) u.voice = arVoiceWeb;
        u.rate = S.rate;
        if (k === items.length - 1) u.onend = u.onerror = () => window.onTtsDone(id);
        speechSynthesis.speak(u);
      });
    },
    // আয়াতের আসল তিলাওয়াত (APK-তে থাকে), না পেলে TTS
    ayah(file, text, done) {
      Speech.stop();
      let fell = false;
      const fb = () => { if (fell) return; fell = true; Speech.speak([{ t: text, l: 'ar' }], done); };
      try {
        audioEl = new Audio('../audio/' + file + '.mp3');
        audioEl.onended = () => { if (done) done(); };
        audioEl.onerror = fb;
        const p = audioEl.play(); if (p && p.catch) p.catch(fb);
      } catch (e) { fb(); }
    },
    stopAudio() { if (audioEl) { audioEl.onended = audioEl.onerror = null; audioEl.pause(); audioEl = null; } },
    stop() { Speech.stopAudio(); if (A && A.stop) A.stop(); else if (window.speechSynthesis) speechSynthesis.cancel(); }
  };
  const sayText = (it) => (it.say || it.ar).replace(/\s*\/\s*/g, '، ');
  const sayAr = (t, done) => Speech.speak([{ t, l: 'ar' }], done);

  let actx = null;
  function beep(ok) {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const o = actx.createOscillator(), g = actx.createGain();
      o.connect(g); g.connect(actx.destination);
      o.frequency.value = ok ? 880 : 220; o.type = ok ? 'sine' : 'square';
      g.gain.setValueAtTime(0.08, actx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + (ok ? 0.25 : 0.35));
      o.start(); o.stop(actx.currentTime + 0.4);
    } catch (e) {}
  }

  // ---------- স্ক্রিন স্ট্যাক ----------
  const stack = [{ name: 'home', p: {}, st: {} }];
  let tab = 'home';
  const cur = () => stack[stack.length - 1];
  function go(name, p) { Speech.stop(); stack.push({ name, p: p || {}, st: {} }); render(); window.scrollTo(0, 0); }
  function back() { Speech.stop(); if (stack.length > 1) { stack.pop(); render(); return true; } if (tab !== 'home') { setTab('home'); return true; } return false; }
  window.appBack = back;
  function setTab(t) { Speech.stop(); tab = t; stack.length = 0; stack.push({ name: t, p: {}, st: {} }); render(); window.scrollTo(0, 0); }

  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => (t.hidden = true), 1900); }
  function confetti() {
    const fx = $('#fx'); fx.innerHTML = '';
    const c = ['#f4b400', '#0f6e5a', '#e8505b', '#4a90e2', '#9b59b6'];
    for (let i = 0; i < 40; i++) {
      const s = document.createElement('i');
      s.style.left = Math.random() * 100 + '%'; s.style.background = c[i % c.length];
      s.style.animationDelay = Math.random() * 0.4 + 's';
      fx.appendChild(s);
    }
    setTimeout(() => (fx.innerHTML = ''), 2200);
  }

  const starStr = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pick1 = (a) => a[Math.floor(Math.random() * a.length)];
  const isAr = (s) => /^[\u0600-\u06FF]/.test(s);
  const ar = (t, cls) => `<span class="ar ${cls || ''}" dir="rtl" lang="ar">${t}</span>`;
  const icon = (u) => (isAr(u.icon) ? ar(u.icon) : u.icon);
  const trLine = (t) => (S.showTr && t ? `<div class="tr">${t}</div>` : '');
  const strip = (s) => s.replace(/[\u064B-\u065F\u0670\u0640]/g, '');
  const tok = (s) => s.replace(/[؟،.!?]/g, ' ').split(/\s+/).filter(Boolean);
  const kindWord = (u) => (u.kind === 'letter' ? 'হরফ' : u.kind === 'phrase' || u.kind === 'dialog' ? 'বাক্য' : 'শব্দ');

  const nextUnit = () => D.units.find((u) => !(S.stars[u.id] > 0)) || null;
  const doneCount = () => D.units.filter((u) => S.stars[u.id] > 0).length;
  const secUnits = (si) => D.units.filter((u) => u.sec === si);
  const secDone = (si) => secUnits(si).every((u) => S.stars[u.id] > 0);

  const V = {};

  // ================= হোম =================
  V.home = () => {
    const nu = nextUnit(), dc = doneCount(), tot = D.units.length, due = dueKeys().length;
    const gx = Math.min(100, Math.round(todayXp() / S.goal * 100));
    let h = `<header class="top"><div class="brand">${ar('تَعَلَّمِ الْعَرَبِيَّةَ', 'brand-ar')}<div>আরবি শিক্ষা</div></div>
      <div class="chips"><span class="chip">🔥 ${bn(streakNow())}</span><span class="chip">⭐ ${bn(S.xp)}</span></div></header>
      <section class="goal card"><div class="row"><b>আজকের লক্ষ্য ${gx >= 100 ? '✅' : ''}</b><span>${bn(todayXp())} / ${bn(S.goal)} XP</span></div>
      <div class="bar"><i style="width:${gx}%"></i></div>
      <div class="muted small">${bn(dc)} / ${bn(tot)} পাঠ সম্পন্ন · ${bn(Object.keys(S.srs).length)}টি শব্দ শেখা · ${bn(mastered())}টি পাকা</div></section>`;
    if (due) h += `<button class="card due" onclick="App.srsQuiz()"><span class="dicon">🧠</span><span><b>আজকের স্মার্ট রিভিউ</b><span class="muted small">${bn(due)}টি শব্দ ভুলে যাওয়ার আগে ঝালাই করুন</span></span><span class="go">▶</span></button>`;
    if (nu) h += `<button class="cont card" onclick="App.open('${nu.id}')"><span class="cicon">${icon(nu)}</span>
      <span><small>${dc ? 'চালিয়ে যান' : 'এখান থেকে শুরু করুন'}</small><b>${nu.title}</b><span class="small cs">${nu.sub}</span></span><span class="go">▶</span></button>`;
    else h += `<div class="card done-all">🎉 মাশাআল্লাহ! সব পাঠ শেষ। স্মার্ট রিভিউ চালিয়ে যান।</div>`;
    if (!Speech.canAr()) h += `<div class="card warn">🔇 আরবি উচ্চারণের ভয়েস পাওয়া যায়নি। <button class="link" onclick="App.setTab('settings')">ঠিক করুন</button></div>`;
    D.sections.forEach((s, si) => {
      const us = secUnits(si), ok = us.filter((u) => S.stars[u.id] > 0).length;
      h += `<h2 class="sec"><span>${s.t}${S.badges[si] ? ' 🏅' : ''}<small>${s.d} · ${bn(ok)}/${bn(us.length)}</small></span>
        <button class="tbtn ${secDone(si) ? '' : 'locked'}" onclick="App.levelTest(${si})">${secDone(si) ? '🏅 পরীক্ষা' : '🔒 পরীক্ষা'}</button></h2><div class="grid">`;
      us.forEach((u) => {
        const st = S.stars[u.id] || 0;
        h += `<button class="tile ${st ? 'ok' : ''} ${nu && nu.id === u.id ? 'next' : ''}" onclick="App.open('${u.id}')">
          <span class="ticon">${icon(u)}</span><b>${u.title}</b><span class="tsub">${u.sub}</span><span class="stars">${starStr(st)}</span></button>`;
      });
      h += '</div>';
    });
    return h;
  };

  // ================= পাঠ =================
  V.unit = (c) => {
    const u = unitById(c.p.id), st = S.stars[u.id] || 0;
    let h = bar(u.title);
    h += `<div class="card intro"><div class="uhead"><span class="bigicon">${icon(u)}</span>
      <div><b>${u.title}</b><div class="muted">${bn(u.items.length)}টি ${kindWord(u)} · ${starStr(st)}</div></div></div>
      <p>${u.intro}</p></div>
      <div class="actions"><button class="btn big" onclick="App.learn('${u.id}')">📘 শিখুন</button>
      <button class="btn big alt" onclick="App.quiz('${u.id}')">📝 কুইজ দিন</button></div>`;
    if (u.kind === 'letter') h += `<div class="actions"><button class="btn alt" onclick="App.trace('${u.id}',0)">✍️ হরফ লেখার অনুশীলন</button></div>`;
    if (u.kind === 'dialog') {
      h += `<h3 class="sub">পুরো কথোপকথন</h3><button class="btn alt wide" onclick="App.playAll()">▶ পুরোটা শুনুন</button><div class="chat">`;
      u.items.forEach((it, i) => {
        h += `<button class="bub ${it.who ? 'b' : 'a'}" id="ln${i}" onclick="App.say('${u.id}',${i})"><small>${u.people[it.who]}</small>${ar(it.ar)}${trLine(it.tr)}<div class="bm">${it.bn}</div></button>`;
      });
      return h + '</div>';
    }
    if (u.kind === 'surah') {
      h += `<h3 class="sub">আয়াত ধরে শুনুন</h3><button class="btn alt wide" onclick="App.playAll()">▶ পুরো সূরা শুনুন</button><div class="ayat">`;
      u.ayat.forEach((a, i) => {
        h += `<button class="aya" id="ln${i}" onclick="App.playAyah(${i})"><span class="anum">${bn(i + 1)}</span>${ar(a[0], 'mid')}<div>${a[1]}</div></button>`;
      });
      h += `</div><h3 class="sub">শব্দে শব্দে অর্থ</h3>`;
    } else h += `<h3 class="sub">সব ${kindWord(u)} এক নজরে</h3>`;
    h += '<div class="list">';
    u.items.forEach((it, i) => {
      h += `<button class="li" onclick="App.say('${u.id}',${i})"><span class="lar">${ar(u.kind === 'number' ? it.num + ' · ' + it.ar : it.ar)}</span>
        <span class="lbn">${u.kind === 'letter' ? `<b>${it.name}</b> · ${it.sound}` : it.bn}${S.showTr && u.kind !== 'letter' ? `<small>${it.tr}</small>` : ''}</span>${srsDot(u.id + ':' + i)}<span class="spk">🔊</span></button>`;
    });
    return h + '</div>';
  };
  function srsDot(k) { const r = S.srs[k]; if (!r) return ''; const n = Math.max(1, Math.min(5, r.b)); return `<span class="lvl l${n}" title="দক্ষতা">${'●'.repeat(n)}</span>`; }

  function bar(title, right) {
    return `<header class="bar-top"><button class="back" onclick="App.back()">←</button><b>${title}</b><span>${right || ''}</span></header>`;
  }

  function cardHtml(u, it) {
    if (u.kind === 'letter') {
      const fs = D.forms(it).map(([l, f]) => `<div class="form">${ar(f)}<small>${l}</small></div>`).join('');
      return `<div class="lcard"><button class="speak" onclick="App.sayCur()">🔊</button>
        ${ar(it.ar, 'huge')}<div class="lname">${it.name}</div><div class="snd">উচ্চারণ: <b>${it.sound}</b></div>
        <div class="forms">${fs}</div>
        <button class="word" onclick="App.sayWord()">${ar(it.word.ar, 'mid')}<span>${it.word.tr} = <b>${it.word.bn}</b> 🔊</span></button>
        ${it.note ? `<p class="note">💡 ${it.note}</p>` : ''}
        <button class="btn alt wide mt" onclick="App.trace('${u.id}',${u.items.indexOf(it)})">✍️ এই হরফটা লিখুন</button></div>`;
    }
    return `<div class="lcard"><button class="speak" onclick="App.sayCur()">🔊</button>
      ${u.kind === 'dialog' ? `<div class="who w${it.who}">${u.people[it.who]} বলছে</div>` : ''}
      ${u.kind === 'number' ? `<div class="num">${ar(it.num)}</div>` : ''}
      ${ar(it.ar, it.ar.length > 16 ? 'mid' : 'big')}${trLine(it.tr)}<div class="mean">${it.bn}</div>
      ${it.note ? `<p class="note">💡 ${it.note}</p>` : ''}
      ${it.ex ? `<button class="ex" onclick="App.sayEx()"><small>উদাহরণ 🔊</small>${ar(it.ex.ar, 'mid')}${trLine(it.ex.tr)}<div>${it.ex.bn}</div></button>` : ''}</div>`;
  }

  V.learn = (c) => {
    const u = unitById(c.p.id), st = c.st; st.i = st.i || 0;
    const it = u.items[st.i], last = st.i === u.items.length - 1;
    c.after = () => speakItem(u, it);
    return bar(u.title, `${bn(st.i + 1)}/${bn(u.items.length)}`) +
      `<div class="bar thin"><i style="width:${(st.i + 1) / u.items.length * 100}%"></i></div>` + cardHtml(u, it) +
      `<div class="nav"><button class="btn alt" ${st.i ? '' : 'disabled'} onclick="App.step(-1)">◀ আগের</button>
      ${last ? `<button class="btn" onclick="App.quizFromLearn()">📝 কুইজ দিন</button>` : `<button class="btn" onclick="App.step(1)">পরের ▶</button>`}</div>`;
  };
  function speakItem(u, it) { if (u.kind === 'letter') Speech.speak([{ t: it.say, l: 'ar' }]); else sayAr(sayText(it)); }

  // ================= হরফ লেখা (ট্রেসিং) =================
  V.trace = (c) => {
    const u = unitById(c.p.id);
    if (c.st.i == null) c.st.i = c.p.i;
    const it = u.items[c.st.i];
    c.after = () => setupTrace(it);
    const best = S.traced[it.ar] || 0;
    return bar('✍️ হরফ লেখা', `${bn(c.st.i + 1)}/${bn(u.items.length)}`) +
      `<div class="card center"><b>${it.name}</b> লিখুন — ধূসর হরফের ওপর আঙুল দিয়ে টানুন ${best ? `<span class="stars">${starStr(best)}</span>` : ''}<div class="muted small">নুক্তাগুলোও দিতে ভুলবেন না।</div></div>
      <div class="padwrap"><canvas id="pad"></canvas></div>
      <div id="tres" class="tres"></div>
      <div class="nav"><button class="btn alt" onclick="App.tClear()">🧽 মুছুন</button><button class="btn" onclick="App.tCheck()">✔ যাচাই</button></div>
      <div class="nav"><button class="btn alt" ${c.st.i ? '' : 'disabled'} onclick="App.tStep(-1)">◀ আগের হরফ</button><button class="btn alt" ${c.st.i < u.items.length - 1 ? '' : 'disabled'} onclick="App.tStep(1)">পরের হরফ ▶</button></div>`;
  };
  let pad = null;
  function setupTrace(it) {
    const cv = $('#pad'); if (!cv) return;
    const W = Math.min(cv.parentElement.clientWidth, 360), dpr = window.devicePixelRatio || 1;
    cv.style.width = W + 'px'; cv.style.height = W + 'px'; cv.width = Math.round(W * dpr); cv.height = Math.round(W * dpr);
    const g = cv.getContext('2d'); g.scale(dpr, dpr);
    const user = document.createElement('canvas'); user.width = cv.width; user.height = cv.height;
    const ug = user.getContext('2d'); ug.scale(dpr, dpr);
    const fs = W * 0.62;
    const drawGuide = (ctx, col) => {
      ctx.fillStyle = col; ctx.font = `${fs}px Amiri, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.direction = 'rtl'; ctx.fillText(it.ar, W / 2, W * 0.5);
    };
    const paint = () => {
      const dark = document.documentElement.classList.contains('dark');
      g.clearRect(0, 0, W, W);
      g.fillStyle = dark ? '#1d2a27' : '#fff'; g.fillRect(0, 0, W, W);
      g.strokeStyle = dark ? '#2c3b37' : '#eef3f1'; g.lineWidth = 1;
      for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(0, W * k / 4); g.lineTo(W, W * k / 4); g.stroke(); }
      drawGuide(g, dark ? '#38514a' : '#dbe8e3');
      g.drawImage(user, 0, 0, W, W);
    };
    pad = { cv, g, user, ug, W, it, paint, drawGuide, dpr, fs };
    const go2 = () => paint();
    if (document.fonts && document.fonts.load) document.fonts.load(`${fs}px Amiri`).then(go2, go2); else go2();
    let last = null;
    const pos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    cv.onpointerdown = (e) => { try { cv.setPointerCapture(e.pointerId); } catch (x) {} last = pos(e); dot(last); };
    cv.onpointermove = (e) => { if (!last) return; const p = pos(e); line(last, p); last = p; };
    cv.onpointerup = cv.onpointercancel = () => { last = null; };
    function stroke(f) { ug.strokeStyle = '#0f6e5a'; ug.fillStyle = '#0f6e5a'; ug.lineWidth = W * 0.055; ug.lineCap = 'round'; ug.lineJoin = 'round'; f(); paint(); }
    function dot(p) { stroke(() => { ug.beginPath(); ug.arc(p[0], p[1], W * 0.0275, 0, 7); ug.fill(); }); }
    function line(a, b) { stroke(() => { ug.beginPath(); ug.moveTo(a[0], a[1]); ug.lineTo(b[0], b[1]); ug.stroke(); }); }
  }
  function scoreTrace() {
    const { W, user, it, dpr, drawGuide, fs } = pad;
    const n = user.width;
    const core = document.createElement('canvas'); core.width = core.height = n;
    const cg = core.getContext('2d'); cg.scale(dpr, dpr); drawGuide(cg, '#000');
    const tol = document.createElement('canvas'); tol.width = tol.height = n;
    const tg = tol.getContext('2d'); tg.scale(dpr, dpr); drawGuide(tg, '#000');
    tg.strokeStyle = '#000'; tg.lineWidth = W * 0.09; tg.lineJoin = 'round';
    tg.font = `${fs}px Amiri, serif`; tg.strokeText(it.ar, W / 2, W * 0.5);
    const cd = cg.getImageData(0, 0, n, n).data, td = tg.getImageData(0, 0, n, n).data, ud = user.getContext('2d').getImageData(0, 0, n, n).data;
    const step = Math.max(2, Math.round(dpr * 2)), r = Math.max(1, Math.round(W * 0.03 * dpr));
    const near = (x, y) => {
      for (let dy = -r; dy <= r; dy += r) for (let dx = -r; dx <= r; dx += r) {
        const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= n || yy >= n) continue;
        if (ud[(yy * n + xx) * 4 + 3] > 40) return true;
      }
      return false;
    };
    let cTot = 0, cHit = 0, uTot = 0, uIn = 0;
    for (let y = 0; y < n; y += step) for (let x = 0; x < n; x += step) {
      const i = (y * n + x) * 4;
      if (cd[i + 3] > 100) { cTot++; if (near(x, y)) cHit++; }
      if (ud[i + 3] > 40) { uTot++; if (td[i + 3] > 40) uIn++; }
    }
    if (!uTot) return { s: 0, cov: 0, pre: 0 };
    const cov = cHit / Math.max(1, cTot), pre = uIn / uTot;
    return { s: cov + pre ? 2 * cov * pre / (cov + pre) : 0, cov, pre };
  }

  // ================= কুইজ তৈরি =================
  const spellable = (u, it) => ['vocab', 'number', 'grammar', 'surah'].includes(u.kind) && !/[\s/]/.test(it.ar) &&
    /^[\u0621-\u064A]+$/.test(strip(it.ar)) && strip(it.ar).length >= 2 && strip(it.ar).length <= 6;
  const buildSrc = (u, i) => {
    const it = u.items[i];
    if (u.kind === 'letter' || it.ar.includes('/')) return null;
    const t = tok(it.ar);
    if (t.length >= 2 && t.length <= 9) return { key: u.id + ':' + i, ar: it.ar, bn: it.bn, tr: it.tr };
    if (it.ex && tok(it.ex.ar).length >= 2) return { key: u.id + ':' + i, ar: it.ex.ar, bn: it.ex.bn, tr: it.ex.tr };
    return null;
  };

  function makeMcq(u, i, pool) {
    const it = u.items[i], canL = Speech.canAr();
    const others = (pool || u.items).filter((x) => x !== it);
    const extra = others.length < 3 ? D.units.filter((x) => x.kind === u.kind && x !== u).flatMap((x) => x.items) : [];
    const dis = (f) => {
      const seen = new Set([f(it)]); const out = [];
      shuffle(others).concat(shuffle(extra)).forEach((x) => { const v = f(x); if (v && !seen.has(v) && out.length < 3) { seen.add(v); out.push(v); } });
      return out;
    };
    let types;
    if (u.kind === 'letter') types = ['l2name', 'name2l', 'word'].concat(canL ? ['listenL'] : []);
    else if (u.kind === 'number') types = ['a2b', 'b2a', 'num'].concat(canL ? ['listen'] : []);
    else types = ['a2b', 'b2a'].concat(canL ? ['listen'] : []);
    const t = pick1(types);
    const q = { kind: 'mcq', key: u.id + ':' + i, t, it };
    const mk = (ans, f) => { q.ans = ans; q.opts = shuffle([ans].concat(dis(f))); };
    switch (t) {
      case 'l2name': q.prompt = 'এই হরফের নাম কী?'; q.show = ar(it.ar, 'huge'); mk(it.name, (x) => x.name); break;
      case 'name2l': q.prompt = `“${it.name}” (${it.sound}) কোনটি?`; q.optAr = true; mk(it.ar, (x) => x.ar); break;
      case 'listenL': q.prompt = 'শুনুন, কোন হরফ বলা হলো?'; q.listen = it.say; q.optAr = true; mk(it.ar, (x) => x.ar); break;
      case 'word': q.prompt = 'এই শব্দের অর্থ কী?'; q.show = ar(it.word.ar, 'big') + trLine(it.word.tr); mk(it.word.bn, (x) => x.word && x.word.bn); break;
      case 'a2b': q.prompt = 'অর্থ কী?'; q.show = ar(it.ar, it.ar.length > 16 ? 'mid' : 'big') + trLine(it.tr); mk(it.bn, (x) => x.bn); break;
      case 'b2a': q.prompt = `“${it.bn}” — আরবিতে কোনটি?`; q.optAr = true; mk(it.ar, (x) => x.ar); break;
      case 'listen': q.prompt = 'শুনুন, কোনটি বলা হলো?'; q.listen = sayText(it); q.optAr = true; mk(it.ar, (x) => x.ar); break;
      case 'num': q.prompt = 'এই সংখ্যাটা কত?'; q.show = `<div class="num">${ar(it.num)}</div>`; mk(it.bn, (x) => x.bn); break;
    }
    return q;
  }

  function makeMatch(pairs) {
    return { kind: 'match', pairs, left: shuffle(pairs.map((p, j) => j)), right: shuffle(pairs.map((p, j) => j)), done: [], err: 0, keys: pairs.map((p) => p.key) };
  }
  function pairsFrom(list) {
    const seen = new Set(), pairs = [];
    shuffle(list).forEach((r) => {
      const b = r.u.kind === 'letter' ? r.it.name : r.it.bn;
      if (pairs.length < 5 && !seen.has('b' + b) && !seen.has('a' + r.it.ar)) { seen.add('b' + b); seen.add('a' + r.it.ar); pairs.push({ key: r.u.id + ':' + r.i, a: r.it.ar, b }); }
    });
    return pairs.length >= 3 ? makeMatch(pairs) : null;
  }

  function makeBuild(src) {
    const target = tok(src.ar);
    const all = [...new Set(D.units.flatMap((u) => u.items.flatMap((x) => tok(x.ar))))];
    const ex = shuffle(all.filter((w) => !target.includes(w))).slice(0, target.length > 5 ? 2 : 3);
    return { kind: 'build', key: src.key, src, target, tiles: shuffle(target.concat(ex)), picked: [] };
  }
  function makeSpell(u, i) {
    const it = u.items[i], letters = Array.from(strip(it.ar));
    const pool = D.letters.map((l) => l.ar).filter((l) => !letters.includes(l));
    return { kind: 'spell', key: u.id + ':' + i, it, target: letters, tiles: shuffle(letters.concat(shuffle(pool).slice(0, 3))), picked: [] };
  }

  // একটি পাঠের কুইজ: MCQ + জোড়া মেলানো + বাক্য সাজানো + বানান
  function unitQuiz(u) {
    const n = Math.min(10, Math.max(6, u.items.length));
    const qs = [];
    const m = pairsFrom(u.items.map((it, i) => ({ u, i, it }))); if (m) qs.push(m);
    const bs = u.items.map((_, i) => buildSrc(u, i)).filter(Boolean);
    if (u.ayat) u.ayat.forEach((a) => { if (tok(a[0]).length >= 2) bs.push({ key: null, ar: a[0], bn: a[1], tr: '' }); });
    const nb = u.kind === 'dialog' || u.kind === 'surah' || u.id === 'sent' ? 3 : u.kind === 'phrase' ? 2 : 1;
    shuffle(bs).slice(0, nb).forEach((s) => qs.push(makeBuild(s)));
    shuffle(u.items.map((it, i) => (spellable(u, it) ? i : -1)).filter((i) => i >= 0)).slice(0, 2).forEach((i) => qs.push(makeSpell(u, i)));
    let idx = shuffle(u.items.map((_, i) => i));
    while (idx.length < n) idx = idx.concat(shuffle(u.items.map((_, i) => i)));
    idx.slice(0, Math.max(3, n - qs.length)).forEach((i) => qs.push(makeMcq(u, i)));
    return shuffle(qs);
  }
  // যেকোনো শব্দের তালিকা থেকে মিশ্র কুইজ (রিভিউ, স্তর পরীক্ষা)
  function mixQuiz(keys, withMatch) {
    const qs = [];
    keys.forEach((k) => {
      const r = itemByKey(k); if (!r) return;
      const roll = Math.random(), b = buildSrc(r.u, r.i);
      if (roll < 0.2 && spellable(r.u, r.it)) qs.push(makeSpell(r.u, r.i));
      else if (roll < 0.4 && b) qs.push(makeBuild(b));
      else qs.push(makeMcq(r.u, r.i));
    });
    if (withMatch) { const m = pairsFrom(keys.map(itemByKey).filter(Boolean)); if (m) qs.unshift(m); }
    return qs;
  }

  // ================= কুইজ স্ক্রিন =================
  V.quiz = (c) => {
    const st = c.st, p = c.p;
    if (!st.qs) {
      st.qs = p.id ? unitQuiz(unitById(p.id)) : mixQuiz(p.keys, p.match);
      st.k = 0; st.right = 0; st.wrong = [];
    }
    if (st.k >= st.qs.length) return quizEnd(c);
    const q = st.qs[st.k];
    const title = p.title || unitById(p.id).title;
    let h = bar(title, `${bn(st.k + 1)}/${bn(st.qs.length)}`) + `<div class="bar thin"><i style="width:${st.k / st.qs.length * 100}%"></i></div>`;
    if (q.kind === 'mcq') h += mcqHtml(q);
    else if (q.kind === 'match') h += matchHtml(q);
    else h += tilesHtml(q);
    if (q.res != null) h += fbHtml(st, q);
    c.after = () => {
      if (q.res != null || q.spoken) return;
      q.spoken = true;
      if (q.kind === 'mcq' && q.listen) setTimeout(() => sayAr(q.listen), 250);
      if (q.kind === 'spell' && Speech.canAr()) setTimeout(() => sayAr(q.it.ar), 250);
    };
    return h;
  };
  function mcqHtml(q) {
    let h = `<div class="qcard"><div class="qp">${q.prompt}</div>${q.show ? `<div class="qshow">${q.show}</div>` : ''}
      ${q.listen ? `<button class="bigspk" onclick="App.qSay()">🔊<small>আবার শুনুন</small></button>` : ''}</div><div class="opts ${q.optAr ? 'arop' : ''}">`;
    q.opts.forEach((o, j) => {
      let cls = '';
      if (q.res != null) { if (o === q.ans) cls = 'right'; else if (j === q.picked) cls = 'wrong'; }
      h += `<button class="opt ${cls}" ${q.res != null ? 'disabled' : ''} onclick="App.pick(${j})">${q.optAr ? ar(o) : o}</button>`;
    });
    return h + '</div>';
  }
  function matchHtml(q) {
    const col = (side) => (side === 'a' ? q.left : q.right).map((j) => {
      const p = q.pairs[j], done = q.done.includes(j), sel = q.sel && q.sel[0] === side && q.sel[1] === j, bad = q.bad && q.bad[side] === j;
      return `<button class="mtl ${done ? 'done' : ''} ${sel ? 'sel' : ''} ${bad ? 'bad' : ''}" ${done || q.res != null ? 'disabled' : ''} onclick="App.mPick('${side}',${j})">${side === 'a' ? ar(p.a) : p.b}</button>`;
    }).join('');
    return `<div class="qcard"><div class="qp">🔗 জোড়া মেলান</div><div class="muted small">একটা আরবিতে আর তার অর্থে ট্যাপ করুন</div></div>
      <div class="mgrid"><div class="mcol">${col('a')}</div><div class="mcol">${col('b')}</div></div>`;
  }
  function tilesHtml(q) {
    const sp = q.kind === 'spell';
    const shown = q.picked.map((ti) => q.tiles[ti]);
    const ans = sp ? (shown.length ? ar(shown.join(''), 'big') : '<span class="ph">হরফে ট্যাপ করে শব্দ বানান</span>')
      : (shown.length ? q.picked.map((ti, j) => `<button class="tile2 in" ${q.res != null ? 'disabled' : ''} onclick="App.unTile(${j})">${ar(q.tiles[ti])}</button>`).join('') : '<span class="ph">শব্দে ট্যাপ করে বাক্য সাজান</span>');
    const prompt = sp ? `✏️ বানান করুন: “${q.it.bn}”` : `🧩 আরবিতে সাজান: “${q.src.bn}”`;
    let h = `<div class="qcard"><div class="qp">${prompt}</div>
      ${Speech.canAr() ? `<button class="spk2 mt" onclick="App.qSay()">🔊 শুনুন</button>` : ''}
      <div class="ansbox ${sp ? 'spell' : ''}" dir="rtl">${ans}</div>
      ${sp && shown.length && q.res == null ? `<button class="link" onclick="App.unTile(${q.picked.length - 1})">⌫ শেষ হরফ মুছুন</button>` : ''}</div>
      <div class="tiles" dir="rtl">`;
    q.tiles.forEach((t, ti) => {
      const used = q.picked.includes(ti);
      h += `<button class="tile2 ${sp ? 'let' : ''} ${used ? 'used' : ''}" ${used || q.res != null ? 'disabled' : ''} onclick="App.tile(${ti})">${ar(t)}</button>`;
    });
    h += '</div>';
    if (q.res == null) h += `<button class="btn wide mt" ${q.picked.length ? '' : 'disabled'} onclick="App.checkTiles()">✔ যাচাই করুন</button>`;
    return h;
  }
  function fbHtml(st, q) {
    let full;
    if (q.kind === 'match') full = q.err ? `${bn(q.err)}টি ভুল জোড়া` : 'সব জোড়া ঠিক!';
    else if (q.kind === 'build') full = `${ar(q.src.ar, 'mid')}${q.src.tr ? `<b>${q.src.tr}</b> = ` : ''}${q.src.bn}`;
    else { const it = q.it; full = it.name ? `${ar(it.ar, 'mid')} <b>${it.name}</b> — ${it.sound}` : `${ar(it.ar, 'mid')} <b>${it.tr}</b> = ${it.bn}`; }
    if (!q.praise) q.praise = pick1(['✅ সঠিক! মাশাআল্লাহ', '✅ চমৎকার!', '✅ একদম ঠিক!']);
    return `<div class="fb ${q.res ? 'good' : 'bad'}"><div><b>${q.res ? q.praise : q.kind === 'match' ? '❌ একটু বেশি ভুল হয়েছে' : '❌ ভুল হয়েছে — সঠিক উত্তর:'}</b></div>
      <div class="fbx">${full} ${q.kind !== 'match' ? '<button class="spk2" onclick="App.qSayFull()">🔊</button>' : ''}</div>
      <button class="btn" onclick="App.nextQ()">${st.k + 1 >= st.qs.length ? 'ফলাফল দেখুন' : 'পরের প্রশ্ন ▶'}</button></div>`;
  }

  function settle(q, ok, wrongKeys) {
    const st = cur().st;
    q.res = ok; beep(ok); S.ans++; if (ok) { S.ok++; st.right++; }
    (q.keys || [q.key]).forEach((k) => {
      if (!k) return;
      const bad = wrongKeys ? wrongKeys.includes(k) : !ok;
      srsHit(k, !bad);
      if (bad) { st.wrong.push(k); S.mistakes[k] = (S.mistakes[k] || 0) + 1; } else if (S.mistakes[k]) delete S.mistakes[k];
    });
    save(); render();
    if (q.kind !== 'match' && !(q.kind === 'mcq' && q.listen)) { const k = st.k; setTimeout(() => { if (cur().st === st && st.k === k) App.qSayFull(); }, 200); }
  }

  function quizEnd(c) {
    const st = c.st, p = c.p, n = st.qs.length, pct = st.right / n;
    const stars = pct >= 0.9 ? 3 : pct >= 0.7 ? 2 : pct >= 0.5 ? 1 : 0;
    const xp = st.right * 2 + (stars ? 5 : 0);
    if (!st.saved) {
      st.saved = true;
      addXp(xp);
      if (p.id) {
        const u = unitById(p.id);
        if (stars > (S.stars[p.id] || 0)) S.stars[p.id] = stars;
        // পাস করলে পাঠের সব শব্দ স্মার্ট রিভিউতে যোগ হয়
        if (stars) u.items.forEach((_, i) => { const k = p.id + ':' + i; if (!S.srs[k]) S.srs[k] = { b: 1, d: today() + 1 }; });
      }
      if (p.sec != null && pct >= 0.8) { S.badges[p.sec] = true; st.badge = true; }
      save();
      if (stars >= 2 || st.badge) setTimeout(confetti, 50);
    }
    let extra = '';
    if (p.sec != null) extra = st.badge || S.badges[p.sec] ? `<div class="badge">🏅 ${D.sections[p.sec].t} — পাস!</div>` : `<div class="muted">পাস করতে ৮০% লাগবে</div>`;
    const msg = stars === 3 ? 'অসাধারণ! 🌟' : stars === 2 ? 'খুব ভালো! 👍' : stars === 1 ? 'পাস করেছেন, আরেকটু চর্চা করুন' : 'আবার চেষ্টা করুন — শেখার কার্ডগুলো দেখে নিন';
    const nu = nextUnit();
    let h = bar('ফলাফল') + `<div class="card result"><div class="rstars">${starStr(stars)}</div>
      <div class="rscore">${bn(st.right)} / ${bn(n)}</div><div>${msg}</div>${extra}
      <div class="muted">+${bn(xp)} XP</div></div>`;
    const wk = [...new Set(st.wrong)];
    if (wk.length) h += `<h3 class="sub">যেগুলো ভুল হয়েছে</h3><div class="list">` + wk.map(itemLi).join('') + '</div>';
    h += `<div class="actions"><button class="btn alt" onclick="App.retry()">🔁 আবার দিন</button>`;
    if (p.id && stars && nu) h += `<button class="btn" onclick="App.openNext('${nu.id}')">পরের পাঠ ▶</button>`;
    else h += `<button class="btn" onclick="App.setTab('home')">🏠 হোম</button>`;
    return h + '</div>';
  }
  function itemLi(k, extra) {
    const r = itemByKey(k); if (!r) return ''; const it = r.it;
    return `<button class="li" onclick="App.say('${r.u.id}',${r.i})"><span class="lar">${ar(it.ar)}</span><span class="lbn">${it.name ? it.name + ' · ' + it.sound : it.bn}<small>${typeof extra === 'string' ? extra : it.name ? r.u.title : it.tr}</small></span><span class="spk">🔊</span></button>`;
  }

  // ================= রিভিউ =================
  V.review = () => {
    const keys = Object.keys(S.mistakes).filter((k) => itemByKey(k)), due = dueKeys();
    const nextDue = Object.values(S.srs).map((r) => r.d).filter((d) => d > today()).sort((a, b) => a - b)[0];
    let h = `<header class="top"><div class="brand"><div>🔁 রিভিউ</div></div></header>
      <div class="card"><b>🧠 স্মার্ট রিভিউ</b><p class="small">যে শব্দ যত ভালো পারেন, সেটা তত দেরিতে আবার আসে (১, ২, ৪, ৭, ১৫, ৩০ দিন পর)। ভুল করলে আবার শুরু থেকে। প্রতিদিন একটু করলেই শব্দ স্থায়ীভাবে মনে থাকবে।</p>
      <button class="btn big wide" ${due.length ? '' : 'disabled'} onclick="App.srsQuiz()">${due.length ? `আজকের রিভিউ শুরু (${bn(due.length)}টি)` : '✅ আজকের রিভিউ শেষ'}</button>
      ${!due.length && nextDue ? `<div class="muted small center mt">পরের রিভিউ ${bn(nextDue - today())} দিন পর</div>` : ''}
      ${!Object.keys(S.srs).length ? '<div class="muted small center mt">কোনো পাঠের কুইজে পাস করলে তার শব্দগুলো এখানে যোগ হবে।</div>' : ''}</div>
      <div class="actions"><button class="btn alt" ${keys.length ? '' : 'disabled'} onclick="App.reviewQuiz()">📝 ভুলগুলো (${bn(keys.length)})</button>
      <button class="btn alt" ${doneCount() ? '' : 'disabled'} onclick="App.mixQuiz()">🎲 মিশ্র কুইজ</button></div>`;
    if (keys.length) {
      h += `<h3 class="sub">ভুলের তালিকা</h3><div class="list">` +
        keys.sort((a, b) => S.mistakes[b] - S.mistakes[a]).map((k) => itemLi(k, `${itemByKey(k).u.title} · ${bn(S.mistakes[k])} বার ভুল`)).join('') + '</div>';
    } else h += `<div class="empty">✨ কোনো ভুল জমা নেই</div>`;
    return h;
  };

  // ================= অভিধান =================
  V.dict = (c) => {
    const q = c.st.q || '';
    return `<header class="top"><div class="brand"><div>🔎 অভিধান</div></div></header>
      <input id="dq" class="search" placeholder="বাংলা, আরবি বা উচ্চারণ লিখুন…" value="${q.replace(/"/g, '&quot;')}" oninput="App.dq(this.value)">
      <div class="list" id="dres">${dictRes(q.trim())}</div>`;
  };
  const norm = (s) => strip(s).replace(/[أإآ]/g, 'ا');
  function dictRes(q) {
    const all = [];
    D.units.forEach((u) => u.items.forEach((it, i) => all.push({ u, i, it })));
    const ql = q.toLowerCase(), qa = norm(q);
    const res = q ? all.filter(({ it }) => (it.bn + ' ' + it.tr + ' ' + (it.name || '')).toLowerCase().includes(ql) || norm(it.ar).includes(qa)) : all;
    if (!res.length) return '<div class="empty">কিছু পাওয়া যায়নি</div>';
    return res.slice(0, 120).map(({ u, i, it }) => `<button class="li" onclick="App.say('${u.id}',${i})"><span class="lar">${ar(it.ar)}</span>
      <span class="lbn">${it.name ? it.name + ' · ' + it.sound : it.bn}<small>${it.name ? u.title : it.tr + ' · ' + u.title}</small></span>${srsDot(u.id + ':' + i)}<span class="spk">🔊</span></button>`).join('') +
      (res.length > 120 ? `<div class="empty">আরও ${bn(res.length - 120)}টি… খুঁজে দেখুন</div>` : '');
  }

  // ================= অগ্রগতি =================
  V.stats = () => {
    const t = today(), days = [];
    for (let d = t - 29; d <= t; d++) days.push(S.hist[d] || 0);
    const mx = Math.max(S.goal, ...days);
    const acc = S.ans ? Math.round(S.ok / S.ans * 100) : 0;
    const active = days.filter((x) => x > 0).length;
    const boxes = [0, 0, 0, 0, 0, 0, 0]; Object.values(S.srs).forEach((r) => boxes[r.b]++);
    const learned = Object.keys(S.srs).length;
    let h = `<header class="top"><div class="brand"><div>📊 অগ্রগতি</div></div></header>
      <div class="kpis">
        <div class="kpi"><b>${bn(S.xp)}</b><span>মোট XP</span></div>
        <div class="kpi"><b>🔥 ${bn(streakNow())}</b><span>টানা দিন · সেরা ${bn(S.streak.best || 0)}</span></div>
        <div class="kpi"><b>${bn(learned)}</b><span>শব্দ শেখা</span></div>
        <div class="kpi"><b>${bn(acc)}%</b><span>সঠিক উত্তরের হার</span></div></div>
      <div class="card"><div class="row"><b>শেষ ৩০ দিন</b><span class="muted small">${bn(active)} দিন পড়েছেন</span></div>
        <div class="chart">${days.map((x, k) => `<i class="${x >= S.goal ? 'hit' : ''} ${k === 29 ? 'now' : ''}" style="height:${Math.max(x ? 6 : 2, x / mx * 100)}%"></i>`).join('')}</div>
        <div class="row muted small"><span>৩০ দিন আগে</span><span>আজ</span></div>
        <div class="muted small">সোনালি দাগ = সেদিন দৈনিক লক্ষ্য পূরণ হয়েছে</div></div>
      <div class="card"><b>শব্দ কতটা পাকা</b>
        ${[['নতুন / ভুল', boxes[0] + boxes[1]], ['শিখছি', boxes[2] + boxes[3]], ['ভালো জানি', boxes[4]], ['পাকা', boxes[5] + boxes[6]]].map(([l, v], k) =>
          `<div class="srow"><span>${l}</span><div class="sbar"><i class="s${k}" style="width:${learned ? v / learned * 100 : 0}%"></i></div><b>${bn(v)}</b></div>`).join('')}</div>
      <div class="card"><b>স্তরভিত্তিক অগ্রগতি</b>`;
    D.sections.forEach((s, si) => {
      const us = secUnits(si), stars = us.reduce((a, u) => a + (S.stars[u.id] || 0), 0);
      h += `<div class="srow"><span>${s.t.replace(/ · .*/, '')}${S.badges[si] ? ' 🏅' : ''}</span><div class="sbar"><i class="s3" style="width:${stars / (us.length * 3) * 100}%"></i></div><b>${bn(stars)}/${bn(us.length * 3)}</b></div>`;
    });
    return h + '</div>';
  };

  // ================= সেটিংস =================
  V.settings = () => {
    const st = A && A.langStatus ? A.langStatus('ar') : (arVoiceWeb ? 1 : -1);
    const stMsg = st === 1 ? '✅ আরবি ভয়েস আছে' : st === 0 ? '⚠️ আরবি ভয়েস ডাউনলোড করা হয়নি' : st === -2 ? '⏳ ভয়েস চালু হচ্ছে…' : '❌ আরবি ভয়েস পাওয়া যায়নি';
    const ver = A && A.appVersion ? A.appVersion() : 'web';
    const hasRem = !!(A && A.setReminder);
    const hours = []; for (let hh = 5; hh <= 23; hh++) hours.push(hh);
    const hLabel = (hh) => `${hh < 12 ? 'সকাল' : hh < 15 ? 'দুপুর' : hh < 18 ? 'বিকাল' : hh < 20 ? 'সন্ধ্যা' : 'রাত'} ${bn(((hh + 11) % 12) + 1)}টা`;
    return `<header class="top"><div class="brand"><div>⚙️ সেটিংস</div></div></header>
      <div class="card"><b>⏰ প্রতিদিনের রিমাইন্ডার</b>
        ${hasRem ? `<label class="sw mt"><input type="checkbox" ${S.remind.on ? 'checked' : ''} onchange="App.remind(this.checked)"> প্রতিদিন পড়ার কথা মনে করিয়ে দাও</label>
        <div class="row mt"><span>সময়</span><select class="sel" onchange="App.remindAt(+this.value)">${hours.map((hh) => `<option value="${hh}" ${S.remind.h === hh ? 'selected' : ''}>${hLabel(hh)}</option>`).join('')}</select></div>`
        : '<div class="muted small">রিমাইন্ডার শুধু Android অ্যাপে কাজ করে।</div>'}</div>
      <div class="card"><b>থিম</b><div class="seg">
        ${[['auto', 'স্বয়ংক্রিয়'], ['light', '☀️ আলো'], ['dark', '🌙 অন্ধকার']].map(([v, l]) => `<button class="${S.theme === v ? 'on' : ''}" onclick="App.theme('${v}')">${l}</button>`).join('')}</div></div>
      <div class="card"><b>উচ্চারণের গতি</b><div class="seg">
        ${[[0.6, 'ধীরে'], [0.8, 'স্বাভাবিক'], [1.0, 'দ্রুত']].map(([r, l]) => `<button class="${S.rate === r ? 'on' : ''}" onclick="App.rate(${r})">${l}</button>`).join('')}</div></div>
      <div class="card"><label class="sw"><input type="checkbox" ${S.showTr ? 'checked' : ''} onchange="App.toggleTr(this.checked)"> বাংলা উচ্চারণ দেখাও</label>
        <div class="muted small">আরবি পড়া শিখে গেলে এটা বন্ধ করে নিজে পড়ার চেষ্টা করুন।</div></div>
      <div class="card"><b>দৈনিক লক্ষ্য</b><div class="seg">
        ${[[20, 'সহজ'], [30, 'মাঝারি'], [50, 'কঠিন']].map(([g, l]) => `<button class="${S.goal === g ? 'on' : ''}" onclick="App.goal(${g})">${l} · ${bn(g)}</button>`).join('')}</div></div>
      <div class="card"><b>আরবি উচ্চারণ (ভয়েস)</b><div>${stMsg}</div>
        <div class="muted small">শব্দ শোনার জন্য ফোনের <b>Google Text-to-Speech</b>-এ আরবি ভয়েস লাগে। সেটিংস → ভাষা → Arabic → ডাউনলোড চাপুন। সূরার আয়াতগুলো আসল ক্বারীর তিলাওয়াতে বাজে।</div>
        <div class="actions"><button class="btn alt" onclick="App.ttsTest()">🔊 পরীক্ষা করুন</button>
        <button class="btn alt" onclick="App.ttsSettings()">ভয়েস সেটিংস খুলুন</button></div></div>
      <div class="card"><button id="rst" class="btn danger" onclick="App.reset()">অগ্রগতি মুছে ফেলুন</button></div>
      <p class="muted small center">আরবি শিক্ষা · সংস্করণ ${ver}<br>ইন্টারনেট ছাড়াই চলে</p>`;
  };

  // ================= রেন্ডার =================
  const TABS = [['home', '🏠', 'পাঠ'], ['review', '🔁', 'রিভিউ'], ['dict', '🔎', 'অভিধান'], ['stats', '📊', 'অগ্রগতি'], ['settings', '⚙️', 'সেটিংস']];
  function render() {
    const c = cur(); c.after = null;
    const main = (V[c.name] || V.home)(c);
    const showNav = TABS.some((t) => t[0] === c.name);
    const due = showNav ? dueKeys().length : 0;
    $('#app').innerHTML = `<main class="${c.name}">${main}</main>` + (showNav ? `<nav class="tabs">${TABS.map(([t, i, l]) =>
      `<button class="${tab === t ? 'on' : ''}" onclick="App.setTab('${t}')"><span>${i}</span>${l}${t === 'review' && due ? `<em>${bn(due)}</em>` : ''}</button>`).join('')}</nav>` : '');
    if (c.after) c.after();
  }

  function syncReminder() { if (A && A.setReminder) { try { A.setReminder(!!S.remind.on, S.remind.h, S.remind.m || 0); } catch (e) {} } }

  // ================= অ্যাকশন =================
  const curQ = () => { const st = cur().st; return st.qs && st.qs[st.k]; };
  window.App = {
    back, setTab,
    open(id) { S.seen[id] = true; save(); go('unit', { id }); },
    openNext(id) { tab = 'home'; stack.length = 0; stack.push({ name: 'home', p: {}, st: {} }); App.open(id); },
    learn(id) { go('learn', { id }); },
    quiz(id) { go('quiz', { id }); },
    trace(id, i) { go('trace', { id, i }); },
    quizFromLearn() { const id = cur().p.id; stack.pop(); go('quiz', { id }); },
    step(d) { const c = cur(); const u = unitById(c.p.id); c.st.i = Math.max(0, Math.min(u.items.length - 1, c.st.i + d)); if (d > 0) addXp(1); render(); },
    say(uid, i) { const u = unitById(uid); speakItem(u, u.items[i]); },
    sayCur() { const c = cur(); const u = unitById(c.p.id); speakItem(u, u.items[c.st.i]); },
    sayWord() { const c = cur(); const u = unitById(c.p.id); sayAr(u.items[c.st.i].word.ar); },
    sayEx() { const c = cur(); const u = unitById(c.p.id); sayAr(u.items[c.st.i].ex.ar); },
    playAyah(i, done) {
      const u = unitById(cur().p.id), a = u.ayat[i];
      document.querySelectorAll('.aya').forEach((e) => e.classList.remove('on'));
      const el = document.getElementById('ln' + i); if (el) { el.classList.add('on'); el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
      Speech.ayah(a[2], a[0], () => { if (el) el.classList.remove('on'); if (done) done(); });
    },
    playAll() {
      const c = cur(), u = unitById(c.p.id), n = u.kind === 'surah' ? u.ayat.length : u.items.length;
      let i = 0;
      const stepF = () => {
        if (cur() !== c || i >= n) return;
        const k = i++;
        if (u.kind === 'surah') App.playAyah(k, () => setTimeout(stepF, 400));
        else {
          document.querySelectorAll('.bub').forEach((e) => e.classList.remove('on'));
          const el = document.getElementById('ln' + k); if (el) { el.classList.add('on'); el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
          sayAr(u.items[k].ar, () => { if (el) el.classList.remove('on'); setTimeout(stepF, 500); });
        }
      };
      stepF();
    },
    qSay() {
      const q = curQ(); if (!q) return;
      if (q.kind === 'mcq' && q.listen) sayAr(q.listen);
      else if (q.kind === 'spell') sayAr(q.it.ar);
      else if (q.kind === 'build') sayAr(q.src.ar);
    },
    qSayFull() {
      const q = curQ(); if (!q) return;
      if (q.kind === 'build') sayAr(q.src.ar);
      else if (q.it) sayAr(q.it.say || sayText(q.it));
    },
    pick(j) { const q = curQ(); if (!q || q.res != null) return; q.picked = j; settle(q, q.opts[j] === q.ans); },
    mPick(side, j) {
      const q = curQ(); if (!q || q.res != null || q.done.includes(j)) return;
      q.bad = null;
      if (!q.sel || q.sel[0] === side) { q.sel = [side, j]; if (side === 'a') sayAr(q.pairs[j].a); render(); return; }
      const other = q.sel[1]; q.sel = null;
      if (other === j) { q.done.push(j); beep(true); if (side === 'b') sayAr(q.pairs[j].a); }
      else { q.err++; q.wrongK = (q.wrongK || []).concat([q.pairs[j].key, q.pairs[other].key]); q.bad = side === 'a' ? { a: j, b: other } : { a: other, b: j }; beep(false); }
      if (q.done.length === q.pairs.length) settle(q, q.err <= 1, [...new Set(q.wrongK || [])]);
      else render();
    },
    tile(ti) { const q = curQ(); if (!q || q.res != null || q.picked.includes(ti)) return; q.picked.push(ti); render(); },
    unTile(j) { const q = curQ(); if (!q || q.res != null) return; q.picked.splice(j, 1); render(); },
    checkTiles() {
      const q = curQ(); if (!q || q.res != null || !q.picked.length) return;
      settle(q, q.picked.map((ti) => q.tiles[ti]).join(' ') === q.target.join(' '));
    },
    nextQ() { const st = cur().st; st.k++; render(); window.scrollTo(0, 0); },
    retry() { const c = cur(); c.st = {}; render(); },
    srsQuiz() { const keys = shuffle(dueKeys()).slice(0, 15); if (!keys.length) return toast('আজ রিভিউ বাকি নেই'); go('quiz', { keys, title: '🧠 স্মার্ট রিভিউ', match: keys.length >= 6 }); },
    reviewQuiz() { const keys = shuffle(Object.keys(S.mistakes).filter((k) => itemByKey(k))).slice(0, 12); go('quiz', { keys, title: 'ভুলের রিভিউ' }); },
    mixQuiz() {
      const keys = [];
      D.units.filter((u) => S.stars[u.id] > 0).forEach((u) => u.items.forEach((_, i) => keys.push(u.id + ':' + i)));
      go('quiz', { keys: shuffle(keys).slice(0, 12), title: '🎲 মিশ্র কুইজ', match: true });
    },
    levelTest(si) {
      if (!secDone(si)) return toast('এই স্তরের সব পাঠ শেষ করলে পরীক্ষা খুলবে 🔒');
      const keys = [];
      secUnits(si).forEach((u) => u.items.forEach((_, i) => keys.push(u.id + ':' + i)));
      go('quiz', { keys: shuffle(keys).slice(0, 15), title: '🏅 ' + D.sections[si].t.replace(/ · .*/, '') + ' পরীক্ষা', sec: si, match: true });
    },
    tClear() { if (!pad) return; pad.ug.clearRect(0, 0, pad.W, pad.W); pad.paint(); $('#tres').innerHTML = ''; },
    tCheck() {
      if (!pad) return;
      const r = scoreTrace();
      const stars = r.s >= 0.62 ? 3 : r.s >= 0.47 ? 2 : r.s >= 0.33 ? 1 : 0;
      const msg = !stars ? (r.cov < 0.3 ? 'পুরো হরফটা ঢেকে লিখুন' : 'দাগ হরফের বাইরে চলে গেছে') + ' — আবার চেষ্টা করুন' : stars === 3 ? 'চমৎকার লেখা! 🌟' : stars === 2 ? 'খুব ভালো! 👍' : 'হয়েছে, আরেকটু সুন্দর করুন';
      $('#tres').innerHTML = `<div class="card center"><span class="stars bigs">${starStr(stars)}</span><div>${msg}</div></div>`;
      beep(stars > 0);
      if (stars) { const k = pad.it.ar; if (stars > (S.traced[k] || 0)) S.traced[k] = stars; addXp(stars); }
    },
    tStep(d) { const c = cur(); const u = unitById(c.p.id); c.st.i = Math.max(0, Math.min(u.items.length - 1, c.st.i + d)); render(); },
    dq(v) { const c = cur(); c.st.q = v; const r = $('#dres'); if (r) r.innerHTML = dictRes(v.trim()); },
    rate(r) { S.rate = r; save(); render(); sayAr('بِسْمِ اللَّهِ'); },
    goal(g) { S.goal = g; save(); render(); },
    theme(t) { S.theme = t; save(); applyTheme(); render(); },
    toggleTr(v) { S.showTr = v; save(); },
    remind(on) { S.remind.on = on; save(); syncReminder(); toast(on ? 'রিমাইন্ডার চালু হলো ⏰' : 'রিমাইন্ডার বন্ধ'); },
    remindAt(hh) { S.remind.h = hh; S.remind.m = 0; save(); syncReminder(); if (S.remind.on) toast('সময় বদলানো হলো'); },
    ttsTest() { Speech.speak([{ t: 'السَّلَامُ عَلَيْكُمْ. أَلِف، بَاء، تَاء', l: 'ar' }, { t: 'আসসালামু আলাইকুম', l: 'bn' }]); },
    ttsSettings() { if (A && A.openTtsSettings) A.openTtsSettings(); else toast('শুধু Android অ্যাপে কাজ করে'); },
    reset() {
      const b = document.getElementById('rst');
      if (b && !b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'নিশ্চিত? সব তারা, XP মুছে যাবে — আবার চাপুন'; return; }
      Object.assign(S, { stars: {}, seen: {}, xp: 0, streak: { last: 0, n: 0, best: 0 }, mistakes: {}, srs: {}, hist: {}, badges: {}, ans: 0, ok: 0, traced: {} });
      save(); setTab('home'); toast('মুছে ফেলা হয়েছে');
    }
  };

  // সোয়াইপ করে কার্ড বদলানো
  let sx = null;
  document.addEventListener('touchstart', (e) => { if (cur().name === 'learn') sx = e.touches[0].clientX; }, { passive: true });
  document.addEventListener('touchend', (e) => {
    if (sx == null || cur().name !== 'learn') return;
    const dx = e.changedTouches[0].clientX - sx; sx = null;
    if (Math.abs(dx) < 60) return;
    const c = cur(), u = unitById(c.p.id);
    if (dx < 0 && c.st.i < u.items.length - 1) App.step(1);
    else if (dx > 0 && c.st.i > 0) App.step(-1);
  }, { passive: true });
  if (window.matchMedia) { try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { applyTheme(); render(); }); } catch (e) {} }
  // Android অ্যাপ আবার সামনে এলে (থিম/দিন বদলে থাকতে পারে)
  window.onResumeApp = () => { applyTheme(); if (TABS.some((t) => t[0] === cur().name)) render(); };

  syncReminder();
  render();
})();
