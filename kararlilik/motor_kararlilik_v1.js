/* motor_kararlilik_v1.js — Kararlılık Sertifikası motoru · Stability-certificate engine
 * Mehmet Akif Oltulu, 2026. Tüm hakları saklıdır.
 *
 * Soru: p(s) = a_n s^n + … + a_0 polinomunun bütün kökleri sol yarı düzlemde mi (Re s < 0)? Kökler hiç bulunmaz.
 *   Yol A (sayım): p = s^z · h · q.  h = ebob(p(s), p(−s)): kökü r ise −r de kök olanlar (eksendekiler dahil).
 *     h = H(s²): H'nin negatif gerçel kökleri eksende birer çift kök, kalan kökleri sağa ve sola eşit bölünür.
 *     q'nun eksende kökü yok: q(iω) = A(ω) + i·B(ω), Cauchy indisi (genelleştirilmiş Sturm zinciri) → sol − sağ.
 *     Routh tablosu düzenliyse ilk sütundaki işaret değişimi aynı sağ sayısını verir (iç denetim).
 *   Yol B (Stieltjes–Hankel): p(s) = h(s²) + s·g(s²); F(u) = g/h (n çift) ya da h/(u·g) (n tek).
 *     F'nin ∞'daki açılımının katsayıları s_j (Markov parametreleri). p Hurwitz ⇔ H = (s_{i+j}) ve
 *     H₁ = (s_{i+j+1}) pozitif tanımlı (Gantmacher, Matrisler Kuramı, XV. bölüm). Pivotlar kesin LDLᵀ ile.
 *   Salınım: gerçel kök sayısı (Yun ayrışımı + Sturm). Sönüm payı: p(s − σ) Hurwitz kalan en büyük σ, ikiye bölmeyle.
 *   Tolerans: Kharitonov'un dört köşe polinomu; en büyük tolerans ikiye bölmeyle.
 *   Parametre aralığı: a_k(K) = A_k + K·B_k ailesinde sınırlar a_0(K), a_n(K) ve Hurwitz determinantı Δ_{n−1}(K)
 *     köklerindedir (Orlando formülü); her ara kesin sınanır.
 *   Yuvarlama sınavı: katsayılar 64 bitlik ondalığa (IEEE 754) yazılınca aynı sınav yeniden yapılır.
 * Bütün aritmetik BigInt kesirdir; yuvarlama yoktur (çizim için kökler hariç).
 */
