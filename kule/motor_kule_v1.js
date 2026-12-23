/* motor_kule_v1.js — Sabit Kulesi Denetçisi motoru · Constant-tower auditor engine
 * Mehmet Akif Oltulu, 2026. Tüm hakları saklıdır. PolyForm Noncommercial 1.0.0
 *
 * Soru: '... <= 2^a * M' biçimindeki bir sınır, aslında EN KÜÇÜK hangi sabiti taşır?
 *   1) Kapanış adımını ve onu besleyen adımın sol tarafını al.
 *   2) İki tarafta BİREBİR aynı görünen parantezli öbekleri tek bir atoma soyutla;
 *      yalnız solda olanı aç. (Ortak görünen şey ortak çarpandır.)
 *   3) İkisini de atomlar üzerinde polinom olarak ayrıştır, sol'u M'ye böl.
 *   4) Bölümdeki her üs <= 0 olduğundan en küçük atom değeri bağlayıcıdır:
 *      C_tight = sol/M'nin atom tabanlarındaki değeri, tam kesirle.
 *   5) a_min = C_tight'ı taşıyan en küçük ikinin kuvveti.
 * Bütün aritmetik BigInt kesirdir; yuvarlama ve kayan nokta yoktur.
 *
 * Q kesir sınıfı motor_kok_v1.1'den aynen alınmıştır (aynı yazar).
 */
