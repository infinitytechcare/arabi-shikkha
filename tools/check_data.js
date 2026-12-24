// কনটেন্ট যাচাই: প্রতিটি পাঠের আরবি/অর্থ ইউনিক কি না, ফাঁকা ঘর আছে কি না
const fs = require('fs'), vm = require('vm');
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(__dirname + '/../app/src/main/assets/www/data.js', 'utf8'), ctx);
const D = ctx.window.D; let bad = 0;
const err = (m) => { console.error('✗ ' + m); bad++; };
if (D.letters.length !== 28) err('হরফ ২৮টি নয়: ' + D.letters.length);
const ids = new Set();
D.units.forEach((u) => {
  if (ids.has(u.id)) err('ডুপ্লিকেট পাঠ id ' + u.id); ids.add(u.id);
  if (!D.sections[u.sec]) err(u.id + ': স্তর নেই');
  if (u.items.length < 4) err(u.id + ': কুইজের জন্য অন্তত ৪টি আইটেম লাগে');
  const a = new Set(), b = new Set();
  u.items.forEach((it, i) => {
    ['ar', 'tr', 'bn'].forEach((k) => { if (!it[k] || !String(it[k]).trim()) err(`${u.id}[${i}] ${k} ফাঁকা`); });
    if (!/[؀-ۿ]/.test(it.ar)) err(`${u.id}[${i}] আরবি নয়: ${it.ar}`);
    if (a.has(it.ar)) err(`${u.id}: একই আরবি দুবার ${it.ar}`); a.add(it.ar);
    if (b.has(it.bn)) err(`${u.id}: একই অর্থ দুবার ${it.bn}`); b.add(it.bn);
    if (u.kind === 'number' && !it.num) err(`${u.id}[${i}] অঙ্ক নেই`);
    if (u.kind === 'letter' && !(it.word && it.word.ar && it.say)) err(`${u.id}[${i}] উদাহরণ/উচ্চারণ নেই`);
    if (it.ex && !(it.ex.ar && it.ex.bn)) err(`${u.id}[${i}] উদাহরণ অসম্পূর্ণ`);
    if (u.kind === 'dialog' && !(u.people && u.people[it.who])) err(`${u.id}[${i}] বক্তা নেই`);
  });
  if (u.kind === 'surah') {
    if (!u.ayat || !u.ayat.length) err(u.id + ': আয়াত নেই');
    else u.ayat.forEach((a, j) => { if (!(a[0] && a[1] && /^\d{6}$/.test(a[2]))) err(`${u.id} আয়াত ${j + 1} অসম্পূর্ণ`); });
  }
});
const n = D.units.reduce((s, u) => s + u.items.length, 0);
if (bad) { console.error(bad + 'টি সমস্যা'); process.exit(1); }
console.log(`✓ ${D.units.length}টি পাঠ, ${n}টি আইটেম — সব ঠিক আছে`);