(function (kok) {
'use strict';
const SURUM = 'motor_kararlilik_v1.0';
const EN_FAZLA_DERECE = 48;
const PIVOT_TAM_SINIR = 24; // bu dereceye kadar pivotlar ve Routh sütunu makbuzda kesin kesir olarak da yazılır

// ------------------------------------------------------------------ BigInt kesir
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
  // 64 bitlik ondalığın (IEEE 754) tam değeri
  static ofDouble(x) {
    if (!Number.isFinite(x)) throw new Error('sayi sonlu degil');
    if (x === 0) return Q.zero;
    let e = 0n, y = x;
    while (!Number.isInteger(y)) { y *= 2; e += 1n; }
    return new Q(BigInt(y), 2n ** e);
  }
  add(b) { return new Q(this.n * b.d + b.n * this.d, this.d * b.d); }
  sub(b) { return new Q(this.n * b.d - b.n * this.d, this.d * b.d); }
  mul(b) { return new Q(this.n * b.n, this.d * b.d); }
  div(b) { if (b.n === 0n) throw new Error('sifira bolme'); return new Q(this.n * b.d, this.d * b.n); }
  neg() { return new Q(-this.n, this.d); }
  abs() { return this.n < 0n ? this.neg() : this; }
  sign() { return this.n > 0n ? 1 : (this.n < 0n ? -1 : 0); }
  isZero() { return this.n === 0n; }
  eq(b) { return this.n === b.n && this.d === b.d; }
  cmp(b) { const x = this.n * b.d - b.n * this.d; return x > 0n ? 1 : (x < 0n ? -1 : 0); }
  pow(k) { let r = Q.one, b = this; if (k < 0) { b = Q.one.div(b); k = -k; } while (k > 0) { if (k & 1) r = r.mul(b); b = b.mul(b); k >>= 1; } return r; }
  toNumber() { // yalnız çizim/gösterim
    const n = this.n, d = this.d;
    const ln = n.toString().length, ld = d.toString().length;
    if (ln < 300 && ld < 300) return Number(n) / Number(d);
    const kay = Math.max(0, Math.min(ln, ld) - 20);
    const b = 10n ** BigInt(kay);
    const nn = Number(n / (ln > kay ? b : 1n)), dd = Number(d / (ld > kay ? b : 1n));
    return nn / dd;
  }
  toDouble() { // en yakın 64 bitlik ondalık (IEEE 754, yarıda çifte): tek yuvarlama
    if (this.n === 0n) return 0;
    const neg = this.n < 0n, n = babs(this.n), d = this.d;
    let e = n.toString(2).length - d.toString(2).length; // 2^e ≤ n/d < 2^(e+1) olacak biçimde düzelt
    const buyukEsit = (k) => (k >= 0 ? n >= (d << BigInt(k)) : (n << BigInt(-k)) >= d);
    if (!buyukEsit(e)) e -= 1;
    if (e > 1023) return neg ? -Infinity : Infinity;
    const k = e >= -1022 ? 52 - e : 1074; // altnormal bölgede sabit ölçek
    const pay = k >= 0 ? n << BigInt(k) : n, payda = k >= 0 ? d : d << BigInt(-k);
    let m = pay / payda; const r2 = 2n * (pay % payda);
    if (r2 > payda || (r2 === payda && (m & 1n) === 1n)) m += 1n;
    const v = Number(m) * Math.pow(2, -k); // m ≤ 2^53: kesin; 2'nin kuvvetiyle çarpım kesin
    return neg ? -v : v;
  }
  toString() { return this.d === 1n ? this.n.toString() : this.n.toString() + '/' + this.d.toString(); }
  // ondalık gösterim (yalnız ekran): basamak anlamlı hane
  ondalik(basamak) {
    if (basamak === undefined) basamak = 12;
    if (this.n === 0n) return '0';
    const isaret = this.n < 0n ? '−' : '';
    const n = babs(this.n), d = this.d;
    let e = n.toString().length - d.toString().length;
    const ust = (x) => (x >= 0 ? 10n ** BigInt(x) : 1n);
    const kiyas = (ee) => (ee >= 0 ? n >= d * ust(ee) : n * ust(-ee) >= d);
    if (!kiyas(e)) e -= 1;
    const k = basamak - 1 - e;
    let pay = n, payda = d;
    if (k >= 0) pay *= 10n ** BigInt(k); else payda *= 10n ** BigInt(-k);
    let q = pay / payda; const r = pay % payda;
    if (2n * r >= payda) q += 1n;
    let s = q.toString();
    if (s.length > basamak) { s = s.slice(0, basamak); e += 1; }
    const kes = (t) => (t.includes('.') ? t.replace(/0+$/, '').replace(/\.$/, '') : t);
    if (e >= -4 && e <= 9) {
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
const Q2 = Q.int(2);

// ------------------------------------------------------------------ polinomlar (artan kuvvet: p[i] = s^i katsayısı)
function kirp(p) { let k = p.length; while (k > 0 && p[k - 1].isZero()) k--; return p.slice(0, k); }
function derece(p) { p = kirp(p); return p.length - 1; }
function topla(a, b) { const n = Math.max(a.length, b.length), r = []; for (let i = 0; i < n; i++) r.push((a[i] || Q.zero).add(b[i] || Q.zero)); return kirp(r); }
function cikar(a, b) { const n = Math.max(a.length, b.length), r = []; for (let i = 0; i < n; i++) r.push((a[i] || Q.zero).sub(b[i] || Q.zero)); return kirp(r); }
function carp(a, b) {
  a = kirp(a); b = kirp(b); if (!a.length || !b.length) return [];
  const r = new Array(a.length + b.length - 1).fill(Q.zero);
  for (let i = 0; i < a.length; i++) { if (a[i].isZero()) continue; for (let j = 0; j < b.length; j++) r[i + j] = r[i + j].add(a[i].mul(b[j])); }
  return kirp(r);
}
function olcekle(a, c) { return kirp(a.map((x) => x.mul(c))); }
function turev(a) { const r = []; for (let i = 1; i < a.length; i++) r.push(a[i].mul(Q.int(i))); return kirp(r); }
function bolKalan(a, b) { // a = b·q + r
  a = kirp(a); b = kirp(b); if (!b.length) throw new Error('sifir polinoma bolme');
  let r = a.slice(); const db = b.length - 1, lb = b[db];
  const q = new Array(Math.max(0, a.length - db)).fill(Q.zero);
  while (r.length - 1 >= db && r.length) {
    const k = r.length - 1 - db, c = r[r.length - 1].div(lb);
    q[k] = c;
    for (let i = 0; i <= db; i++) r[k + i] = r[k + i].sub(c.mul(b[i]));
    r = kirp(r);
  }
  return { bolum: kirp(q), kalan: r };
}
function tamBol(a, b) { const { bolum, kalan } = bolKalan(a, b); if (kalan.length) throw new Error('ic hata: bolme tam degil'); return bolum; }
function ilkel(p) { // pozitif sabitle ölçeklenmiş tamsayı polinom (işaretler korunur)
  p = kirp(p); if (!p.length) return p;
  let L = 1n; for (const c of p) L = L / bgcd(L, c.d) * c.d;
  let G = 0n; for (const c of p) G = bgcd(G, c.n * (L / c.d));
  if (G === 0n) G = 1n;
  return p.map((c) => new Q(c.n * (L / c.d) / G, 1n));
}
function monik(p) { p = kirp(p); if (!p.length) return p; const l = p[p.length - 1]; return p.map((c) => c.div(l)); }
function ebob(a, b) { // monik en büyük ortak bölen
  a = ilkel(a); b = ilkel(b);
  if (!b.length) return monik(a); if (!a.length) return monik(b);
  while (b.length) { const r = bolKalan(a, b).kalan; a = b; b = ilkel(r); }
  return monik(a);
}
function degerle(p, x) { let r = Q.zero; for (let i = p.length - 1; i >= 0; i--) r = r.mul(x).add(p[i]); return r; }
function yansit(p) { return p.map((c, i) => (i % 2 ? c.neg() : c)); } // p(−s)
function kaydir(p, sigma) { // p(s − σ): kökler σ kadar sağa
  let r = [];
  const dogrusal = [sigma.neg(), Q.one];
  for (let i = p.length - 1; i >= 0; i--) r = topla(carp(r, dogrusal), [p[i]]);
  return kirp(r);
}
function kisaYaz(c) { // kesin gösterim: sonlu ondalıksa ondalık, değilse kesir
  if (c.d === 1n) return c.n.toString();
  let d = c.d, k2 = 0, k5 = 0;
  while (d % 2n === 0n) { d /= 2n; k2++; }
  while (d % 5n === 0n) { d /= 5n; k5++; }
  if (d !== 1n) return c.toString();
  const k = Math.max(k2, k5);
  if (k > 40) return c.toString();
  const n = c.n * (10n ** BigInt(k) / c.d);
  let s = babs(n).toString().padStart(k + 1, '0');
  s = s.slice(0, s.length - k) + '.' + s.slice(s.length - k);
  return (n < 0n ? '-' : '') + s;
}
function polYaz(p, degisken) { // gösterim: azalan kuvvet
  degisken = degisken || 's';
  p = kirp(p); if (!p.length) return '0';
  const t = [];
  for (let i = p.length - 1; i >= 0; i--) {
    const c = p[i]; if (c.isZero()) continue;
    const a = c.abs(), bir = a.eq(Q.one) && i > 0;
    const sayi = bir ? '' : kisaYaz(a);
    const us = i === 0 ? '' : (i === 1 ? degisken : degisken + '^' + i);
    t.push({ isaret: c.sign(), metin: sayi + (sayi && us ? '·' : '') + us });
  }
  return t.map((x, k) => (k === 0 ? (x.isaret < 0 ? '−' : '') + x.metin : (x.isaret < 0 ? ' − ' : ' + ') + x.metin)).join('');
}

// ------------------------------------------------------------------ ayrıştırıcı (Kök Sertifikası motorundan uyarlandı)
function cozumle(metin, sinir) {
  const enFazla = sinir || EN_FAZLA_DERECE;
  const ham = String(metin).replace(/[\u2212\u2013]/g, '-').replace(/[·×]/g, '*').replace(/\*\*/g, '^');
  if (/,/.test(ham)) throw new Error('ondalik icin nokta kullanin (ornek 0.5); virgul kabul edilmez');
  if (/[\d.]\s+[\d.]/.test(ham)) throw new Error('iki sayi arasinda islem isareti eksik (ornek: s^2 + 3)');
  const s = ham.replace(/\s+/g, '');
  if (!s.length) throw new Error('bos ifade');
  if (s.length > 20000) throw new Error('ifade cok uzun');
  let i = 0;
  const bak = () => s[i];
  const hata = (m) => { throw new Error(m + ' (konum ' + (i + 1) + ')'); };
  const degisken = /[sSxXzZ]/;
  function sayiOku() {
    const m = s.slice(i).match(/^(\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/);
    if (!m) hata('sayi bekleniyordu');
    i += m[0].length; return [Q.parse(m[0])];
  }
  function birincil() {
    const c = bak();
    if (c === undefined) hata('ifade eksik');
    if (/[0-9.]/.test(c)) return sayiOku();
    if (degisken.test(c)) { i++; return [Q.zero, Q.one]; }
    if (c === '(') { i++; const e = ifade(); if (bak() !== ')') hata('")" bekleniyordu'); i++; return e; }
    hata('beklenmeyen karakter "' + c + '"');
  }
  function usOku() {
    let isaret = 1;
    if (bak() === '(') {
      i++; if (bak() === '-') { isaret = -1; i++; } else if (bak() === '+') i++;
      const m = s.slice(i).match(/^\d+/); if (!m) hata('tam sayi us bekleniyordu'); i += m[0].length;
      if (bak() === '.') hata('us tam sayi olmali');
      if (bak() !== ')') hata('")" bekleniyordu'); i++;
      return isaret * parseInt(m[0], 10);
    }
    if (bak() === '-') { isaret = -1; i++; } else if (bak() === '+') i++;
    const m = s.slice(i).match(/^\d+/); if (!m) hata('tam sayi us bekleniyordu'); i += m[0].length;
    if (bak() === '.') hata('us tam sayi olmali');
    return isaret * parseInt(m[0], 10);
  }
  function kuvvet() {
    let b = birincil();
    while (bak() === '^') {
      i++; const k = usOku();
      const db = derece(b);
      if (k < 0) { if (db > 0) hata('degiskenin negatif kuvveti olmaz'); if (!b.length) hata('sifirin negatif kuvveti'); b = [b[0].pow(k)]; continue; }
      if (db > 0 && db * k > enFazla) hata('derece siniri asildi (en fazla ' + enFazla + ')');
      if (db <= 0 && k > 4000) hata('us cok buyuk');
      let r = [Q.one]; for (let t = 0; t < k; t++) r = carp(r, b); b = r;
    }
    return b;
  }
  function tekli() {
    if (bak() === '-') { i++; return olcekle(tekli(), Q.int(-1)); }
    if (bak() === '+') { i++; return tekli(); }
    return kuvvet();
  }
  function terim() {
    let a = tekli();
    for (;;) {
      const c = bak();
      if (c === '*') { i++; a = carp(a, tekli()); }
      else if (c === '/') { i++; const b = tekli(); if (derece(b) > 0) hata('yalniz sabite bolunebilir'); if (!kirp(b).length) hata('sifira bolme'); a = olcekle(a, Q.one.div(b[0])); }
      else if (c !== undefined && (/[0-9.(]/.test(c) || degisken.test(c))) { a = carp(a, kuvvet()); }
      else break;
      if (derece(a) > enFazla) hata('derece siniri asildi (en fazla ' + enFazla + ')');
    }
    return a;
  }
  function ifade() {
    let a = terim();
    while (bak() === '+' || bak() === '-') { const op = s[i++]; const b = terim(); a = op === '+' ? topla(a, b) : cikar(a, b); }
    return a;
  }
  const p = ifade();
  if (i !== s.length) hata('fazla karakter "' + s[i] + '"');
  return kirp(p);
}

// ------------------------------------------------------------------ tamsayı polinomlar (BigInt, artan kuvvet) ve Sturm zincirleri
function kirpT(c) { let k = c.length; while (k > 0 && c[k - 1] === 0n) k--; return c.slice(0, k); }
function icerikT(c) { let g = 0n; for (const x of c) { if (x === 0n) continue; g = bgcd(g, x); if (g === 1n) break; } return g; }
function ilkelT(c) { c = kirpT(c); const g = icerikT(c); return g <= 1n ? c : c.map((x) => x / g); }
function tamsayiya(p) { // Q[] → aynı işaretli ilkel tamsayı polinom (pozitif sabitle ölçek)
  p = kirp(p); if (!p.length) return [];
  let L = 1n; for (const c of p) L = L / bgcd(L, c.d) * c.d;
  return ilkelT(p.map((c) => c.n * (L / c.d)));
}
function kesireT(c) { return kirpT(c).map((x) => new Q(x, 1n)); }
function turevT(c) { const r = []; for (let i = 1; i < c.length; i++) r.push(BigInt(i) * c[i]); return kirpT(r); }
function sozdeKalanT(a, b) { // lc(b)^(da−db+1)·a'nın b'ye bölümünden kalan (da ≥ db); da < db ise a
  let r = kirpT(a); const db = b.length - 1, lb = b[db];
  if (r.length - 1 < db) return r;
  let adim = r.length - 1 - db + 1;
  while (r.length && r.length - 1 >= db) {
    const k = r.length - 1 - db, c = r[r.length - 1];
    for (let i = 0; i < r.length; i++) r[i] *= lb;
    for (let i = 0; i <= db; i++) r[k + i] -= c * b[i];
    r = kirpT(r); adim--;
  }
  if (adim > 0) { const f = lb ** BigInt(adim); r = r.map((x) => x * f); }
  return r;
}
function zincirT(f0, f1) { // genelleştirilmiş Sturm zinciri: f_{k+1} = −(pozitif sabit)·kalan(f_{k−1}, f_k), ilkel tamsayı
  const z = [ilkelT(f0)];
  const g1 = ilkelT(f1);
  if (!g1.length) return z;
  z.push(g1);
  for (;;) {
    const a = z[z.length - 2], b = z[z.length - 1];
    const delta = a.length - b.length + 1;
    const r = sozdeKalanT(a, b);
    if (!r.length) break;
    const lb = b[b.length - 1];
    const ters = (lb < 0n && delta > 0 && delta % 2 === 1) ? 1n : -1n; // −sgn(lb)^δ
    z.push(ilkelT(r.map((x) => x * ters)));
  }
  return z;
}
function isaretT(c, x) { // c(x) işareti, x = n/d (d > 0): Σ c_i n^i d^{D−i}
  c = kirpT(c); if (!c.length) return 0;
  const D = c.length - 1, n = x.n, d = x.d;
  let r = c[D], dk = 1n;
  for (let i = D - 1; i >= 0; i--) { dk *= d; r = r * n + c[i] * dk; }
  return r > 0n ? 1 : (r < 0n ? -1 : 0);
}
function isaretSonsuzT(c, arti) { const d = c.length - 1, l = c[d] > 0n ? 1 : -1; return arti ? l : (d % 2 === 0 ? l : -l); }
function degisim(isaretler) { let v = 0, onceki = 0; for (const s of isaretler) { if (s === 0) continue; if (onceki !== 0 && s !== onceki) v++; onceki = s; } return v; }
function zincirDegisim(z, x) { // x: Q ya da '+' / '-' (sonsuz)
  if (x === '+') return degisim(z.map((c) => isaretSonsuzT(c, true)));
  if (x === '-') return degisim(z.map((c) => isaretSonsuzT(c, false)));
  return degisim(z.map((c) => isaretT(c, x)));
}
function kokSay(z, a, b) { return zincirDegisim(z, a) - zincirDegisim(z, b); } // (a, b] içindeki farklı gerçel kökler
function sturmZinciri(p) { const c = tamsayiya(p); return zincirT(c, turevT(c)); }
function ebob(a, b) { // monik en büyük ortak bölen (kesir katsayılı)
  const ca = tamsayiya(a), cb = tamsayiya(b);
  if (!cb.length) return monik(kesireT(ca)); if (!ca.length) return monik(kesireT(cb));
  const z = ca.length >= cb.length ? zincirT(ca, cb) : zincirT(cb, ca);
  return monik(kesireT(z[z.length - 1]));
}
function karesizParca(p) { p = kirp(p); const g = ebob(p, turev(p)); return g.length > 1 ? tamBol(p, g) : p; }
// katlılıkla gerçel kök sayısı (istenirse yalnız (−∞, 0) içinde; p(0) ≠ 0 olmalı)
function gercelKokCokluk(p, yalnizNegatif) {
  let f = tamsayiya(p), t = 0;
  for (let derin = 0; f.length > 1; derin++) {
    if (derin > 400) throw new Error('ic hata: katlilik');
    const z = zincirT(f, turevT(f));
    if (yalnizNegatif) { if (isaretT(f, Q.zero) === 0) throw new Error('ic hata: sifirda kok'); t += zincirDegisim(z, '-') - zincirDegisim(z, Q.zero); }
    else t += zincirDegisim(z, '-') - zincirDegisim(z, '+');
    f = z[z.length - 1]; // ebob(f, f′): katlı köklerin bir eksik katlılıkla çarpımı
  }
  return t;
}
function cauchyIndeks(pay, payda) { const z = zincirT(tamsayiya(payda), tamsayiya(pay)); return zincirDegisim(z, '-') - zincirDegisim(z, '+'); }

// ------------------------------------------------------------------ yol A: sayım ve Routh tablosu
function normal(p) { p = kirp(p); if (!p.length) throw new Error('sifir polinom'); return p[p.length - 1].sign() < 0 ? p.map((c) => c.neg()) : p; }
function ayrikKisimlar(q) { // q(iω) = A(ω) + i·B(ω)
  const A = [], B = [];
  for (let k = 0; k < q.length; k++) { A.push(Q.zero); B.push(Q.zero); }
  q.forEach((c, k) => {
    const r = k % 4;
    if (r === 0) A[k] = c; else if (r === 1) B[k] = c; else if (r === 2) A[k] = c.neg(); else B[k] = c.neg();
  });
  return { A: kirp(A), B: kirp(B) };
}
function eksensizSay(q) { // q'nun eksende kökü yok: [sağ, sol]
  const n = q.length - 1;
  if (n === 0) return [0, 0];
  const { A, B } = ayrikKisimlar(q);
  const fark = n % 2 === 0 ? -cauchyIndeks(B, A) : cauchyIndeks(A, B); // sol − sağ
  if ((n - fark) % 2 !== 0 || Math.abs(fark) > n) throw new Error('ic hata: Cauchy indisi');
  return [(n - fark) / 2, (n + fark) / 2];
}
function routhSutunT(c) { // kesirsiz Routh tablosu: satır k, Δ_{k−1}·(Routh satırı); ilk sütun Δ_k (Hurwitz minörleri)
  c = kirpT(c); const n = c.length - 1;
  if (c[n] < 0n) c = c.map((x) => -x);
  const a = c.slice().reverse();
  const R0 = a.filter((_, i) => i % 2 === 0), R1 = a.filter((_, i) => i % 2 === 1);
  const W = R0.length; while (R1.length < W) R1.push(0n);
  const isaret = [1], delta = [];
  if (n === 0) return { duzenli: true, isaret, degisim: 0, delta };
  const satirlar = [R0, R1];
  let onceki = 1n; // Δ_{k−1}
  for (let k = 1; k <= n; k++) {
    const Rk = satirlar[satirlar.length - 1];
    const Dk = Rk[0]; // Δ_k
    if (Dk === 0n) return { duzenli: false, isaret, satir: k, delta };
    delta.push(Dk);
    isaret.push((Dk > 0n) === (onceki > 0n) ? 1 : -1); // r_k = Δ_k / Δ_{k−1}
    if (k === n) break;
    const Rkm1 = satirlar[satirlar.length - 2];
    const bolen = k >= 3 ? delta[k - 3] : 1n; // Δ_{k−2}
    const yeni = new Array(W).fill(0n);
    for (let j = 0; j + 1 < W; j++) {
      const t = Dk * Rkm1[j + 1] - Rkm1[0] * Rk[j + 1];
      if (t % bolen !== 0n) throw new Error('ic hata: Routh bolme');
      yeni[j] = t / bolen;
    }
    satirlar.push(yeni); if (satirlar.length > 3) satirlar.shift();
    onceki = Dk;
  }
  return { duzenli: true, isaret, degisim: degisim(isaret), delta };
}
function routhSutun(p) { // kesin kesirli ilk sütun (makbuz ve gösterim için)
  const a = normal(p).slice().reverse();
  const n = a.length - 1;
  let r0 = a.filter((_, i) => i % 2 === 0), r1 = a.filter((_, i) => i % 2 === 1);
  while (r1.length < r0.length) r1.push(Q.zero);
  const sutun = [r0[0]];
  if (n === 0) return { duzenli: true, sutun, degisim: 0 };
  for (let satir = 1; satir <= n; satir++) {
    if (r1[0].isZero()) return { duzenli: false, sutun, satir };
    sutun.push(r1[0]);
    if (satir === n) break;
    const yeni = [];
    for (let j = 0; j + 1 < r0.length; j++) yeni.push(r1[0].mul(r0[j + 1] || Q.zero).sub(r0[0].mul(r1[j + 1] || Q.zero)).div(r1[0]));
    while (yeni.length < r0.length) yeni.push(Q.zero);
    r0 = r1; r1 = yeni;
  }
  return { duzenli: true, sutun, degisim: degisim(sutun.map((x) => x.sign())) };
}
function hurwitzMiT(c) { // hızlı karar: bütün katsayılar ve Routh ilk sütunu pozitif ⇔ Hurwitz
  c = kirpT(c); const n = c.length - 1;
  if (n < 0) return false;
  if (c[n] < 0n) c = c.map((x) => -x);
  for (const x of c) if (x <= 0n) return false;
  if (n === 0) return true;
  const r = routhSutunT(c);
  return r.duzenli && r.isaret.every((x) => x > 0);
}
function hurwitzMi(p) { return hurwitzMiT(tamsayiya(p)); }
function kaydirT(c, a, b) { // b^n · p(s − a/b): kökler a/b kadar sağa (b > 0)
  c = kirpT(c); const n = c.length - 1;
  let r = [c[n]], bk = 1n;
  for (let k = n - 1; k >= 0; k--) {
    bk *= b;
    const yeni = new Array(r.length + 1).fill(0n);
    for (let i = 0; i < r.length; i++) { yeni[i + 1] += r[i] * b; yeni[i] -= r[i] * a; }
    yeni[0] += c[k] * bk;
    r = yeni;
  }
  return kirpT(r);
}
function kokSayimi(p) { // genel sayım (Routh özel duruma düştüğünde de çalışır)
  p = normal(p);
  const n = p.length - 1;
  let z = 0; while (z < p.length && p[z].isZero()) z++;
  const p0 = p.slice(z);
  let sag = 0, sol = 0, eksen = z, ayna = 0;
  const eksenFrekans = [];
  if (z > 0) eksenFrekans.push({ omega: '0', katlilik: z });
  const h = p0.length > 1 ? ebob(p0, yansit(p0)) : [Q.one];
  let q = p0;
  if (h.length > 1) {
    if (h.some((c, i) => i % 2 === 1 && !c.isZero())) throw new Error('ic hata: ayna carpani cift degil');
    const H = h.filter((_, i) => i % 2 === 0);
    const negCok = gercelKokCokluk(H, true); // eksende kök çiftleri (katlılıkla)
    eksen += 2 * negCok;
    if (negCok > 0) {
      for (const ar of kokAyir(H, { yalnizNegatif: true, bit: 44 })) {
        const u = ar.tam ? ar.tam.toNumber() : (ar.l.toNumber() + ar.r.toNumber()) / 2;
        eksenFrekans.push({ omega: Math.sqrt(-u).toPrecision(8) });
      }
    }
    ayna = (h.length - 1) - 2 * negCok;
    sag += ayna / 2; sol += ayna / 2;
    q = tamBol(p0, h);
  }
  const [qs, ql] = eksensizSay(q);
  sag += qs; sol += ql;
  if (sag + sol + eksen !== n) throw new Error('ic hata: sayim toplami');
  return { n, sag, eksen, sol, sifirKok: z, ayna, eksenFrekans };
}

// ------------------------------------------------------------------ yol B: Stieltjes–Hankel
function bareissMinor(M) { // önde gelen ana minörler (kesin tamsayı); sıfır minörde durur
  const n = M.length, A = M.map((r) => r.slice()), minor = [];
  let onceki = 1n;
  for (let k = 0; k < n; k++) {
    const p = A[k][k]; minor.push(p);
    if (p === 0n) break;
    for (let i = k + 1; i < n; i++) for (let j = k + 1; j < n; j++) A[i][j] = (A[i][j] * p - A[i][k] * A[k][j]) / onceki;
    onceki = p;
  }
  return minor;
}
function stieltjes(p) { // p normal
  p = normal(p);
  const n = p.length - 1;
  if (n === 0) return { kararli: true, m: 0, m1: 0, s: [], minorH: [], minorH1: [], L: 1n, neden: 'sabit' };
  const h = p.filter((_, i) => i % 2 === 0), g = p.filter((_, i) => i % 2 === 1);
  let N, D, atom0;
  if (n % 2 === 0) { N = kirp(g); D = kirp(h); atom0 = false; } else { N = kirp(h); D = kirp([Q.zero].concat(g)); atom0 = true; }
  const dN = N.length - 1, dD = D.length - 1;
  if (dN < 0 || dD - dN !== 1) return { kararli: false, m: 0, m1: 0, s: [], minorH: [], minorH1: [], L: 1n, neden: 'derece' };
  const m = dD, K = 2 * m + 1;
  const Nr = [], Dr = [];
  for (let i = 0; i < K; i++) { Nr.push(dN - i >= 0 ? N[dN - i] : Q.zero); Dr.push(dD - i >= 0 ? D[dD - i] : Q.zero); }
  const qq = [];
  for (let i = 0; i < K; i++) {
    let t = Nr[i];
    for (let j = Math.max(0, i - dD); j < i; j++) if (!Dr[i - j].isZero()) t = t.sub(qq[j].mul(Dr[i - j]));
    qq.push(t.div(Dr[0]));
  }
  const s = qq.map((x, j) => (j % 2 ? x.neg() : x));
  let L = 1n; for (const x of s) L = L / bgcd(L, x.d) * x.d;
  const S = s.map((x) => x.n * (L / x.d));
  const m1 = atom0 ? m - 1 : m;
  const hank = (boyut, kayma) => { const M = []; for (let i = 0; i < boyut; i++) { const r = []; for (let j = 0; j < boyut; j++) r.push(S[i + j + kayma]); M.push(r); } return M; };
  const minorH = bareissMinor(hank(m, 0)), minorH1 = bareissMinor(hank(m1, 1));
  const tumPoz = (x, b) => x.length === b && x.every((v) => v > 0n);
  const kararli = tumPoz(minorH, m) && tumPoz(minorH1, m1);
  return { kararli, m, m1, s, minorH, minorH1, L, neden: kararli ? 'pozitif' : 'minor' };
}
function pivotlar(minor, L) { // pivot_k = D_k / (L · D_{k−1})  (H = M / L)
  const r = []; let onceki = 1n;
  for (const d of minor) { r.push(new Q(d, L * onceki)); if (d === 0n) break; onceki = d; }
  return r;
}

// ------------------------------------------------------------------ tam sınav
function sinav(p, secenek) {
  secenek = secenek || {};
  p = normal(p);
  const n = p.length - 1;
  if (n > EN_FAZLA_DERECE) throw new Error('derece siniri asildi (en fazla ' + EN_FAZLA_DERECE + ')');
  const c = tamsayiya(p);
  const routh = routhSutunT(c);
  let say;
  if (routh.duzenli) say = { sag: routh.degisim, eksen: 0, sol: n - routh.degisim, sifirKok: 0, ayna: 0, eksenFrekans: [] };
  else say = kokSayimi(p);
  const st = secenek.tekYol ? null : stieltjes(p); // tekYol: yalnız ara hesaplarda (Kharitonov köşeleri, n > 16)
  const kararli = say.sag === 0 && say.eksen === 0;
  if (st && kararli !== st.kararli) throw new Error('ic hata: iki yol uyusmadi');
  const hukum = kararli ? 'kararli' : (say.sag === 0 ? 'sinirda' : 'kararsiz');
  const sonuc = { n, p, hukum, sag: say.sag, eksen: say.eksen, sol: say.sol, sifirKok: say.sifirKok, ayna: say.ayna, eksenFrekans: say.eksenFrekans, routh, stieltjes: st };
  if (!secenek.hizli) {
    sonuc.gercel = gercelKokCokluk(p, false);
    sonuc.kompleksCift = (n - sonuc.gercel) / 2;
  }
  return sonuc;
}

// ------------------------------------------------------------------ gerçel kök ayırma (kesin aralıklar)
function enBasitKesir(l, r) { // l ≤ r; [l, r] içindeki en küçük paydalı kesir
  if (l.cmp(r) > 0) { const t = l; l = r; r = t; }
  if (l.sign() <= 0 && r.sign() >= 0) return Q.zero;
  if (r.sign() < 0) return enBasitKesir(r.neg(), l.neg()).neg();
  const fl = l.n / l.d;
  const tl = new Q(fl, 1n);
  if (tl.eq(l)) return l;
  const fl1 = new Q(fl + 1n, 1n);
  if (fl1.cmp(r) <= 0) return fl1;
  const lk = l.sub(tl), rk = r.sub(tl);
  const ic = enBasitKesir(Q.one.div(rk), Q.one.div(lk));
  return tl.add(Q.one.div(ic));
}
function kokAyir(p, secenek) { // p'nin farklı gerçel kökleri, artan sırada: {tam: Q} ya da {l, r} (kök açık (l, r) aralığında)
  secenek = secenek || {};
  const bit = secenek.bit || 80;
  const f = karesizParca(kirp(p));
  if (f.length <= 1) return [];
  const fT = tamsayiya(f);
  const z = zincirT(fT, turevT(fT));
  const sifirMi = (x) => isaretT(fT, x) === 0;
  const d = f.length - 1, lc = f[d].abs();
  let B = Q.one; for (let i = 0; i < d; i++) { const t = f[i].abs().div(lc); if (t.cmp(B) > 0) B = t; } B = B.add(Q.one);
  const alt = B.neg(), ust = secenek.yalnizNegatif ? Q.zero : B; // bütün kökler (−B, B) içinde
  const kaba = [];
  const yigin = [[alt, ust]];
  while (yigin.length) {
    const [a, b] = yigin.pop(); // yarı açık (a, b]: her nokta tek bir parçada
    const c = kokSay(z, a, b);
    if (c === 0) continue;
    if (c === 1) { if (sifirMi(b)) kaba.push({ tam: b }); else kaba.push({ l: a, r: b }); continue; }
    const o = a.add(b).div(Q2);
    yigin.push([a, o]); yigin.push([o, b]);
    if (yigin.length > 100000) throw new Error('ic hata: kok ayirma');
  }
  if (kaba.length !== kokSay(z, alt, ust)) throw new Error('ic hata: kok sayisi');
  const genislikSinir = (l, r) => (l.abs().cmp(r.abs()) > 0 ? l.abs() : r.abs()).add(Q.one).div(new Q(2n ** BigInt(bit), 1n));
  const ince = [];
  for (const k of kaba) {
    if (k.tam) { if (!(secenek.yalnizNegatif && k.tam.isZero())) ince.push(k); continue; }
    let { l, r } = k, tam = null;
    while (r.sub(l).cmp(genislikSinir(l, r)) > 0) {
      const o = l.add(r).div(Q2);
      if (sifirMi(o)) { tam = o; break; }
      if (kokSay(z, l, o) === 1) r = o; else l = o;
    }
    if (!tam) { const bas = enBasitKesir(l, r); if (bas.cmp(l) > 0 && bas.cmp(r) < 0 && sifirMi(bas)) tam = bas; }
    ince.push(tam ? { tam } : { l, r });
  }
  ince.sort((x, y) => (x.tam || x.l).cmp(y.tam || y.l));
  return ince;
}

// ------------------------------------------------------------------ Hurwitz determinantları ve parametre aralığı
function detQ(M) { // kesin belirleyen (kısmi pivotlu Gauss)
  const n = M.length; if (!n) return Q.one;
  const A = M.map((r) => r.slice()); let det = Q.one;
  for (let k = 0; k < n; k++) {
    let piv = -1; for (let i = k; i < n; i++) if (!A[i][k].isZero()) { piv = i; break; }
    if (piv < 0) return Q.zero;
    if (piv !== k) { const t = A[k]; A[k] = A[piv]; A[piv] = t; det = det.neg(); }
    const p = A[k][k]; det = det.mul(p);
    for (let i = k + 1; i < n; i++) { const f = A[i][k].div(p); if (f.isZero()) continue; for (let j = k; j < n; j++) A[i][j] = A[i][j].sub(f.mul(A[k][j])); }
  }
  return det;
}
function hurwitzMatris(p, n, k) { // p artan, derece en fazla n; k×k Hurwitz bloğu, eleman (i, j) = a_{n − 2j + i} (1 tabanlı)
  const a = (t) => (t >= 0 && t <= n ? (p[t] || Q.zero) : Q.zero);
  const M = [];
  for (let i = 1; i <= k; i++) { const r = []; for (let j = 1; j <= k; j++) r.push(a(n - 2 * j + i)); M.push(r); }
  return M;
}
function newtonInterpolasyon(xs, ys) { // kesin; dönüş artan katsayılar
  const n = xs.length, c = ys.slice();
  for (let j = 1; j < n; j++) for (let i = n - 1; i >= j; i--) c[i] = c[i].sub(c[i - 1]).div(xs[i].sub(xs[i - j]));
  let p = [c[n - 1]];
  for (let i = n - 2; i >= 0; i--) p = topla(carp(p, [xs[i].neg(), Q.one]), [c[i]]);
  return kirp(p);
}
function aileKatsayi(A, B, K) { return topla(A, olcekle(B, K)); }
function deltaPolinomu(A, B, n) { // Δ_{n−1}(K): K'de derecesi en fazla n−1
  if (n <= 1) return { delta: [Q.one], noktalar: [] };
  const xs = [], ys = [];
  for (let j = 0; j < n; j++) { const K = Q.int(j); xs.push(K); ys.push(detQ(hurwitzMatris(aileKatsayi(A, B, K), n, n - 1))); }
  const delta = newtonInterpolasyon(xs, ys);
  const Kx = Q.int(n); // fazladan noktada öz-denetim
  if (!degerle(delta, Kx).eq(detQ(hurwitzMatris(aileKatsayi(A, B, Kx), n, n - 1)))) throw new Error('ic hata: delta interpolasyonu');
  return { delta, noktalar: xs.map((x, i) => [x, ys[i]]) };
}
function aday(tam, kaynak) { return { tam, kaynak: [kaynak] }; }
function adayAlt(x) { return x.tam || x.l; }
function adayUst(x) { return x.tam || x.r; }
function parametreAraligi(A, B, secenek) {
  secenek = secenek || {};
  const bit = secenek.bit || 80;
  A = kirp(A); B = kirp(B);
  const n = Math.max(A.length, B.length) - 1;
  if (n < 1) throw new Error('aile sabit: kok yok');
  const An = A[n] || Q.zero, Bn = B[n] || Q.zero, A0 = A[0] || Q.zero, B0 = B[0] || Q.zero;
  const adaylar = [];
  const notlar = [];
  if (B0.isZero() && A0.isZero()) return { n, bos: 'sifir_kok', araliklar: [], adaylar: [], testler: [], delta: [], A, B };
  if (!B0.isZero()) adaylar.push(aday(A0.neg().div(B0), 'a0'));
  if (!Bn.isZero()) adaylar.push(aday(An.neg().div(Bn), 'an'));
  const { delta } = deltaPolinomu(A, B, n);
  const deltaSifir = !kirp(delta).length;
  let dKok = [];
  let fD = null, zD = null;
  if (!deltaSifir && delta.length > 1) {
    fD = karesizParca(delta); zD = sturmZinciri(fD);
    dKok = kokAyir(delta, { bit }).map((x) => (x.tam ? aday(x.tam, 'delta') : { l: x.l, r: x.r, kaynak: ['delta'] }));
  }
  // birleştir: aynı kesin değer tek aday olur; bir Δ aralığı kesin bir adayla çakışırsa ya aynı köktür ya da aralık daraltılır.
  // Sonunda ardışık adaylar arasında kesin boşluk vardır: üst(i) < alt(i+1).
  const daralt = (x) => { // Δ aralığını kökün olduğu yarıya indir
    const o = x.l.add(x.r).div(Q2);
    if (degerle(fD, o).isZero()) return { tam: o, kaynak: x.kaynak };
    return kokSay(zD, x.l, o) === 1 ? { l: x.l, r: o, kaynak: x.kaynak } : { l: o, r: x.r, kaynak: x.kaynak };
  };
  let hepsi = [];
  const tamEkle = (x) => { const v = hepsi.find((y) => y.tam && y.tam.eq(x.tam)); if (v) { for (const k of x.kaynak) if (!v.kaynak.includes(k)) v.kaynak.push(k); } else hepsi.push({ tam: x.tam, kaynak: x.kaynak.slice() }); };
  for (const x of adaylar) tamEkle(x);
  for (const x of dKok) { if (x.tam) tamEkle(x); else hepsi.push(x); }
  for (let tur = 0; ; tur++) {
    if (tur > 20000) throw new Error('ic hata: aday ayirma');
    hepsi.sort((x, y) => adayAlt(x).cmp(adayAlt(y)) || adayUst(x).cmp(adayUst(y)));
    let degisti = false;
    for (let i = 0; i + 1 < hepsi.length && !degisti; i++) {
      const sol = hepsi[i], sag = hepsi[i + 1];
      if (adayUst(sol).cmp(adayAlt(sag)) < 0) continue;
      degisti = true;
      const tamOge = sol.tam ? sol : (sag.tam ? sag : null);
      const aralikOge = !sol.tam ? sol : (!sag.tam ? sag : null);
      if (!aralikOge) throw new Error('ic hata: iki kesin aday cakisti');
      const j = aralikOge === sol ? i : i + 1;
      if (tamOge && tamOge.tam.cmp(aralikOge.l) > 0 && tamOge.tam.cmp(aralikOge.r) < 0 && degerle(fD, tamOge.tam).isZero()) {
        for (const k of aralikOge.kaynak) if (!tamOge.kaynak.includes(k)) tamOge.kaynak.push(k);
        hepsi.splice(j, 1);
      } else {
        const y = daralt(aralikOge);
        if (y.tam) { hepsi.splice(j, 1); tamEkle(y); } else hepsi[j] = y;
      }
    }
    if (!degisti) break;
  }
  // aralar ve sınama noktaları
  const testler = [];
  const sinaKarar = (K) => {
    const p = aileKatsayi(A, B, K);
    if (!p.length) return { K, kararli: false, hukum: 'sifir' };
    const s = sinav(p, { hizli: true });
    return { K, kararli: s.hukum === 'kararli', hukum: s.hukum, n: s.n, sag: s.sag, eksen: s.eksen, sol: s.sol };
  };
  const ogeler = []; // sırayla: ara, aday, ara, aday, …, ara
  if (!hepsi.length) {
    const t = sinaKarar(Q.zero); testler.push(t);
    ogeler.push({ tur: 'ara', sol: null, sag: null, test: t });
  } else {
    const ilk = adayAlt(hepsi[0]).sub(Q.one);
    { const t = sinaKarar(enBasitKesir(ilk.sub(Q.one), ilk)); testler.push(t); ogeler.push({ tur: 'ara', sol: null, sag: hepsi[0], test: t }); }
    hepsi.forEach((x, i) => {
      let karar;
      if (x.tam) { karar = sinaKarar(x.tam); testler.push(Object.assign({ aday: true }, karar)); }
      else karar = { kararli: false, hukum: 'delta_kok' }; // irrasyonel Δ kökü: derece n, Δ_{n−1} = 0 ⇒ Hurwitz değil
      ogeler.push({ tur: 'aday', aday: x, test: karar });
      const sonraki = hepsi[i + 1];
      const solU = adayUst(x);
      let tn;
      if (sonraki) { const sagA = adayAlt(sonraki); tn = enBasitKesir(solU.add(sagA.sub(solU).div(Q.int(4))), sagA.sub(sagA.sub(solU).div(Q.int(4)))); if (!(tn.cmp(solU) > 0 && tn.cmp(sagA) < 0)) tn = solU.add(sagA).div(Q2); }
      else { const u = solU.add(Q.one); tn = enBasitKesir(u, u.add(Q.one)); }
      const t = sinaKarar(tn); testler.push(t);
      ogeler.push({ tur: 'ara', sol: x, sag: sonraki || null, test: t });
    });
  }
  // kararlı kümeyi topla
  const araliklar = [];
  let acik = null;
  const uc = (x, kapali) => (x === null ? null : (x.tam ? { tam: x.tam, kapali } : { l: x.l, r: x.r, kapali: false }));
  for (let i = 0; i < ogeler.length; i++) {
    const o = ogeler[i];
    if (o.test.kararli) {
      if (!acik) acik = o.tur === 'ara' ? { sol: uc(o.sol, false), ornek: o.test.K } : { sol: uc(o.aday, true), ornek: o.aday.tam };
      if (o.tur === 'ara' && acik.ornek === undefined) acik.ornek = o.test.K;
    } else if (acik) {
      // kapanış: önceki öğe ara ise sağ ucu bu adaydır (açık); önceki öğe aday ise (kararlı nokta) kapalı
      const onceki = ogeler[i - 1];
      acik.sag = onceki.tur === 'ara' ? uc(o.aday || null, false) : uc(onceki.aday, true);
      araliklar.push(acik); acik = null;
    }
  }
  if (acik) { acik.sag = null; araliklar.push(acik); }
  return { n, A, B, delta, deltaSifir, adaylar: hepsi, testler, araliklar, notlar };
}

// ------------------------------------------------------------------ sönüm payı, tolerans, yuvarlama
function sonumPayi(p, secenek) { // p Hurwitz; σ* = −max Re(kök) için [alt, üst]: p(s − alt) Hurwitz, p(s − üst) değil
  secenek = secenek || {};
  p = normal(p);
  const n = p.length - 1;
  const adim = secenek.adim || (n > 16 ? 30 : 50);
  const c = tamsayiya(p);
  if (n === 0 || !hurwitzMiT(c)) return null;
  const sina = (sig) => hurwitzMiT(kaydirT(c, sig.n, sig.d));
  // üst sınır: köklerin ortalaması −a_{n−1}/(n·a_n); en büyük gerçel kısım ortalamadan küçük olamaz
  let ust = p[n - 1].div(p[n].mul(Q.int(n)));
  if (sina(ust)) throw new Error('ic hata: sonum ust siniri');
  let alt = ust.div(Q2), say = 0;
  while (!sina(alt)) { ust = alt; alt = alt.div(Q2); if (++say > 400) throw new Error('ic hata: sonum alt siniri'); }
  for (let k = 0; k < adim; k++) { // orta yarıdan en basit kesir: paydalar küçük kalır
    const w = ust.sub(alt).div(Q.int(4));
    const o = enBasitKesir(alt.add(w), ust.sub(w));
    if (sina(o)) alt = o; else ust = o;
  }
  if (secenek.ikiYol !== false && (!stieltjes(kaydir(p, alt)).kararli || stieltjes(kaydir(p, ust)).kararli)) throw new Error('ic hata: sonum iki yol');
  return { alt, ust };
}
function kharitonov(p, t) { // p normal; katsayı aralıkları [a − |a|t, a + |a|t]; dört köşe (artan katsayılar)
  const alt = p.map((a) => a.sub(a.abs().mul(t))), ust = p.map((a) => a.add(a.abs().mul(t)));
  const desen = [['a', 'a', 'u', 'u'], ['u', 'u', 'a', 'a'], ['a', 'u', 'u', 'a'], ['u', 'a', 'a', 'u']];
  return desen.map((d) => p.map((_, k) => (d[k % 4] === 'a' ? alt[k] : ust[k])));
}
function kharitonovT(c, t) { // tamsayı katsayılarla dört köşe (t = u/v): v·c_k ∓ u·|c_k|
  const u = t.n, v = t.d;
  const alt = c.map((a) => v * a - u * (a < 0n ? -a : a)), ust = c.map((a) => v * a + u * (a < 0n ? -a : a));
  const desen = [[0, 0, 1, 1], [1, 1, 0, 0], [0, 1, 1, 0], [1, 0, 0, 1]];
  return desen.map((d) => c.map((_, k) => (d[k % 4] === 0 ? alt[k] : ust[k])));
}
function toleransSinavi(p, t) {
  p = normal(p);
  const tekYol = p.length - 1 > 16;
  const koseler = kharitonov(p, t).map((k) => { const s = sinav(k, { hizli: true, tekYol }); return { katsayi: k, hukum: s.hukum, sag: s.sag, eksen: s.eksen }; });
  return { t, kararli: koseler.every((k) => k.hukum === 'kararli'), koseler };
}
function enBuyukTolerans(p, secenek) { // ailenin bütünüyle kararlı kaldığı en büyük t için [alt, üst]
  secenek = secenek || {};
  p = normal(p);
  const n = p.length - 1;
  const adim = secenek.adim || (n > 16 ? 24 : 40);
  const cT = tamsayiya(p);
  const durum = (t) => kharitonovT(cT, t).every((k) => hurwitzMiT(k));
  if (!durum(Q.zero)) return null;
  const iki = (k) => new Q(1n, 2n ** BigInt(k));
  // t = 2^−k ölçeği: üstel arama, sonra ikili arama (t = 1'de aile hep düşer: bir katsayı sıfıra iner)
  let kAlt = 0, kUst = 1;
  while (!durum(iki(kUst))) { kAlt = kUst; kUst *= 2; if (kUst > 8192) return { alt: Q.zero, ust: iki(kAlt), dusenKose: -1, cokKucuk: true }; }
  while (kUst - kAlt > 1) { const o = (kAlt + kUst) >> 1; if (durum(iki(o))) kUst = o; else kAlt = o; }
  let alt = iki(kUst), ust = iki(kAlt);
  for (let k = 0; k < adim; k++) { // orta yarıdan en basit kesir
    const w = ust.sub(alt).div(Q.int(4));
    const o = enBasitKesir(alt.add(w), ust.sub(w));
    if (durum(o)) alt = o; else ust = o;
  }
  // ikinci yol (Stieltjes–Hankel) bu uç noktalarda da; n > 16'da köşe katsayıları çok büyüdüğü için yalnız Routh
  const ikinci = n <= 16 ? (k) => stieltjes(k).kararli : (k) => hurwitzMi(k);
  const kA = kharitonov(p, alt).map(ikinci), kU = kharitonov(p, ust).map(ikinci);
  if (!kA.every(Boolean) || kU.every(Boolean)) throw new Error('ic hata: tolerans iki yol');
  return { alt, ust, dusenKose: kU.findIndex((x) => !x) };
}
function yuvarlamaSinavi(p) { // katsayılar 64 bitlik ondalığa yazılınca
  p = normal(p);
  const y = p.map((c) => Q.ofDouble(c.toDouble()));
  const degisen = y.filter((c, i) => !c.eq(p[i])).length;
  const s = sinav(y, { hizli: true });
  return { katsayi: y, degisen, hukum: s.hukum, sag: s.sag, eksen: s.eksen, sol: s.sol };
}

// ------------------------------------------------------------------ denetim döngüsü kurulumu (kapalı çevrim polinomu)
function kapaliCevrim(kip, g) { // g: { N, D (artan Q), K | Kp, Ki, Kd }
  const s = [Q.zero, Q.one];
  if (kip === 'kazanc') return topla(g.D, olcekle(g.N, g.K));
  if (kip === 'pid') {
    if (!g.Ki.isZero()) return topla(carp(s, g.D), carp([g.Ki, g.Kp, g.Kd], g.N));
    return topla(g.D, carp([g.Kp, g.Kd], g.N));
  }
  throw new Error('bilinmeyen kip');
}
function pidAile(g, parametre) { // seçilen kazanç dışındakiler sabit: A + K·B
  const s = [Q.zero, Q.one], s2 = [Q.zero, Q.zero, Q.one];
  if (parametre === 'Kp') return g.Ki.isZero() ? { A: topla(g.D, carp([Q.zero, g.Kd], g.N)), B: g.N } : { A: topla(carp(s, g.D), carp([g.Ki, Q.zero, g.Kd], g.N)), B: carp(s, g.N) };
  if (parametre === 'Ki') return { A: topla(carp(s, g.D), carp([Q.zero, g.Kp, g.Kd], g.N)), B: g.N };
  if (parametre === 'Kd') return g.Ki.isZero() ? { A: topla(g.D, olcekle(g.N, g.Kp)), B: carp(s, g.N) } : { A: topla(carp(s, g.D), carp([g.Ki, g.Kp], g.N)), B: carp(s2, g.N) };
  throw new Error('bilinmeyen parametre');
}

// ------------------------------------------------------------------ çizim için kökler (yalnız gösterim; kayan nokta)
function aberth(p) {
  p = kirp(p); const n = p.length - 1; if (n < 1) return [];
  let z0 = 0; while (z0 < p.length && p[z0].isZero()) z0++;
  const c = p.slice(z0).map((x) => x.toNumber());
  const kokler = []; for (let i = 0; i < z0; i++) kokler.push([0, 0]);
  const m = c.length - 1; if (m < 1) return kokler;
  const lc = c[m];
  const a = c.map((x) => x / lc);
  let R = 0; for (let i = 0; i < m; i++) R = Math.max(R, Math.pow(Math.abs(a[i]), 1 / (m - i)));
  R = Math.max(R, 1e-12);
  const z = []; for (let k = 0; k < m; k++) { const t = 2 * Math.PI * k / m + 0.4; z.push([R * Math.cos(t), R * Math.sin(t)]); }
  const cm = (x, y) => [x[0] * y[0] - x[1] * y[1], x[0] * y[1] + x[1] * y[0]];
  const cd = (x, y) => { const d = y[0] * y[0] + y[1] * y[1]; return [(x[0] * y[0] + x[1] * y[1]) / d, (x[1] * y[0] - x[0] * y[1]) / d]; };
  const deg = (x) => { let f = [1, 0], fp = [0, 0]; for (let i = m - 1; i >= 0; i--) { fp = [fp[0] * x[0] - fp[1] * x[1] + f[0], fp[0] * x[1] + fp[1] * x[0] + f[1]]; f = [f[0] * x[0] - f[1] * x[1] + a[i], f[0] * x[1] + f[1] * x[0]]; } return [f, fp]; };
  for (let it = 0; it < 800; it++) {
    let enb = 0;
    for (let k = 0; k < m; k++) {
      const [f, fp] = deg(z[k]);
      if (f[0] === 0 && f[1] === 0) continue;
      const oran = cd(f, fp);
      let top = [0, 0];
      for (let j = 0; j < m; j++) if (j !== k) { const d = [z[k][0] - z[j][0], z[k][1] - z[j][1]]; const t = cd([1, 0], d); top = [top[0] + t[0], top[1] + t[1]]; }
      const pay = cm(oran, top);
      const w = cd(oran, [1 - pay[0], -pay[1]]);
      if (!Number.isFinite(w[0]) || !Number.isFinite(w[1])) continue;
      z[k] = [z[k][0] - w[0], z[k][1] - w[1]];
      enb = Math.max(enb, Math.hypot(w[0], w[1]) / Math.max(1e-300, Math.hypot(z[k][0], z[k][1])));
    }
    if (enb < 1e-15) break;
  }
  return kokler.concat(z);
}

// ------------------------------------------------------------------ makbuz
function kanonik(x) {
  if (Array.isArray(x)) return '[' + x.map(kanonik).join(',') + ']';
  if (x && typeof x === 'object') return '{' + Object.keys(x).sort().map((k) => JSON.stringify(k) + ':' + kanonik(x[k])).join(',') + '}';
  return JSON.stringify(x);
}
async function sha256hex(metin) {
  const veri = new TextEncoder().encode(metin);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const h = await crypto.subtle.digest('SHA-256', veri);
    return Array.from(new Uint8Array(h)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  return require('crypto').createHash('sha256').update(Buffer.from(veri)).digest('hex');
}
const yaz = (p) => kirp(p).map((c) => c.toString());
const ucYaz = (u) => (u === null ? null : (u.tam ? { tam: u.tam.toString(), kapali: !!u.kapali } : { l: u.l.toString(), r: u.r.toString(), kapali: false }));
async function makbuz(r) { // r: lab'ın topladığı tam sonuç
  const s = r.sinav;
  const kesin = s.n <= PIVOT_TAM_SINIR;
  const govde = {
    tur: 'kararlilik_sertifikasi', surum: SURUM, kip: r.kip, girdi: r.girdi, polinom: yaz(s.p),
    sonuc: { hukum: s.hukum, sag: s.sag, eksen: s.eksen, sol: s.sol, gercel: s.gercel,
      routh: s.routh.duzenli ? { duzenli: true, isaret: s.routh.isaret, sutun: kesin ? routhSutun(s.p).sutun.map(String) : null } : { duzenli: false, satir: s.routh.satir },
      hankel: { kararli: s.stieltjes.kararli, m: s.stieltjes.m, m1: s.stieltjes.m1,
        isaretH: s.stieltjes.minorH.map((x) => (x > 0n ? 1 : x < 0n ? -1 : 0)), isaretH1: s.stieltjes.minorH1.map((x) => (x > 0n ? 1 : x < 0n ? -1 : 0)),
        pH: kesin ? pivotlar(s.stieltjes.minorH, s.stieltjes.L).map(String) : null, pH1: kesin ? pivotlar(s.stieltjes.minorH1, s.stieltjes.L).map(String) : null } },
    sonum: r.sonum ? { alt: r.sonum.alt.toString(), ust: r.sonum.ust.toString() } : null,
    tolerans: r.tolerans ? { t: r.tolerans.t.toString(), kararli: r.tolerans.kararli, koseler: r.tolerans.koseler.map((k) => ({ katsayi: yaz(k.katsayi), hukum: k.hukum })) } : null,
    enBuyukTolerans: r.enBuyukTolerans ? { alt: r.enBuyukTolerans.alt.toString(), ust: r.enBuyukTolerans.ust.toString() } : null,
    aralik: r.aralik ? { parametre: r.aralik.parametre, bos: r.aralik.bos || null, A: yaz(r.aralik.A), B: yaz(r.aralik.B), delta: yaz(r.aralik.delta || []),
      adaylar: r.aralik.adaylar.map((x) => (x.tam ? { tam: x.tam.toString(), kaynak: x.kaynak } : { l: x.l.toString(), r: x.r.toString(), kaynak: x.kaynak })),
      testler: r.aralik.testler.map((t) => ({ K: t.K.toString(), hukum: t.hukum })),
      araliklar: r.aralik.araliklar.map((a) => ({ sol: ucYaz(a.sol), sag: ucYaz(a.sag), ornek: a.ornek ? a.ornek.toString() : null })) } : null,
    yuvarlama: r.yuvarlama ? { degisen: r.yuvarlama.degisen, hukum: r.yuvarlama.hukum, sag: r.yuvarlama.sag, katsayi: yaz(r.yuvarlama.katsayi) } : null,
  };
  return { govde, sha256: await sha256hex(kanonik(govde)) };
}

// ------------------------------------------------------------------ hazır örnekler (artan katsayılar üretir)
function esnekYapi(m, zeta, aralik) { // Π_{k=0}^{m−1} (s² + 2ζω_k s + ω_k²), ω_k = 1 + aralik·k
  let p = [Q.one];
  for (let k = 0; k < m; k++) { const w = Q.one.add(aralik.mul(Q.int(k))); p = carp(p, [w.mul(w), Q2.mul(zeta).mul(w), Q.one]); }
  return p;
}

// ------------------------------------------------------------------ dışa aktarım
Object.assign(kok, { SURUM, EN_FAZLA_DERECE, PIVOT_TAM_SINIR, Q, kirp, derece, topla, cikar, carp, olcekle, turev, bolKalan, tamBol, ilkel, monik, ebob,
  degerle, yansit, kaydir, kisaYaz, polYaz, cozumle, tamsayiya, kaydirT, hurwitzMiT, routhSutunT, zincirT, bareissMinor, pivotlar, sturmZinciri, kokSay, gercelKokCokluk, cauchyIndeks, ayrikKisimlar, eksensizSay, routhSutun, hurwitzMi,
  kokSayimi, stieltjes, sinav, enBasitKesir, kokAyir, detQ, hurwitzMatris, newtonInterpolasyon, deltaPolinomu, parametreAraligi, sonumPayi, kharitonov,
  toleransSinavi, enBuyukTolerans, kharitonovT, yuvarlamaSinavi, kapaliCevrim, pidAile, aberth, kanonik, sha256hex, makbuz, esnekYapi });
})(typeof module !== 'undefined' && module.exports ? module.exports : (self.KararlilikMotor = self.KararlilikMotor || {}));