(function (kule) {
'use strict';
const SURUM = 'motor_kule_v1.0';

// ------------------------------------------------------------------ BigInt kesir (motor_kok_v1.1'den)
function babs(a) { return a < 0n ? -a : a; }
function bgcd(a, b) { a = babs(a); b = babs(b); while (b) { const t = a % b; a = b; b = t; } return a; }
class Q {
  constructor(n, d) {
    if (d === undefined) d = 1n;
    if (d === 0n) throw new Error('sifira bolme');
    if (d < 0n) { n = -n; d = -d; }
    if (n === 0n) { this.n = 0n; this.d = 1n; return; }
    const g = bgcd(n, d);
    this.n = g === 1n ? n : n / g; this.d = g === 1n ? d : d / g;
  }
  static of(x) { return x instanceof Q ? x : (typeof x === 'bigint' ? new Q(x, 1n) : Q.parse(String(x))); }
  static parse(s) {
    s = String(s).trim().replace(/[\u2212\u2013]/g, '-');
    let m = s.match(/^([+-]?\d+)\s*\/\s*(\d+)$/);
    if (m) return new Q(BigInt(m[1]), BigInt(m[2]));
    m = s.match(/^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/);
    if (!m || (m[2] === '' && (m[3] === undefined || m[3] === ''))) throw new Error('sayi okunamadi: ' + s);
    const isaret = m[1] === '-' ? -1n : 1n;
    const tam = m[2] || '0', kes = m[3] || '';
    let n = BigInt(tam + kes) * isaret, d = 10n ** BigInt(kes.length);
    const us = m[4] ? parseInt(m[4], 10) : 0;
    if (Math.abs(us) > 4000) throw new Error('us cok buyuk');
    if (us > 0) n *= 10n ** BigInt(us); else if (us < 0) d *= 10n ** BigInt(-us);
    return new Q(n, d);
  }
  add(b) { return new Q(this.n * b.d + b.n * this.d, this.d * b.d); }
  sub(b) { return new Q(this.n * b.d - b.n * this.d, this.d * b.d); }
  mul(b) { return new Q(this.n * b.n, this.d * b.d); }
  div(b) { if (b.n === 0n) throw new Error('sifira bolme'); return new Q(this.n * b.d, this.d * b.n); }
  neg() { return new Q(-this.n, this.d); }
  sign() { return this.n > 0n ? 1 : (this.n < 0n ? -1 : 0); }
  isZero() { return this.n === 0n; }
  eq(b) { return this.n === b.n && this.d === b.d; }
  cmp(b) { const x = this.n * b.d - b.n * this.d; return x > 0n ? 1 : (x < 0n ? -1 : 0); }
  pow(k) { let r = Q.one, b = this; if (k < 0) { b = Q.one.div(b); k = -k; } while (k > 0) { if (k & 1) r = r.mul(b); b = b.mul(b); k >>= 1; } return r; }
  toString() { return this.d === 1n ? this.n.toString() : this.n.toString() + '/' + this.d.toString(); }
  // yaklaşık ondalık gösterim (yalnız ekran için): basamak anlamlı hane, bilimsel biçim
  ondalik(basamak) {
    if (basamak === undefined) basamak = 12;
    if (this.n === 0n) return '0';
    const isaret = this.n < 0n ? '−' : '';
    const n = babs(this.n), d = this.d;
    // üs: 10^e <= n/d < 10^(e+1)
    let e = n.toString().length - d.toString().length;
    const ust = (x) => (x >= 0 ? 10n ** BigInt(x) : 1n);
    const kiyas = (ee) => (ee >= 0 ? n >= d * ust(ee) : n * ust(-ee) >= d);
    if (!kiyas(e)) e -= 1;
    // anlamlı haneler: floor(n/d · 10^(basamak−1−e)) yuvarlanmış
    const k = basamak - 1 - e;
    let pay = n, payda = d;
    if (k >= 0) pay *= 10n ** BigInt(k); else payda *= 10n ** BigInt(-k);
    let q = pay / payda; const r = pay % payda;
    if (2n * r >= payda) q += 1n;
    let s = q.toString();
    if (s.length > basamak) { s = s.slice(0, basamak); e += 1; }
    const kes = (t) => (t.includes('.') ? t.replace(/0+$/, '').replace(/\.$/, '') : t);
    if (e >= -4 && e <= 6) { // düz gösterim
      let duz;
      if (e >= 0) duz = (e + 1 >= s.length) ? s + '0'.repeat(e + 1 - s.length) : s.slice(0, e + 1) + '.' + s.slice(e + 1);
      else duz = '0.' + '0'.repeat(-e - 1) + s;
      return isaret + kes(duz);
    }
    const govde = s.length > 1 ? s[0] + '.' + s.slice(1) : s;
    return isaret + kes(govde) + '×10^' + e;
  }
}
Q.zero = new Q(0n, 1n); Q.one = new Q(1n, 1n);
Q.int = (k) => new Q(BigInt(k), 1n);
Q.ham = (n, d) => { const x = Object.create(Q.prototype); x.n = n; x.d = d; return x; }; // ebobsuz kurucu (d > 0); indirgenmiş olduğu bilinmiyorsa yalnız gösterim için

// ------------------------------------------------------------------ ayrıştırıcı
const ATOM = /^(?:\u221a)?[^\W\d][\w.'!\u2080-\u2089\u0370-\u03ff]*/u;
class Kapsam extends Error {}

function bol(metin) {
  let i = 0; const n = metin.length, cik = [];
  while (i < n) {
    const c = metin[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c >= '0' && c <= '9') { let j = i; while (j < n && metin[j] >= '0' && metin[j] <= '9') j++;
      cik.push(['sayi', BigInt(metin.slice(i, j))]); i = j; continue; }
    if ('+*^()'.includes(c)) { cik.push([c, c]); i++; continue; }
    const m = ATOM.exec(metin.slice(i));
    if (m) { cik.push(['ad', m[0]]); i += m[0].length; continue; }
    throw new Kapsam('çözülemeyen karakter: ' + JSON.stringify(c));
  }
  return cik;
}

// polinom: anahtar = sıralı "ad^us" dizgesi, değer = Q
function anahtar(d) {
  const p = Object.keys(d).filter(a => d[a] !== 0).sort();
  return p.map(a => a + '^' + d[a]).join('*');
}
function coz(k) { const d = {}; if (!k) return d;
  for (const p of k.split('*')) { const i = p.lastIndexOf('^'); d[p.slice(0, i)] = parseInt(p.slice(i + 1), 10); } return d; }

const P = {
  sabit: (q) => ({ '': q }),
  atom:  (a) => ({ [anahtar({ [a]: 1 })]: Q.one }),
  topla: (x, y) => { const z = Object.assign({}, x);
    for (const k in y) { const v = (z[k] || Q.zero).add(y[k]); if (v.isZero()) delete z[k]; else z[k] = v; } return z; },
  carp: (x, y) => { const z = {};
    for (const k1 in x) for (const k2 in y) { const d = coz(k1);
      const e = coz(k2); for (const a in e) d[a] = (d[a] || 0) + e[a];
      const k = anahtar(d); const v = (z[k] || Q.zero).add(x[k1].mul(y[k2]));
      if (v.isZero()) delete z[k]; else z[k] = v; } return z; },
  us: (x, k) => { let r = P.sabit(Q.one); for (let i = 0; i < k; i++) r = P.carp(r, x); return r; },
  tekTerim: (x) => { const ks = Object.keys(x); return ks.length === 1 ? [ks[0], x[ks[0]]] : null; }
};

function ayristir(metin) {
  const tok = bol(metin); let p = 0;
  const bak = () => (p < tok.length ? tok[p] : [null, null]);
  const ye = (t) => { const [k, v] = bak(); if (t && k !== t) throw new Kapsam('beklenen ' + t + ', gelen ' + k); p++; return v; };
  function birim() { const [k, v] = bak();
    if (k === 'sayi') { ye(); return P.sabit(new Q(v, 1n)); }
    if (k === 'ad')   { ye(); return P.atom(v); }
    if (k === '(')    { ye('('); const e = toplam(); ye(')'); return e; }
    throw new Kapsam('beklenmeyen simge: ' + JSON.stringify(k)); }
  function kuvvet() { let t = birim();
    if (bak()[0] === '^') { ye('^'); const [k, v] = bak();
      if (k !== 'sayi') throw new Kapsam('üs tamsayı değil');
      ye(); if (v > 64n) throw new Kapsam('üs çok büyük'); t = P.us(t, Number(v)); }
    return t; }
  function carpim() { let t = kuvvet(); while (bak()[0] === '*') { ye('*'); t = P.carp(t, kuvvet()); } return t; }
  function toplam() { let t = carpim(); while (bak()[0] === '+') { ye('+'); t = P.topla(t, carpim()); } return t; }
  const e = toplam();
  if (p !== tok.length) throw new Kapsam('artan simge');
  return e;
}

// ------------------------------------------------------------------ ortak öbek soyutlaması
function _obekler(metin) {
  const cik = []; let i = 0; const n = metin.length;
  while (i < n) {
    if (metin[i] === '(') { let d = 0, j = i;
      for (; j < n; j++) { if (metin[j] === '(') d++; else if (metin[j] === ')') { d--; if (d === 0) break; } }
      if (d === 0) { const ic = metin.slice(i, j + 1); cik.push(ic);
        cik.push(..._obekler(ic.slice(1, -1))); i = j + 1; continue; } }
    i++; }
  const re = /\b\d+\s*\^\s*[A-Za-z_][\w.']*/g; let m;
  while ((m = re.exec(metin))) cik.push(m[0]);
  return cik;
}
const _norm = (s) => s.replace(/\s+/g, ' ').trim();
const _kacir = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function soyutla(sol, M) {
  let s = _norm(sol), m = _norm(M);
  const ortak = [];
  for (const o of _obekler(m)) { const no = _norm(o);
    if (ortak.some(x => _norm(x) === no)) continue;
    if (s.indexOf(no) >= 0) ortak.push(o); }
  ortak.sort((a, b) => b.length - a.length);
  const esleme = {};
  ortak.forEach((o, k) => { const ad = 'ORTAK' + k; esleme[ad] = _norm(o);
    const re = new RegExp(_kacir(_norm(o)), 'g');
    s = s.replace(re, ad); m = m.replace(re, ad); });
  return [s, m, esleme];
}

// ------------------------------------------------------------------ ölçüm
function olc(solMetin, sagMetin, tabanlar) {
  tabanlar = tabanlar || {};
  const [s, m] = soyutla(solMetin, sagMetin);
  const sol = ayristir(s), sag = ayristir(m);
  const tt = P.tekTerim(sag);
  if (!tt) throw new Kapsam('sağ taraf tek terim değil');
  const [Mk, kat] = tt;
  if (!kat.eq(Q.one)) throw new Kapsam('sağ tarafta 2^a dışında katsayı: ' + kat.toString());
  const Mus = coz(Mk);
  let C = Q.zero; const parcalar = [];
  for (const k in sol) {
    const d = coz(k), kalan = {};
    const atomlar = new Set([...Object.keys(d), ...Object.keys(Mus)]);
    for (const a of atomlar) { const e = (d[a] || 0) - (Mus[a] || 0); if (e) kalan[a] = e; }
    for (const a in kalan) if (kalan[a] > 0) throw new Kapsam("terim M'den büyük: " + a + '^' + kalan[a]);
    let t = sol[k];
    for (const a in kalan) { const tb = tabanlar[a] === undefined ? 1 : tabanlar[a];
      if (tb <= 0) throw new Kapsam('taban pozitif değil: ' + a);
      t = t.mul(new Q(BigInt(tb), 1n).pow(kalan[a])); }
    C = C.add(t); parcalar.push({ katsayi: sol[k].toString(), kalan });
  }
  return { C, parcalar, M: Mus };
}
function usGerek(C) { let a = 0, p = Q.one;
  while (p.cmp(C) < 0) { p = p.mul(Q.int(2)); a++; if (a > 4096) throw new Kapsam('üs sınırı aşıldı'); }
  return a; }
function derece(Mus) { let d = 0; for (const a in Mus) d += Mus[a]; return d; }

// ------------------------------------------------------------------ Lean kapanış adımı çıkarıcı
const KAPANIS = /^(\s*)_\s*\u2264\s*2\s*\^\s*(\d+)\s*\*\s*(.+?)\s*:=/m;
function adimCikar(kaynak) {
  const satir = kaynak.split('\n');
  let idx = -1, us = null, M = null;
  for (let i = 0; i < satir.length; i++) { const m = KAPANIS.exec(satir[i] + ' :=');
    const mm = /^\s*_\s*\u2264\s*2\s*\^\s*(\d+)\s*\*\s*(.+?)\s*(?::=|$)/.exec(satir[i]);
    if (mm) { idx = i; us = parseInt(mm[1], 10); M = mm[2].trim(); break; } }
  if (idx < 0) throw new Kapsam('kapanış adımı bulunamadı (… _ ≤ 2 ^ a * M …)');
  const govde = [];
  for (let j = idx - 1; j >= 0 && idx - j <= 12; j--) { govde.unshift(satir[j]);
    if (/^\s*(calc\s|_\s*[\u2264=<])/.test(satir[j])) break; }
  if (!govde.length) throw new Kapsam('besleyen adım bulunamadı');
  let blok = govde.join('\n').replace(/^\s*calc\s+/, '').replace(/^\s*_\s*/, '');
  let mm = /^\s*[\u2264=<]?\s*([\s\S]*?)\s*:=/.exec(blok) || /^\s*[\u2264=<]?\s*([\s\S]*)/.exec(blok);
  let sol = mm[1].trim();
  if (sol.includes('\u2264')) sol = sol.split('\u2264').pop().trim();
  if (sol.includes('=') && !sol.startsWith('=')) sol = sol.split('=').pop().trim();
  return { us, M, sol: sol.replace(/\n/g, ' '), satir: idx + 1 };
}

// ------------------------------------------------------------------ hüküm
function bagliMi(us, Mmetni, sonraki) {
  const katlayici = /mul_pow|pow_mul/.test(sonraki || '');
  try { const [, m2] = soyutla(Mmetni, Mmetni); const tt = P.tekTerim(ayristir(m2));
    if (!tt) return { bagli: false, nicin: 'M tek terim değil' };
    const d = derece(coz(tt[0]));
    if (d === us && katlayici) return { bagli: true, nicin: 'a=' + us + ' derece=' + d + ' ve sonraki adım katlıyor' };
    return { bagli: false, nicin: 'a=' + us + ' derece=' + d + ' katlayıcı=' + katlayici };
  } catch (e) { return { bagli: false, nicin: 'M ayrıştırılamadı' }; }
}

function denetle(girdi) {
  // girdi: {sol, M, us, tabanlar, sonraki}  veya  {lean, tabanlar}
  let { sol, M, us, tabanlar, sonraki } = girdi;
  if (girdi.lean) { const a = adimCikar(girdi.lean); sol = a.sol; M = a.M; us = a.us;
    sonraki = (girdi.lean.split('\n')[a.satir] || '') + ' ' + (girdi.lean.split('\n')[a.satir + 1] || ''); }
  const { C, parcalar } = olc(sol, M, tabanlar);
  const aMin = usGerek(C);
  const b = bagliMi(us, M, sonraki);
  let durum, aciklama;
  if (aMin > us) { durum = 'TABAN GEREKİYOR';
    aciklama = 'atom tabanı 1 ile a_min=' + aMin + ' > a=' + us + '; kaynak daha yüksek bir taban taşıyor'; }
  else if (b.bagli) { durum = 'BAĞLI'; aciklama = b.nicin; }
  else if (aMin < us) { durum = 'GEVŞEK'; aciklama = '2^' + us + ' yerine 2^' + aMin + ' yeter'; }
  else { durum = 'TAM'; aciklama = '2^' + us + ' taşınabilen en küçük ikinin kuvveti'; }
  const kazanc = aMin < us ? Math.pow(2, us - aMin) : 1;
  return { surum: SURUM, sol, M, us, C: C.toString(), Ckisa: C.d === 1n ? C.n.toString() : C.toString(),
           aMin, durum, aciklama, kazanc, parcalar, log2: Math.log2(Number(C.n) / Number(C.d)) };
}

// ------------------------------------------------------------------ kapılar
const OZ_TEST = [
  { ad: 'Reg09',    sol: "40000 * X ^ 5 * (25 * X ^ 2 * S) + 3 * X * (40000 * X ^ 5) * (400 * X ^ 3 * S + 22 * S)",
    M: 'X ^ 9 * S', us: 29, bekC: '51640000', bekA: 26 },
  { ad: 'Toffoli',  sol: '3 * 395 ^ 3 * (B + 1) ^ 3', M: '(B + 1) ^ 3', us: 28, bekC: '184889625', bekA: 28 },
  { ad: 'Nested',   sol: '5 * 2 ^ n * (2 ^ n * (5 * 2 ^ n * 20))', M: '2 ^ n * 2 ^ n * 2 ^ n', us: 9, bekC: '500', bekA: 9 },
  { ad: 'Quick',    sol: '2 * (9 * (2 * E) ^ 6 * 193546)', M: 'E ^ 6', us: 28, bekC: '222964992', bekA: 28 },
  { ad: 'Solvable', sol: '7 * lg * r ^ 2 + 9 * r ^ 2 * lg', M: 'r ^ 2 * lg', us: 4, bekC: '16', bekA: 4 },
  { ad: 'MaxSlope', sol: '2 * M3 + 96 * M3', M: 'M3', us: 7, bekC: '98', bekA: 7 }
];
const NEGATIF = [
  { ad: 'sağ tarafta fazladan katsayı', sol: '4 * X ^ 2', M: '7 * X ^ 2' },
  { ad: "sol, M'den yüksek dereceli",   sol: '4 * X ^ 3', M: 'X ^ 2' },
  { ad: 'çıkarma (kapsam dışı)',        sol: '4 * X ^ 2 - 1', M: 'X ^ 2' },
  { ad: 'çözümlenmemiş bölme',          sol: '4 * X ^ 2 / 3', M: 'X ^ 2' }
];
function ozTest() {
  const poz = [], neg = [];
  for (const t of OZ_TEST) { let ok = false, C = '-', a = '-';
    try { const r = denetle({ sol: t.sol, M: t.M, us: t.us }); C = r.Ckisa; a = r.aMin;
      ok = (C === t.bekC && a === t.bekA); } catch (e) { C = 'HATA: ' + e.message; }
    poz.push({ ad: t.ad, C, a, gecti: ok }); }
  for (const t of NEGATIF) { let dustu = false, sebep = '';
    try { olc(t.sol, t.M, {}); } catch (e) { dustu = true; sebep = e.message; }
    neg.push({ ad: t.ad, dustu, sebep }); }
  const tamam = poz.every(x => x.gecti) && neg.every(x => x.dustu);
  return { poz, neg, tamam };
}

kule.Q = Q; kule.Kapsam = Kapsam; kule.ayristir = ayristir; kule.soyutla = soyutla;
kule.olc = olc; kule.usGerek = usGerek; kule.adimCikar = adimCikar; kule.denetle = denetle;
kule.ozTest = ozTest; kule.OZ_TEST = OZ_TEST; kule.NEGATIF = NEGATIF; kule.SURUM = SURUM;
})(typeof module !== 'undefined' && module.exports ? module.exports : (window.kule = window.kule || {}));
