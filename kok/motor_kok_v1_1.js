/* motor_kok_v1.js — Kök Sertifikası motoru · Root-certificate engine
 * Mehmet Akif Oltulu, 2026. Tüm hakları saklıdır.
 *
 * Soru: p(x) polinomunun kökleri nerede? Kökler hiç bulunmaz.
 *   1) p'yi R(x) = p(x) / (x^z0 · c_z0) biçimine getir (R(0) = 1).
 *   2) S = R'/R = Σ (−1)^k m_k x^k  →  m_k = Σ λ_j^(k+1),  λ_j = −1/ρ_j  (ρ_j: kökler).
 *   3) H = (m_{i+j}),  H1 = (m_{i+j+1}),  boyut e = derece(R).
 *   4) Atalet (Sylvester) kesin kesirle:  n−(H1) = C (eşlenik çift sayısı),
 *      n+(H1) − C = R (farklı gerçel kök),  n−(H) − C = P (pozitif),  n+(H) − C = N (negatif).
 *   5) Negatif bir pivotun satırı w: wᵀ M w < 0 tanığı.  6) Sturm zinciriyle bağımsız sayım.
 * Bütün aritmetik BigInt kesirdir; yuvarlama yoktur.
 */
(function (kok) {
'use strict';
const SURUM = 'motor_kok_v1.1';
const EN_FAZLA_DERECE = 40;
const PIVOT_TAM_SINIR = 24; // bu dereceye kadar pivotlar kesin kesir olarak da verilir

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
// n / q0^K'yı indirger (q0 > 0). Ortak asal çarpanlar yalnız q0'ınkiler olabilir: büyük ebob gerekmez.
function q0Indirge(n, q0, K) {
  if (n === 0n) return Q.zero;
  let d = q0 ** BigInt(K);
  if (q0 !== 1n) for (;;) {
    let g = bgcd(n % q0, q0); if (g === 1n) break;
    g = bgcd(d % g, g); if (g === 1n) break;
    n /= g; d /= g;
  }
  return Q.ham(n, d);
}

// ------------------------------------------------------------------ polinomlar (artan kuvvet)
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
function ilkel(p) { // pozitif katsayıyla ölçeklenmiş tamsayı polinom (işaretler korunur)
  p = kirp(p); if (!p.length) return p;
  let L = 1n; for (const c of p) L = L / bgcd(L, c.d) * c.d;
  let G = 0n; for (const c of p) G = bgcd(G, c.n * (L / c.d));
  if (G === 0n) G = 1n;
  return p.map((c) => new Q(c.n * (L / c.d) / G, 1n));
}

// ------------------------------------------------------------------ ifade çözümleyici
// İzinli: sayılar (3, 2.5, 1/4, 1e-3), değişken (x, s ya da z), + − * / ^ ( ), örtük çarpma "2x", "(x+1)(x+2)".
function cozumle(metin, sinir) {
  const enFazla = sinir || EN_FAZLA_DERECE;
  const ham = String(metin).replace(/[\u2212\u2013]/g, '-').replace(/[·×]/g, '*').replace(/\*\*/g, '^');
  if (/,/.test(ham)) throw new Error('ondalik icin nokta kullanin (ornek 0.5); virgul kabul edilmez');
  if (/[\d.]\s+[\d.]/.test(ham)) throw new Error('iki sayi arasinda islem isareti eksik (ornek: x^2 + 3)');
  const s = ham.replace(/\s+/g, '');
  if (!s.length) throw new Error('bos ifade');
  if (s.length > 20000) throw new Error('ifade cok uzun');
  let i = 0;
  const bak = () => s[i];
  const hata = (m) => { throw new Error(m + ' (konum ' + (i + 1) + ')'); };
  const degisken = /[xXsSzZ]/;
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
    if (bak() === '(') { // ^(-23)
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

// ------------------------------------------------------------------ momentler ve Hankel
function momentler(q, adet) { // q artan, q[0] ≠ 0; m_0 … m_{adet−1}
  const e = q.length - 1, r = q.map((c) => c.div(q[0]));
  const sig = [];
  for (let k = 0; k < adet; k++) {
    let v = (k + 1 <= e) ? r[k + 1].mul(Q.int(k + 1)) : Q.zero;
    for (let j = 1; j <= Math.min(k, e); j++) v = v.sub(r[j].mul(sig[k - j]));
    sig.push(v);
  }
  return sig.map((v, k) => (k % 2 === 0 ? v : v.neg()));
}
function hankel(m, boyut, kayma) { const H = []; for (let i = 0; i < boyut; i++) { const s = []; for (let j = 0; j < boyut; j++) s.push(m[i + j + kayma]); H.push(s); } return H; }

// Sylvester ataleti: eşlik dönüşümleri E·M·Eᵀ = köşegen. E'nin satırları tanık vektörleridir.
function atalet(M0) {
  const n = M0.length;
  const M = M0.map((r) => r.slice());
  const E = []; for (let i = 0; i < n; i++) { const s = new Array(n).fill(Q.zero); s[i] = Q.one; E.push(s); }
  const pivot = [];
  let k = 0;
  for (; k < n; k++) {
    let p = -1;
    for (let i = k; i < n; i++) if (!M[i][i].isZero()) { p = i; break; }
    if (p < 0) {
      let fi = -1, fj = -1;
      ara: for (let i = k; i < n; i++) for (let j = i + 1; j < n; j++) if (!M[i][j].isZero()) { fi = i; fj = j; break ara; }
      if (fi < 0) break; // kalan blok sıfır
      // satır fi += satır fj ; sütun fi += sütun fj  →  M[fi][fi] = 2·M[fi][fj] ≠ 0
      for (let j = 0; j < n; j++) M[fi][j] = M[fi][j].add(M[fj][j]);
      for (let j = 0; j < n; j++) M[j][fi] = M[j][fi].add(M[j][fj]);
      for (let j = 0; j < n; j++) E[fi][j] = E[fi][j].add(E[fj][j]);
      p = fi;
    }
    if (p !== k) {
      [M[p], M[k]] = [M[k], M[p]];
      for (let j = 0; j < n; j++) { const t = M[j][p]; M[j][p] = M[j][k]; M[j][k] = t; }
      [E[p], E[k]] = [E[k], E[p]];
    }
    const d = M[k][k];
    const f = [];
    for (let i = k + 1; i < n; i++) f[i] = M[i][k].isZero() ? null : M[i][k].div(d);
    for (let i = k + 1; i < n; i++) {
      if (f[i] === null) continue;
      for (let j = k + 1; j < n; j++) M[i][j] = M[i][j].sub(f[i].mul(M[k][j]));
      for (let j = 0; j < n; j++) E[i][j] = E[i][j].sub(f[i].mul(E[k][j]));
    }
    for (let i = k + 1; i < n; i++) { M[i][k] = Q.zero; M[k][i] = Q.zero; }
    pivot.push(d);
  }
  let art = 0, eks = 0; const negSatir = [];
  pivot.forEach((d, i) => { if (d.sign() > 0) art++; else if (d.sign() < 0) { eks++; negSatir.push(i); } });
  return { pivot, art, eks, sifir: n - art - eks, E, negSatir };
}
// ------------------------------------------------------------------ tamsayı yol (hızlı): kesir yok, ebob yok
// q tamsayı, ilkel, q0 > 0 olsun.  u_k = (k+1)·q_{k+1}·q0^k − Σ_{j=1..k} q_j·q0^{j−1}·u_{k−j}  (tamsayı)
// m_k = (−1)^k u_k / q0^{k+1}.  Böylece H = (1/q0)·D̃·U·D̃,  H1 = (−1/q0²)·D̃·U1·D̃,  D̃ = diag((−1)^i/q0^i),
// U = (u_{i+j}), U1 = (u_{i+j+1}).  Atalet(H) = Atalet(U); Atalet(H1) = Atalet(U1)'in işaret çevrilmişi.
function tamMomentler(qi, adet) {
  const e = qi.length - 1, q0 = qi[0], us = [1n];
  for (let k = 1; k <= adet; k++) us.push(us[k - 1] * q0);
  const u = [];
  for (let k = 0; k < adet; k++) {
    let v = (k + 1 <= e) ? BigInt(k + 1) * qi[k + 1] * us[k] : 0n;
    for (let j = 1; j <= Math.min(k, e); j++) v -= qi[j] * us[j - 1] * u[k - j];
    u.push(v);
  }
  return u;
}
// Kesirsiz Chebyshev (Hankel için O(n²)): τ_{k,l} = D_k·σ_{k,l} tamsayıdır, D_{k+1} = τ_{k,k} (öncü minörler).
//   c_k = D_{k−1}·τ_{k−1,k} − D_k·τ_{k−2,k−1}
//   τ_{k,l} = [D_k·D_{k−1}·τ_{k−1,l+1} − c_k·τ_{k−1,l} − D_k²·τ_{k−2,l}] / D_{k−1}²   (bölme tam)
// Tanık polinomu π̃_k = D_k·π_k aynı yinelemeyle; π̃_kᵀ·M·π̃_k = D_k·D_{k+1}.
// D_{k+1} = 0 olursa: satırın tamamı sıfırsa rank = k (kalan blok sıfır); değilse "kırıldı" → Bareiss.
function hankelKesirsiz(mu, n) {
  const ust = 2 * n - 2, D = [1n], c = [];
  const sifirSatir = (s, k) => { for (let l = k; l <= ust - k; l++) if (s[l] !== 0n) return false; return true; };
  let sPP = null, sP = mu.slice(0, ust + 1);
  if (sP[0] === 0n) return sifirSatir(sP, 0) ? { D: [], rank: 0, kirildi: false, c } : { kirildi: true };
  D.push(sP[0]);
  for (let k = 1; k < n; k++) {
    const Dk = D[k], Dk1 = D[k - 1];
    const ck = Dk1 * sP[k] - (k >= 2 ? Dk * sPP[k - 1] : 0n);
    c[k] = ck;
    const a = Dk * Dk1, b = Dk * Dk, bol = Dk1 * Dk1;
    const sN = [];
    for (let l = k; l <= ust - k; l++) {
      let v = a * sP[l + 1] - ck * sP[l];
      if (k >= 2) v -= b * sPP[l];
      sN[l] = bol === 1n ? v : v / bol;
    }
    if (sN[k] === 0n) {
      if (!sifirSatir(sN, k)) return { kirildi: true };
      return { D: D.slice(1), rank: k, kirildi: false, c };
    }
    D.push(sN[k]);
    sPP = sP; sP = sN;
  }
  return { D: D.slice(1), rank: n, kirildi: false, c };
}
function dikPolinomTam(D, c, k, n) { // π̃_k katsayıları (artan), uzunluk n
  let pm = [], p = [1n];
  for (let j = 1; j <= k; j++) { // π̃_j = [D_j·D_{j−1}·t·π̃_{j−1} − c_j·π̃_{j−1} − D_j²·π̃_{j−2}] / D_{j−1}²
    const Dj = D[j - 1], Dj1 = j >= 2 ? D[j - 2] : 1n; // D dizisi D_1… ile başlar
    const a = Dj * Dj1, b = Dj * Dj, bol = Dj1 * Dj1, yeni = new Array(j + 1).fill(0n);
    for (let i = 0; i < p.length; i++) { yeni[i + 1] += a * p[i]; yeni[i] -= c[j] * p[i]; }
    for (let i = 0; i < pm.length; i++) yeni[i] -= b * pm[i];
    for (let i = 0; i <= j; i++) yeni[i] = bol === 1n ? yeni[i] : yeni[i] / bol;
    pm = p; p = yeni;
  }
  while (p.length < n) p.push(0n);
  return p;
}
// Genel yol: kesirsiz (Bareiss) simetrik eliminasyon. Köşegen sıfırsa simetrik takas; hepsi sıfırsa
// satır/sütun i += j (M_ii = 2·M_ij). g_i özgün koordinatlarda tutulur: g_kᵀ·M·g_k = D_k·D_{k+1}.
function bareissAtalet(M0, istenen) { // istenen: tanığı aranan pivot işareti (+1/−1) ya da 0
  const n = M0.length, S = M0.map((r) => r.slice());
  let G = null;
  if (istenen) { G = []; for (let i = 0; i < n; i++) { const g = new Array(n).fill(0n); g[i] = 1n; G.push(g); } }
  const D = []; let tanikSatir = -1, tanikG = null;
  let onceki = 1n, k = 0;
  for (; k < n; k++) {
    let p = -1;
    for (let i = k; i < n; i++) if (S[i][i] !== 0n) { p = i; break; }
    if (p < 0) {
      let fi = -1, fj = -1;
      ara: for (let i = k; i < n; i++) for (let j = i + 1; j < n; j++) if (S[i][j] !== 0n) { fi = i; fj = j; break ara; }
      if (fi < 0) break; // kalan blok sıfır
      for (let j = k; j < n; j++) S[fi][j] += S[fj][j];
      for (let j = k; j < n; j++) S[j][fi] += S[j][fj];
      if (G) for (let j = 0; j < n; j++) G[fi][j] += G[fj][j];
      p = fi;
    }
    if (p !== k) {
      [S[p], S[k]] = [S[k], S[p]];
      for (let j = 0; j < n; j++) { const t = S[j][p]; S[j][p] = S[j][k]; S[j][k] = t; }
      if (G) [G[p], G[k]] = [G[k], G[p]];
    }
    const piv = S[k][k];
    D.push(piv);
    if (G && ((piv > 0n) === (onceki > 0n) ? 1 : -1) === istenen) { tanikSatir = k; tanikG = G[k].slice(); G = null; }
    for (let i = k + 1; i < n; i++) {
      const f = S[i][k];
      for (let j = k + 1; j < n; j++) { const v = piv * S[i][j] - f * S[k][j]; S[i][j] = onceki === 1n ? v : v / onceki; }
      if (G) for (let j = 0; j < n; j++) { const v = piv * G[i][j] - f * G[k][j]; G[i][j] = onceki === 1n ? v : v / onceki; }
      S[i][k] = 0n;
    }
    onceki = piv;
  }
  return { D, rank: k, kirildi: false, tanik: (i) => (i === tanikSatir ? tanikG : null) };
}
// Hankel ataleti (tamsayı): önce kesirsiz Chebyshev, kırılırsa Bareiss. Dönüş: öncü minörler, rank, tanık.
function hankelTamAtalet(mu, n, istenen) {
  const c = hankelKesirsiz(mu, n);
  let r;
  if (!c.kirildi) r = { D: c.D, rank: c.rank, yontem: 'chebyshev', tanik: (k) => dikPolinomTam(c.D, c.c, k, n) };
  else {
    const M = []; for (let i = 0; i < n; i++) { const s = []; for (let j = 0; j < n; j++) s.push(mu[i + j]); M.push(s); }
    const b = bareissAtalet(M, istenen || 0);
    r = { D: b.D, rank: b.rank, yontem: 'bareiss', tanik: b.tanik };
  }
  // pivot işaretleri: d_k = D_{k+1}/D_k
  r.isaret = r.D.map((x, k) => { const a = x > 0n ? 1 : -1, b = k === 0 ? 1 : (r.D[k - 1] > 0n ? 1 : -1); return a * b; });
  return r;
}
function kuadratik(M, w) { // wᵀ M w (doğrudan, bağımsız hesap)
  let t = Q.zero; const n = w.length;
  for (let i = 0; i < n; i++) { if (w[i].isZero()) continue; let s = Q.zero; for (let j = 0; j < n; j++) if (!w[j].isZero()) s = s.add(M[i][j].mul(w[j])); t = t.add(w[i].mul(s)); }
  return t;
}

// ------------------------------------------------------------------ Sturm zinciri (bağımsız ikinci yol)
function isaretSonsuz(p, arti) { const d = p.length - 1, l = p[d].sign(); return arti ? l : (d % 2 === 0 ? l : -l); }
function degisim(isaretler) { let v = 0, onceki = 0; for (const s of isaretler) { if (s === 0) continue; if (onceki !== 0 && s !== onceki) v++; onceki = s; } return v; }
function sturm(q) { // q: q(0) ≠ 0
  const zincir = [ilkel(q), ilkel(turev(q))];
  for (;;) {
    const a = zincir[zincir.length - 2], b = zincir[zincir.length - 1];
    if (b.length <= 1) break;
    const r = bolKalan(a, b).kalan;
    if (!r.length) break;
    zincir.push(ilkel(olcekle(r, Q.int(-1))));
  }
  const sinf = zincir.map((p) => isaretSonsuz(p, false));
  const s0 = zincir.map((p) => (p.length ? p[0].sign() : 0));
  const spinf = zincir.map((p) => isaretSonsuz(p, true));
  const Vm = degisim(sinf), V0 = degisim(s0), Vp = degisim(spinf);
  const e = q.length - 1, son = zincir[zincir.length - 1];
  // zincir sıfır kalanla bitti mi? (son eleman ebob ise)
  const ebobDerece = son.length - 1;
  return { N: Vm - V0, P: V0 - Vp, farkli: e - ebobDerece, uzunluk: zincir.length };
}

// ------------------------------------------------------------------ ana çözümleme
function cozum(katsayi, secenek) {
  const istenenYon = (secenek && secenek.yon) || 'oto'; // 'oto' | 'sifir' (makaledeki biçim) | 'sonsuz' (Newton toplamları)
  let p = kirp(katsayi.map(Q.of));
  if (p.length < 2) throw new Error('en az birinci dereceden bir polinom gerekli');
  const d = p.length - 1;
  if (d > EN_FAZLA_DERECE) throw new Error('derece siniri: en fazla ' + EN_FAZLA_DERECE);
  let z0 = 0; while (p[z0].isZero()) z0++;
  const q = p.slice(z0), e = q.length - 1;
  const sonuc = { surum: SURUM, derece: d, sifirKok: z0, e, katsayi: p.map(String) };
  if (e === 0) {
    Object.assign(sonuc, { yon: 'sifir', kullanilan: ['1'], N: 0, P: 0, C: 0, farkli: 0, hukum: 'YALNIZ_SIFIR', m: [], H: null, H1: null, tanik: null, sturm: null, tutarli: true });
    return sonuc;
  }
  // Yön: q(x) ya da tersi x^e·q(1/x) — kökler ρ ↔ 1/ρ; negatif, pozitif ve gerçel-dışı sınıflar ve katlılıklar
  // aynı kalır. Sayıları küçük tutmak için sabit terimi (ilkel tamsayı biçimde) küçük olan uç seçilir.
  let qi = ilkel(q).map((c) => c.n), yon = 'sifir';
  if (istenenYon === 'sonsuz' || (istenenYon === 'oto' && babs(qi[e]) < babs(qi[0]))) { qi = qi.slice().reverse(); yon = 'sonsuz'; }
  if (qi[0] < 0n) qi = qi.map((c) => -c);
  const q0 = qi[0], u = tamMomentler(qi, 2 * e);
  const m = u.map((x, k) => q0Indirge(k % 2 ? -x : x, q0, k + 1)); // m_k = (−1)^k u_k / q0^(k+1), kanonik
  const aU1 = hankelTamAtalet(u.slice(1), e, 1);
  const say = (A, cevir) => { let a = 0, b = 0; A.isaret.forEach((x) => { if (x > 0) a++; else b++; }); return cevir ? { art: b, eks: a, sifir: e - A.rank } : { art: a, eks: b, sifir: e - A.rank }; };
  const iH1 = say(aU1, true);
  const aU = hankelTamAtalet(u, e, iH1.eks > 0 ? 0 : -1);
  const iH = say(aU, false);
  const C = iH1.eks, Rg = iH1.art - C, P = iH.eks - C, N = iH.art - C;
  const farkli = Rg + 2 * C;
  const st = sturm(q); // kullanıcının kendi polinomunda (yönden bağımsız ikinci yol)
  const Cs = (st.farkli - st.N - st.P) / 2;
  // tanık: önce H1 (eksen dışı kök), sonra H (pozitif kök). w = D̃⁻¹·v,  w_i = (−1)^i·q0^i·v_i (tamsayı).
  // Değeri eliminasyondan habersiz hesaplanır: wᵀMw = Σ_s m_{s+kay}·[w*w]_s.
  const degerHesap = (w, kay) => {
    const n = w.length, cs = new Array(2 * n - 1).fill(0n);
    for (let i = 0; i < n; i++) { if (w[i] === 0n) continue; for (let j = 0; j < n; j++) if (w[j] !== 0n) cs[i + j] += w[i] * w[j]; }
    const T = 2 * n - 1 + kay, us = [1n]; for (let i = 1; i <= T; i++) us.push(us[i - 1] * q0);
    let pay = 0n;
    for (let s2 = 0; s2 < cs.length; s2++) { if (cs[s2] === 0n) continue; const t = s2 + kay; pay += (t % 2 ? -u[t] : u[t]) * cs[s2] * us[T - t - 1]; }
    return q0Indirge(pay, q0, T);
  };
  let tanik = null;
  const tanikKur = (A, kay, ad, anlam, arananIsaret) => {
    const k = A.isaret.findIndex((x) => x === arananIsaret);
    const v = A.tanik(k);
    let us = 1n; const w = v.map((x, i) => { const y = (i % 2 ? -x : x) * us; us *= q0; return y; });
    const deger = degerHesap(w, kay);
    const Dk = k === 0 ? 1n : A.D[k - 1], Dk1 = A.D[k];
    const ongoru = kay === 0 ? q0Indirge(Dk * Dk1, q0, 1) : q0Indirge(-Dk * Dk1, q0, 2);
    return { matris: ad, anlam, satir: k, yontem: A.yontem, w: w.map(String), deger: deger.toString(), degerYaklasik: deger.ondalik(12), isaret: deger.sign(), ongoruTutarli: deger.eq(ongoru) };
  };
  if (C > 0) tanik = tanikKur(aU1, 1, 'H1', 'eksen_disi', 1);
  else if (iH.eks > 0) tanik = tanikKur(aU, 0, 'H', 'pozitif', -1);
  const tutarli = (st.N === N && st.P === P && st.farkli === farkli && Cs === C && N + P === Rg && iH.sifir === iH1.sifir
    && (tanik ? (tanik.isaret < 0 && tanik.ongoruTutarli) : true));
  let hukum;
  if (C > 0) hukum = 'EKSEN_DISI';
  else if (P === 0 && z0 === 0) hukum = 'HEPSI_NEGATIF';
  else hukum = 'HEPSI_GERCEL';
  // pivotlar: H için d_k = D_{k+1}/(D_k·q0^(2k+1)); H1 için d_k = −D_{k+1}/(D_k·q0^(2k+2))  (D: tamsayı öncü minörler)
  const ozet = (A, I, kay) => {
    const pay = [], payda = [];
    A.D.forEach((x, k) => { const Dk = k === 0 ? 1n : A.D[k - 1]; let a = kay ? -x : x, b = Dk * q0 ** BigInt(2 * k + 1 + kay); if (b < 0n) { a = -a; b = -b; } pay.push(a); payda.push(b); });
    const tam = e <= PIVOT_TAM_SINIR;
    return { art: I.art, eks: I.eks, sifir: I.sifir, rank: A.rank, yontem: A.yontem,
      pivot: tam ? pay.map((a, k) => new Q(a, payda[k]).toString()) : null,
      pivotYaklasik: pay.map((a, k) => Q.ham(a, payda[k]).ondalik(8)), pivotIsaret: A.isaret.map((x) => (kay ? -x : x)) };
  };
  Object.assign(sonuc, { yon, kullanilan: qi.map(String), m: m.map(String), H: ozet(aU, iH, 0), H1: ozet(aU1, iH1, 1), N, P, C, farkli, katliFazla: e - farkli, hukum, tanik,
    sturm: { N: st.N, P: st.P, farkli: st.farkli, C: Cs, uzunluk: st.uzunluk }, tutarli });
  return sonuc;
}

// ------------------------------------------------------------------ makbuz (kanonik JSON + SHA-256)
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
async function makbuz(sonuc) {
  const govde = { tur: 'kok_sertifikasi', surum: SURUM, katsayi: sonuc.katsayi, sifirKok: sonuc.sifirKok,
    yon: sonuc.yon || null, kullanilan: sonuc.kullanilan || null, m: sonuc.m, atalet: sonuc.H ? { H: [sonuc.H.art, sonuc.H.eks, sonuc.H.sifir], H1: [sonuc.H1.art, sonuc.H1.eks, sonuc.H1.sifir] } : null,
    sayim: { N: sonuc.N, P: sonuc.P, C: sonuc.C, farkli: sonuc.farkli }, hukum: sonuc.hukum,
    tanik: sonuc.tanik ? { matris: sonuc.tanik.matris, w: sonuc.tanik.w, deger: sonuc.tanik.deger } : null,
    sturm: sonuc.sturm ? { N: sonuc.sturm.N, P: sonuc.sturm.P, farkli: sonuc.sturm.farkli } : null };
  return { govde, sha256: await sha256hex(kanonik(govde)) };
}

// ------------------------------------------------------------------ Riemann ξ: sabit noktalı kanıtlı aralıklar
// Değer = tamsayı / 10^P. Alt uç aşağı, üst uç yukarı yuvarlanır.
const P_ARALIK = 300, OLCEK = 10n ** BigInt(P_ARALIK);
function tabanBol(a, b) { // ⌊a/b⌋, b > 0
  const q = a / b; return (a % b !== 0n && a < 0n) ? q - 1n : q;
}
function tavanBol(a, b) { const q = a / b; return (a % b !== 0n && a > 0n) ? q + 1n : q; }
function aralikKesirden(x) { // Q → [⌊x·S⌋, ⌈x·S⌉]
  const a = x.n * OLCEK;
  return [tabanBol(a, x.d), tavanBol(a, x.d)];
}
function aralikOndaliktan(lo, hi) { return [aralikKesirden(Q.parse(lo))[0], aralikKesirden(Q.parse(hi))[1]]; }
const A = {
  topla: (x, y) => [x[0] + y[0], x[1] + y[1]],
  cikar: (x, y) => [x[0] - y[1], x[1] - y[0]],
  carp: (x, y) => {
    const u = [x[0] * y[0], x[0] * y[1], x[1] * y[0], x[1] * y[1]];
    let mn = u[0], mx = u[0]; for (const t of u) { if (t < mn) mn = t; if (t > mx) mx = t; }
    return [tabanBol(mn, OLCEK), tavanBol(mx, OLCEK)];
  },
  kare: (x) => {
    if (x[0] >= 0n) return A.carp(x, x);
    if (x[1] <= 0n) return A.carp([-x[1], -x[0]], [-x[1], -x[0]]);
    const m = babs(x[0]) > babs(x[1]) ? babs(x[0]) : babs(x[1]);
    return [0n, tavanBol(m * m, OLCEK)];
  },
  bol: (x, y) => {
    if (y[0] <= 0n && y[1] >= 0n) return null; // sıfır içeren payda
    const u = [];
    for (const a of [x[0], x[1]]) for (const b of [y[0], y[1]]) { u.push([a * OLCEK, b]); }
    let mn = null, mx = null;
    for (const [a, b] of u) {
      const bb = b < 0n ? -b : b, aa = b < 0n ? -a : a;
      const lo = tabanBol(aa, bb), hi = tavanBol(aa, bb);
      if (mn === null || lo < mn) mn = lo; if (mx === null || hi > mx) mx = hi;
    }
    return [mn, mx];
  },
  isaret: (x) => (x[0] > 0n ? 1 : (x[1] < 0n ? -1 : 0)),
  ondalik: (x, basamak) => new Q(x[0] + x[1], 2n * OLCEK).ondalik(basamak || 10),
  genislik: (x) => new Q(x[1] - x[0], OLCEK)
};
// Simetrik aralık matrisinde pivotsuz LDLᵀ: d_k (Schur boşlukları). Bir pivot sıfırı içerirse orada durur.
function aralikLDL(M) {
  const n = M.length, L = [], d = [];
  for (let k = 0; k < n; k++) {
    let dk = M[k][k];
    for (let j = 0; j < k; j++) dk = A.cikar(dk, A.carp(A.kare(L[k][j]), d[j]));
    d.push(dk);
    if (A.isaret(dk) === 0) return { d, durdu: k };
    L[k] = L[k] || [];
    for (let i = k + 1; i < n; i++) {
      let s = M[i][k];
      for (let j = 0; j < k; j++) s = A.cikar(s, A.carp(A.carp(L[i][j], L[k][j]), d[j]));
      L[i] = L[i] || [];
      L[i][k] = A.bol(s, dk);
    }
  }
  return { d, durdu: -1 };
}
function xiYukle(veri) { return veri.m.map(([lo, hi]) => aralikOndaliktan(lo, hi)); }
// Varsayımsal çizgi dışı dörtlü {½±δ±iγ}: z = (s−½)² düzleminde a = (δ+iγ)², ā. Katkısı m_k = 2·Re[(−1/a)^{k+1}] (kesin kesir).
function dortluMoment(delta, gamma, adet) {
  const dl = Q.of(delta), gm = Q.of(gamma);
  const r2 = dl.mul(dl).add(gm.mul(gm)); // |u|²
  // u^n = (δ + iγ)^n kesin
  let re = Q.one, im = Q.zero; const sonuc = [];
  for (let n = 1; n <= 2 * adet; n++) {
    const yre = re.mul(dl).sub(im.mul(gm)), yim = re.mul(gm).add(im.mul(dl)); re = yre; im = yim;
    if (n % 2 === 0) { // n = 2k+2
      const k = n / 2 - 1;
      const isaret = (k + 1) % 2 === 0 ? Q.one : Q.int(-1);
      sonuc.push(Q.int(2).mul(isaret).mul(re).div(r2.pow(n)));
    }
  }
  return sonuc; // m_0 … m_{adet−1}
}
function xiPivotlar(mAralik, ek) { // ek: kesin kesir katkılar (isteğe bağlı)
  const m = mAralik.map((x, k) => (ek ? A.topla(x, aralikKesirden(ek[k])) : x));
  const n = Math.floor((m.length + 1) / 2); // 12 moment → 6
  const H = [], H1 = [];
  for (let i = 0; i < n; i++) { H.push([]); H1.push([]); for (let j = 0; j < n; j++) { H[i].push(m[i + j]); H1[i].push(m[i + j + 1]); } }
  const a = aralikLDL(H), b = aralikLDL(H1);
  return { H: a.d.map((x) => ({ isaret: A.isaret(x), yaklasik: A.ondalik(x, 8), genislik: A.genislik(x).ondalik(2) })), Hdurdu: a.durdu,
           H1: b.d.map((x) => ({ isaret: A.isaret(x), yaklasik: A.ondalik(x, 8), genislik: A.genislik(x).ondalik(2) })), H1durdu: b.durdu,
           ham: { H: a.d, H1: b.d } };
}
function ilkNegatif(pv) {
  const bul = (arr) => { for (let i = 0; i < arr.length; i++) if (arr[i].isaret < 0) return i; return -1; };
  return { H: bul(pv.H), H1: bul(pv.H1) };
}

// ------------------------------------------------------------------ hazır polinomlar
function urun(kokler) { // Π (x − r), r kesir
  let p = [Q.one]; for (const r of kokler) p = carp(p, [Q.of(r).neg(), Q.one]); return p;
}
function euler(n) { // A_n(x) = Σ A(n,k) x^k, derece n−1
  let A0 = [1n];
  for (let m = 2; m <= n; m++) {
    const yeni = new Array(m).fill(0n);
    for (let k = 0; k < m; k++) yeni[k] = BigInt(k + 1) * (A0[k] || 0n) + BigInt(m - k) * (k > 0 ? (A0[k - 1] || 0n) : 0n);
    A0 = yeni;
  }
  return A0.map((c) => new Q(c, 1n));
}
function legendre(n) { // P_n, kesin katsayılar
  let p0 = [Q.one], p1 = [Q.zero, Q.one];
  if (n === 0) return p0;
  for (let k = 1; k < n; k++) { // (k+1)P_{k+1} = (2k+1) x P_k − k P_{k−1}
    const a = olcekle(carp([Q.zero, Q.one], p1), Q.int(2 * k + 1));
    const b = olcekle(p0, Q.int(k));
    const p2 = olcekle(cikar(a, b), new Q(1n, BigInt(k + 1)));
    p0 = p1; p1 = p2;
  }
  return p1;
}
function hazir(ad) {
  switch (ad) {
    case 'euler12': return euler(12);
    case 'wilkinson': return urun(Array.from({ length: 20 }, (_, k) => -(k + 1)));
    case 'wilkinson_bozuk': { const p = urun(Array.from({ length: 20 }, (_, k) => -(k + 1))); p[19] = p[19].add(new Q(1n, 2n ** 23n)); return p; }
    case 'legendre8': return legendre(8);
    case 'gizli_cift': { let p = urun(Array.from({ length: 10 }, (_, k) => -(k + 1))); const b = new Q(1n, 1000n), a = new Q(-11n, 2n); // (x−a)²+b²
      return carp(p, [a.mul(a).add(b.mul(b)), a.mul(Q.int(-2)), Q.one]); }
    case 'ayna_ici': return [Q.one, new Q(49n, 36n), new Q(7n, 18n), new Q(1n, 36n)]; // (1+z)(1+z/4)(1+z/9)
    case 'ayna_disi': return [Q.one, new Q(100320n, 9840769n), new Q(256n, 9840769n)];
    default: throw new Error('bilinmeyen hazir: ' + ad);
  }
}
function amortisor(c) { return [Q.one, Q.of(c), Q.one]; } // s² + c·s + 1  (artan: 1, c, 1)

// ------------------------------------------------------------------ dışa aktarım
Object.assign(kok, { SURUM, EN_FAZLA_DERECE, Q, kirp, derece, topla, cikar, carp, olcekle, turev, bolKalan, ilkel, cozumle,
  momentler, hankel, atalet, kuadratik, sturm, cozum, tamMomentler, hankelKesirsiz, bareissAtalet, hankelTamAtalet, kanonik, sha256hex, makbuz,
  xi: { P_ARALIK, aralikKesirden, aralikOndaliktan, A, aralikLDL, xiYukle, dortluMoment, xiPivotlar, ilkNegatif },
  hazir, amortisor, urun, euler, legendre });
})(typeof module !== 'undefined' && module.exports ? module.exports : (self.KokMotor = self.KokMotor || {}));
