/* আরবি শিক্ষা — অ্যাপের সব স্ক্রিন */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const KEY = 'arabi_shikkha_v1';

  // ---------- অবস্থা (ফোনেই সেভ থাকে) ----------
  const S = Object.assign({
    stars: {}, seen: {}, xp: 0, streak: { last: '', n: 0 }, mistakes: {},
    rate: 0.8, showTr: true, goal: 30, today: { d: '', xp: 0 }
  }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })());
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
  const todayStr = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  function addXp(n) {
    const t = todayStr();
    if (S.today.d !== t) S.today = { d: t, xp: 0 };
    S.today.xp += n; S.xp += n;
    if (S.streak.last !== t) {
      const y = new Date(); y.setDate(y.getDate() - 1);
      const ys = y.getFullYear() + '-' + (y.getMonth() + 1) + '-' + y.getDate();
      S.streak.n = S.streak.last === ys ? S.streak.n + 1 : 1;
      S.streak.last = t;
    }
    save();
  }
  const todayXp = () => (S.today.d === todayStr() ? S.today.xp : 0);
  const streakNow = () => {
    const y = new Date(); y.setDate(y.getDate() - 1);
    const ys = y.getFullYear() + '-' + (y.getMonth() + 1) + '-' + y.getDate();
    return (S.streak.last === todayStr() || S.streak.last === ys) ? S.streak.n : 0;
  };

  const bn = D.toBn;
  const unitById = (id) => D.units.find((u) => u.id === id);
  const itemByKey = (k) => { const [u, i] = k.split(':'); const un = unitById(u); return un ? { u: un, i: +i, it: un.items[+i] } : null; };

  // ---------- উচ্চারণ ----------
  let arVoiceWeb = null;
  function pickWebVoice() {
    if (!window.speechSynthesis) return;
    const vs = speechSynthesis.getVoices();
    arVoiceWeb = vs.find((v) => /^ar/i.test(v.lang)) || null;
  }
  if (window.speechSynthesis) { pickWebVoice(); speechSynthesis.onvoiceschanged = pickWebVoice; }
  let sid = 0; const doneCbs = {};
  window.onTtsDone = (id) => { const f = doneCbs[id]; delete doneCbs[id]; if (f) f(); };
  window.onTtsReady = () => { if (cur() && cur().name === 'home') render(); };
  const Speech = {
    canAr() {
      if (window.Android && Android.langStatus) { try { return Android.langStatus('ar') === 1; } catch (e) { return false; } }
      return !!arVoiceWeb;
    },
    speak(items, done) {
      const id = 's' + (++sid);
      if (done) doneCbs[id] = done;
      if (window.Android && Android.speak) { Android.speak(JSON.stringify({ id, rate: S.rate, items })); return; }
      if (!window.speechSynthesis) { if (done) done(); return; }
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
    stop() { if (window.Android && Android.stop) Android.stop(); else if (window.speechSynthesis) speechSynthesis.cancel(); }
  };
  const sayText = (it) => (it.say || it.ar).replace(/\s*\/\s*/g, '، ');
  const sayAr = (t, done) => Speech.speak([{ t, l: 'ar' }], done);

  // ছোট আওয়াজ (সঠিক/ভুল)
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
  const stack = [{ name: 'home', st: {} }];
  let tab = 'home';
  const cur = () => stack[stack.length - 1];
  function go(name, p) { Speech.stop(); stack.push({ name, p: p || {}, st: {} }); render(); window.scrollTo(0, 0); }
  function back() { Speech.stop(); if (stack.length > 1) { stack.pop(); render(); return true; } if (tab !== 'home') { setTab('home'); return true; } return false; }
  window.appBack = back;
  function setTab(t) { Speech.stop(); tab = t; stack.length = 0; stack.push({ name: t, p: {}, st: {} }); render(); window.scrollTo(0, 0); }

  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => (t.hidden = true), 1800); }
  function confetti() {
    const fx = $('#fx'); fx.innerHTML = '';
    const c = ['#f4b400', '#0f6e5a', '#e8505b', '#4a90e2', '#9b59b6'];
    for (let i = 0; i < 40; i++) {
      const s = document.createElement('i');
      s.style.left = Math.random() * 100 + '%'; s.style.background = c[i % c.length];
      s.style.animationDelay = Math.random() * 0.4 + 's'; s.style.transform = 'rotate(' + Math.random() * 360 + 'deg)';
      fx.appendChild(s);
    }
    setTimeout(() => (fx.innerHTML = ''), 2200);
  }

  const starStr = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const ar = (t, cls) => `<span class="ar ${cls || ''}" dir="rtl" lang="ar">${t}</span>`;
  const trLine = (t) => (S.showTr ? `<div class="tr">${t}</div>` : '');

  function nextUnit() { return D.units.find((u) => !(S.stars[u.id] > 0)) || null; }
  function doneCount() { return D.units.filter((u) => S.stars[u.id] > 0).length; }

  // ---------- স্ক্রিনগুলো ----------
  const V = {};

  V.home = () => {
    const nu = nextUnit(), dc = doneCount(), tot = D.units.length;
    const gx = Math.min(100, Math.round(todayXp() / S.goal * 100));
    let h = `<header class="top"><div class="brand">${ar('تَعَلَّمِ الْعَرَبِيَّةَ', 'brand-ar')}<div>আরবি শিক্ষা</div></div>
      <div class="chips"><span class="chip" title="টানা দিন">🔥 ${bn(streakNow())}</span><span class="chip">⭐ ${bn(S.xp)}</span></div></header>
      <section class="goal card"><div class="row"><b>আজকের লক্ষ্য</b><span>${bn(todayXp())} / ${bn(S.goal)} XP</span></div>
      <div class="bar"><i style="width:${gx}%"></i></div>
      <div class="muted small">মোট অগ্রগতি: ${bn(dc)} / ${bn(tot)} পাঠ সম্পন্ন</div></section>`;
    if (nu) h += `<button class="cont card" onclick="App.open('${nu.id}')"><span class="cicon">${ar(nu.icon)}</span>
      <span><small>${dc ? 'চালিয়ে যান' : 'এখান থেকে শুরু করুন'}</small><b>${nu.title}</b><span class="muted small">${nu.sub}</span></span><span class="go">▶</span></button>`;
    else h += `<div class="card done-all">🎉 মাশাআল্লাহ! সব পাঠ শেষ। রিভিউ করে মজবুত করুন।</div>`;
    if (!Speech.canAr()) h += `<div class="card warn">🔇 আরবি উচ্চারণের ভয়েস পাওয়া যায়নি। <button class="link" onclick="App.setTab('settings')">ঠিক করুন</button></div>`;
    D.sections.forEach((s, si) => {
      h += `<h2 class="sec">${s.t}<small>${s.d}</small></h2><div class="grid">`;
      D.units.filter((u) => u.sec === si).forEach((u) => {
        const st = S.stars[u.id] || 0;
        h += `<button class="tile ${st ? 'ok' : ''} ${nu && nu.id === u.id ? 'next' : ''}" onclick="App.open('${u.id}')">
          <span class="ticon">${/^[؀-ۿ]/.test(u.icon) ? ar(u.icon) : u.icon}</span><b>${u.title}</b>
          <span class="tsub">${u.sub}</span><span class="stars">${starStr(st)}</span></button>`;
      });
      h += '</div>';
    });
    return h;
  };

  V.unit = (c) => {
    const u = unitById(c.p.id), st = S.stars[u.id] || 0;
    let h = bar(u.title);
    h += `<div class="card intro"><div class="uhead"><span class="bigicon">${/^[؀-ۿ]/.test(u.icon) ? ar(u.icon) : u.icon}</span>
      <div><b>${u.title}</b><div class="muted">${bn(u.items.length)}টি ${u.kind === 'letter' ? 'হরফ' : u.kind === 'phrase' ? 'বাক্য' : 'শব্দ'} · ${starStr(st)}</div></div></div>
      <p>${u.intro}</p></div>
      <div class="actions"><button class="btn big" onclick="App.learn('${u.id}')">📘 শিখুন</button>
      <button class="btn big alt" onclick="App.quiz('${u.id}')">📝 কুইজ দিন</button></div>
      <h3 class="sub">সব ${u.kind === 'letter' ? 'হরফ' : 'শব্দ'} এক নজরে</h3><div class="list">`;
    u.items.forEach((it, i) => {
      h += `<button class="li" onclick="App.say('${u.id}',${i})"><span class="lar">${ar(u.kind === 'number' ? it.num + ' · ' + it.ar : it.ar)}</span>
        <span class="lbn">${u.kind === 'letter' ? `<b>${it.name}</b> · ${it.sound}` : it.bn}${S.showTr && u.kind !== 'letter' ? `<small>${it.tr}</small>` : ''}</span><span class="spk">🔊</span></button>`;
    });
    return h + '</div>';
  };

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
        ${it.note ? `<p class="note">💡 ${it.note}</p>` : ''}</div>`;
    }
    return `<div class="lcard"><button class="speak" onclick="App.sayCur()">🔊</button>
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

  function speakItem(u, it) {
    if (u.kind === 'letter') Speech.speak([{ t: it.say, l: 'ar' }]);
    else sayAr(sayText(it));
  }

  // ---------- কুইজ ----------
  function makeQ(u, i, pool) {
    const it = u.items[i], canL = Speech.canAr();
    const others = (pool || u.items).filter((x) => x !== it);
    let extra = others.length < 3 ? D.units.filter((x) => x.kind === u.kind && x !== u).flatMap((x) => x.items) : [];
    const dis = (f) => {
      const seen = new Set([f(it)]); const out = [];
      shuffle(others.concat(shuffle(extra))).forEach((x) => { const v = f(x); if (!seen.has(v) && out.length < 3) { seen.add(v); out.push(v); } });
      return out;
    };
    let types;
    if (u.kind === 'letter') types = ['l2name', 'name2l', 'word'].concat(canL ? ['listenL'] : []);
    else if (u.kind === 'number') types = ['a2b', 'b2a', 'num'].concat(canL ? ['listen'] : []);
    else types = ['a2b', 'b2a'].concat(canL ? ['listen'] : []);
    const t = types[Math.floor(Math.random() * types.length)];
    const q = { key: u.id + ':' + i, t, it };
    const mk = (ans, f) => { q.ans = ans; q.opts = shuffle([ans].concat(dis(f))); };
    switch (t) {
      case 'l2name': q.prompt = 'এই হরফের নাম কী?'; q.show = ar(it.ar, 'huge'); q.optAr = false; mk(it.name, (x) => x.name); break;
      case 'name2l': q.prompt = `“${it.name}” (${it.sound}) কোনটি?`; q.optAr = true; mk(it.ar, (x) => x.ar); break;
      case 'listenL': q.prompt = 'শুনুন, কোন হরফ বলা হলো?'; q.listen = it.say; q.optAr = true; mk(it.ar, (x) => x.ar); break;
      case 'word': q.prompt = 'এই শব্দের অর্থ কী?'; q.show = ar(it.word.ar, 'big') + trLine(it.word.tr); q.optAr = false; mk(it.word.bn, (x) => x.word.bn); break;
      case 'a2b': q.prompt = 'অর্থ কী?'; q.show = ar(it.ar, it.ar.length > 16 ? 'mid' : 'big') + trLine(it.tr); q.listenAfter = sayText(it); q.optAr = false; mk(it.bn, (x) => x.bn); break;
      case 'b2a': q.prompt = `“${it.bn}” — আরবিতে কোনটি?`; q.optAr = true; mk(it.ar, (x) => x.ar); break;
      case 'listen': q.prompt = 'শুনুন, কোনটি বলা হলো?'; q.listen = sayText(it); q.optAr = true; mk(it.ar, (x) => x.ar); break;
      case 'num': q.prompt = 'এই সংখ্যাটা কত?'; q.show = `<div class="num">${ar(it.num)}</div>`; q.optAr = false; mk(it.bn, (x) => x.bn); break;
    }
    return q;
  }

  function buildQuiz(unitIds, review) {
    const qs = [];
    if (review) {
      review.forEach((k) => { const r = itemByKey(k); if (r) qs.push(makeQ(r.u, r.i)); });
      return qs;
    }
    const u = unitById(unitIds[0]);
    const n = Math.min(10, Math.max(6, u.items.length));
    let idx = shuffle(u.items.map((_, i) => i));
    while (idx.length < n) idx = idx.concat(shuffle(u.items.map((_, i) => i)));
    idx.slice(0, n).forEach((i) => qs.push(makeQ(u, i)));
    return qs;
  }

  V.quiz = (c) => {
    const st = c.st;
    if (!st.qs) { st.qs = buildQuiz([c.p.id], c.p.review); st.k = 0; st.right = 0; st.wrong = []; }
    if (st.k >= st.qs.length) return quizEnd(c);
    const q = st.qs[st.k];
    c.after = () => { if (q.listen) setTimeout(() => sayAr(q.listen), 250); };
    const title = c.p.review ? 'রিভিউ' : unitById(c.p.id).title;
    let h = bar(title, `${bn(st.k + 1)}/${bn(st.qs.length)}`) +
      `<div class="bar thin"><i style="width:${st.k / st.qs.length * 100}%"></i></div>
      <div class="qcard"><div class="qp">${q.prompt}</div>
      ${q.show ? `<div class="qshow">${q.show}</div>` : ''}
      ${q.listen ? `<button class="bigspk" onclick="App.qSay()">🔊<small>আবার শুনুন</small></button>` : ''}</div><div class="opts ${q.optAr ? 'arop' : ''}">`;
    q.opts.forEach((o, j) => {
      let cls = '';
      if (st.picked != null) { if (o === q.ans) cls = 'right'; else if (j === st.picked) cls = 'wrong'; }
      h += `<button class="opt ${cls}" ${st.picked != null ? 'disabled' : ''} onclick="App.pick(${j})">${q.optAr ? ar(o) : o}</button>`;
    });
    h += '</div>';
    if (st.picked != null) {
      const ok = q.opts[st.picked] === q.ans, it = q.it;
      const full = it.name ? `${ar(it.ar, 'mid')} <b>${it.name}</b> — ${it.sound}` : `${ar(it.ar, 'mid')} <b>${it.tr}</b> = ${it.bn}`;
      h += `<div class="fb ${ok ? 'good' : 'bad'}"><div><b>${ok ? '✅ সঠিক! মাশাআল্লাহ' : '❌ ভুল হয়েছে'}</b></div>
        <div class="fbx">${full} <button class="spk2" onclick="App.qSayFull()">🔊</button></div>
        <button class="btn" onclick="App.nextQ()">${st.k + 1 >= st.qs.length ? 'ফলাফল দেখুন' : 'পরের প্রশ্ন ▶'}</button></div>`;
    }
    return h;
  };

  function quizEnd(c) {
    const st = c.st, n = st.qs.length, pct = st.right / n;
    const stars = pct >= 0.9 ? 3 : pct >= 0.7 ? 2 : pct >= 0.5 ? 1 : 0;
    if (!st.saved) {
      st.saved = true;
      addXp(st.right * 2 + (stars ? 5 : 0));
      if (!c.p.review) {
        if (stars > (S.stars[c.p.id] || 0)) S.stars[c.p.id] = stars;
        save();
      }
      if (stars >= 2) setTimeout(confetti, 50);
    }
    const msg = stars === 3 ? 'অসাধারণ! 🌟' : stars === 2 ? 'খুব ভালো! 👍' : stars === 1 ? 'পাস করেছেন, আরেকটু চর্চা করুন' : 'আবার চেষ্টা করুন — শেখার কার্ডগুলো দেখে নিন';
    const nu = nextUnit();
    let h = bar('ফলাফল') + `<div class="card result"><div class="rstars">${starStr(stars)}</div>
      <div class="rscore">${bn(st.right)} / ${bn(n)}</div><div>${msg}</div>
      <div class="muted">+${bn(st.right * 2 + (stars ? 5 : 0))} XP</div></div>`;
    if (st.wrong.length) {
      h += `<h3 class="sub">যেগুলো ভুল হয়েছে</h3><div class="list">`;
      st.wrong.forEach((k) => { const r = itemByKey(k); if (!r) return; const it = r.it;
        h += `<button class="li" onclick="App.say('${r.u.id}',${r.i})"><span class="lar">${ar(it.ar)}</span><span class="lbn">${it.name ? it.name + ' · ' + it.sound : it.bn}<small>${it.name ? '' : it.tr}</small></span><span class="spk">🔊</span></button>`; });
      h += '</div>';
    }
    h += `<div class="actions"><button class="btn alt" onclick="App.retry()">🔁 আবার দিন</button>`;
    if (!c.p.review && stars && nu) h += `<button class="btn" onclick="App.openNext('${nu.id}')">পরের পাঠ ▶</button>`;
    else h += `<button class="btn" onclick="App.setTab('home')">🏠 হোম</button>`;
    return h + '</div>';
  }

  V.review = () => {
    const keys = Object.keys(S.mistakes).filter((k) => itemByKey(k));
    let h = `<header class="top"><div class="brand"><div>🔁 রিভিউ</div></div></header>
      <div class="card"><p>যে শব্দগুলো কুইজে ভুল হয়েছে, সেগুলো এখানে জমা থাকে। রিভিউতে সঠিক হলে তালিকা থেকে সরে যায়।</p>
      <div class="actions"><button class="btn big" ${keys.length ? '' : 'disabled'} onclick="App.reviewQuiz()">📝 ভুলগুলো অনুশীলন (${bn(keys.length)})</button>
      <button class="btn big alt" ${doneCount() ? '' : 'disabled'} onclick="App.mixQuiz()">🎲 শেখা পাঠ থেকে মিশ্র কুইজ</button></div></div>`;
    if (keys.length) {
      h += `<h3 class="sub">ভুলের তালিকা</h3><div class="list">`;
      keys.sort((a, b) => S.mistakes[b] - S.mistakes[a]).forEach((k) => { const r = itemByKey(k), it = r.it;
        h += `<button class="li" onclick="App.say('${r.u.id}',${r.i})"><span class="lar">${ar(it.ar)}</span><span class="lbn">${it.name ? it.name + ' · ' + it.sound : it.bn}<small>${r.u.title} · ${bn(S.mistakes[k])} বার ভুল</small></span><span class="spk">🔊</span></button>`; });
      h += '</div>';
    } else h += `<div class="empty">✨ কোনো ভুল জমা নেই</div>`;
    return h;
  };

  V.dict = (c) => {
    const q = (c.st.q || '').trim();
    let h = `<header class="top"><div class="brand"><div>🔎 অভিধান</div></div></header>
      <input id="dq" class="search" placeholder="বাংলা, আরবি বা উচ্চারণ লিখুন…" value="${q.replace(/"/g, '&quot;')}" oninput="App.dq(this.value)">
      <div class="list" id="dres">${dictRes(q)}</div>`;
    c.after = () => { const i = $('#dq'); if (i && c.st.focus) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } };
    return h;
  };
  const strip = (s) => s.replace(/[ً-ٰٟـ]/g, '').replace(/[أإآ]/g, 'ا');
  function dictRes(q) {
    const all = [];
    D.units.forEach((u) => u.items.forEach((it, i) => all.push({ u, i, it })));
    const qs = strip(q.toLowerCase());
    const res = q ? all.filter(({ it }) => (it.bn + ' ' + it.tr + ' ' + (it.name || '')).toLowerCase().includes(q.toLowerCase()) || strip(it.ar).includes(qs)) : all;
    if (!res.length) return '<div class="empty">কিছু পাওয়া যায়নি</div>';
    return res.slice(0, 120).map(({ u, i, it }) => `<button class="li" onclick="App.say('${u.id}',${i})"><span class="lar">${ar(it.ar)}</span>
      <span class="lbn">${it.name ? it.name + ' · ' + it.sound : it.bn}<small>${it.name ? u.title : it.tr + ' · ' + u.title}</small></span><span class="spk">🔊</span></button>`).join('') +
      (res.length > 120 ? `<div class="empty">আরও ${bn(res.length - 120)}টি… খুঁজে দেখুন</div>` : '');
  }

  V.settings = () => {
    const st = window.Android && Android.langStatus ? Android.langStatus('ar') : (arVoiceWeb ? 1 : -1);
    const stMsg = st === 1 ? '✅ আরবি ভয়েস আছে' : st === 0 ? '⚠️ আরবি ভয়েস ডাউনলোড করা হয়নি' : st === -2 ? '⏳ ভয়েস চালু হচ্ছে…' : '❌ আরবি ভয়েস পাওয়া যায়নি';
    const ver = window.Android && Android.appVersion ? Android.appVersion() : 'web';
    return `<header class="top"><div class="brand"><div>⚙️ সেটিংস</div></div></header>
      <div class="card"><b>উচ্চারণের গতি</b><div class="seg">
        ${[[0.6, 'ধীরে'], [0.8, 'স্বাভাবিক'], [1.0, 'দ্রুত']].map(([r, l]) => `<button class="${S.rate === r ? 'on' : ''}" onclick="App.rate(${r})">${l}</button>`).join('')}</div></div>
      <div class="card"><label class="sw"><input type="checkbox" ${S.showTr ? 'checked' : ''} onchange="App.toggleTr(this.checked)"> বাংলা উচ্চারণ দেখাও</label>
        <div class="muted small">আরবি পড়া শিখে গেলে এটা বন্ধ করে নিজে পড়ার চেষ্টা করুন।</div></div>
      <div class="card"><b>দৈনিক লক্ষ্য</b><div class="seg">
        ${[[20, 'সহজ'], [30, 'মাঝারি'], [50, 'কঠিন']].map(([g, l]) => `<button class="${S.goal === g ? 'on' : ''}" onclick="App.goal(${g})">${l} · ${bn(g)}</button>`).join('')}</div></div>
      <div class="card"><b>আরবি উচ্চারণ (ভয়েস)</b><div>${stMsg}</div>
        <div class="muted small">শব্দ শোনার জন্য ফোনের <b>Google Text-to-Speech</b>-এ আরবি ভয়েস লাগে। সেটিংস → ভাষা → Arabic → ডাউনলোড চাপুন।</div>
        <div class="actions"><button class="btn alt" onclick="App.ttsTest()">🔊 পরীক্ষা করুন</button>
        <button class="btn alt" onclick="App.ttsSettings()">ভয়েস সেটিংস খুলুন</button></div></div>
      <div class="card"><button id="rst" class="btn danger" onclick="App.reset()">অগ্রগতি মুছে ফেলুন</button></div>
      <p class="muted small center">আরবি শিক্ষা · সংস্করণ ${ver}<br>ইন্টারনেট ছাড়াই চলে</p>`;
  };

  // ---------- রেন্ডার ----------
  function render() {
    const c = cur(); c.after = null;
    const main = (V[c.name] || V.home)(c);
    const showNav = ['home', 'review', 'dict', 'settings'].includes(c.name);
    $('#app').innerHTML = `<main class="${c.name}">${main}</main>` + (showNav ? `<nav class="tabs">
      ${[['home', '🏠', 'পাঠ'], ['review', '🔁', 'রিভিউ'], ['dict', '🔎', 'অভিধান'], ['settings', '⚙️', 'সেটিংস']].map(([t, i, l]) =>
        `<button class="${tab === t ? 'on' : ''}" onclick="App.setTab('${t}')"><span>${i}</span>${l}</button>`).join('')}</nav>` : '');
    if (c.after) c.after();
  }

  // ---------- অ্যাকশন ----------
  window.App = {
    back, setTab,
    open(id) { S.seen[id] = true; save(); go('unit', { id }); },
    openNext(id) { stack.length = 1; tab = 'home'; stack[0] = { name: 'home', p: {}, st: {} }; App.open(id); },
    learn(id) { go('learn', { id }); },
    quiz(id) { go('quiz', { id }); },
    quizFromLearn() { const id = cur().p.id; stack.pop(); go('quiz', { id }); },
    step(d) { const c = cur(); const u = unitById(c.p.id); c.st.i = Math.max(0, Math.min(u.items.length - 1, c.st.i + d)); if (d > 0) addXp(1); render(); },
    say(uid, i) { const u = unitById(uid); speakItem(u, u.items[i]); },
    sayCur() { const c = cur(); const u = unitById(c.p.id); speakItem(u, u.items[c.st.i]); },
    sayWord() { const c = cur(); const u = unitById(c.p.id); sayAr(u.items[c.st.i].word.ar); },
    sayEx() { const c = cur(); const u = unitById(c.p.id); sayAr(u.items[c.st.i].ex.ar); },
    qSay() { const st = cur().st; const q = st.qs[st.k]; if (q.listen) sayAr(q.listen); },
    qSayFull() { const st = cur().st; const q = st.qs && st.qs[st.k]; if (!q) return; sayAr(q.it.say || sayText(q.it)); },
    pick(j) {
      const st = cur().st; if (st.picked != null) return;
      const q = st.qs[st.k]; st.picked = j;
      const ok = q.opts[j] === q.ans; beep(ok);
      if (ok) { st.right++; if (S.mistakes[q.key]) { delete S.mistakes[q.key]; } }
      else { st.wrong.push(q.key); S.mistakes[q.key] = (S.mistakes[q.key] || 0) + 1; }
      save(); render();
      if (q.t !== 'listen' && q.t !== 'listenL') { const k = st.k; setTimeout(() => { if (cur().st === st && st.k === k) App.qSayFull(); }, 200); }
    },
    nextQ() { const st = cur().st; st.k++; st.picked = null; render(); window.scrollTo(0, 0); },
    retry() { const c = cur(); c.st = {}; render(); },
    reviewQuiz() { const keys = shuffle(Object.keys(S.mistakes).filter((k) => itemByKey(k))).slice(0, 12); go('quiz', { review: keys }); },
    mixQuiz() {
      const keys = [];
      D.units.filter((u) => S.stars[u.id] > 0).forEach((u) => u.items.forEach((_, i) => keys.push(u.id + ':' + i)));
      go('quiz', { review: shuffle(keys).slice(0, 12) });
    },
    dq(v) { const c = cur(); c.st.q = v; const r = $('#dres'); if (r) r.innerHTML = dictRes(v.trim()); },
    rate(r) { S.rate = r; save(); render(); sayAr('بِسْمِ اللَّهِ'); },
    goal(g) { S.goal = g; save(); render(); },
    toggleTr(v) { S.showTr = v; save(); },
    ttsTest() { Speech.speak([{ t: 'السَّلَامُ عَلَيْكُمْ. أَلِف، بَاء، تَاء', l: 'ar' }, { t: 'আসসালামু আলাইকুম', l: 'bn' }]); },
    ttsSettings() { if (window.Android && Android.openTtsSettings) Android.openTtsSettings(); else toast('শুধু Android অ্যাপে কাজ করে'); },
    reset() {
      const b = document.getElementById('rst');
      if (b && !b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'নিশ্চিত? সব তারা, XP মুছে যাবে — আবার চাপুন'; return; }
      Object.assign(S, { stars: {}, seen: {}, xp: 0, streak: { last: '', n: 0 }, mistakes: {}, today: { d: '', xp: 0 } });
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

  render();
})();
