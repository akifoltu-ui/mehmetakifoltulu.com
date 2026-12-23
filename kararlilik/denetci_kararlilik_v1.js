/* denetci_kararlilik_v1.js — Kararlılık Sertifikası makbuz denetçisi · Stability-certificate receipt checker
 * Mehmet Akif Oltulu, 2026. Tüm hakları saklıdır.
 *
 * Motordan ayrı yazıldı; motorun hiçbir işlevini çağırmaz ve motorun yöntemlerini kullanmaz:
 *   1) mühür:      kanonik gövdenin SHA-256'sı
 *   2) polinom:    kapalı çevrim polinomu girdiden yeniden kurulur (kendi kesir aritmetiği)
 *   3) Hurwitz:    Δ_1 … Δ_n, Hurwitz matrisinin önde gelen minörleri (Bareiss); kararlı ⇔ hepsi > 0
 *   4) Hankel:     Markov parametreleri kendi seri açılımıyla, H ve H₁ minörleri Bareiss ile
 *   5) sayım:      Δ'ların hepsi sıfırdan farklıysa sağdaki kök sayısı; eksendeki kökler ebob(Re p(iω), Im p(iω))'nin
 *                  gerçel kökleri (katlılıkla, kendi Sturm zinciriyle)
 *   6) sönüm:      p(s − alt) Hurwitz, p(s − üst) değil (kendi kaydırması)
 *   7) tolerans:   dört Kharitonov köşesi yeniden kurulur ve sınanır; en büyük toleransın iki ucu
 *   8) aralık:     Δ_{n−1}(K) n+1 noktada belirleyenle doğrulanır; adayların ayrımı Sturm ile; her ara ve uç sınanır
 *   9) yuvarlama:  her katsayı en yakın 64 bitlik sayı mı (yarım ulp içinde); yuvarlanmış polinomun kararı
 * Bütün aritmetik tamsayıdır (BigInt); yuvarlama yoktur.
 */
(function (kok) {
'use strict';
const SURUM = 'denetci_kararlilik_v1.0';
const mutlak = (a) => (a < 0n ? -a : a);
function ebob(a, b) { a = mutlak(a); b = mutlak(b); while (b) { const t = a % b; a = b; b = t; } return a; }

// ------------------------------------------------------------------ kesir: [pay, payda], payda > 0, sadeleşmiş
function kes(n, d) { if (d === undefined) d = 1n; if (d === 0n) throw new Error('payda sifir'); if (d < 0n) { n = -n; d = -d; } const g = ebob(n, d) || 1n; return [n / g, d / g]; }
function kesirOku(s) {
  const m = String(s).match(/^(-?\d+)(?:\/(\d+))?$/);
  if (!m) throw new Error('kesir okunamadi: ' + String(s).slice(0, 40));
  return kes(BigInt(m[1]), m[2] === undefined ? 1n : BigInt(m[2]));
}
const kTopla = (a, b) => kes(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
const kCikar = (a, b) => kes(a[0] * b[1] - b[0] * a[1], a[1] * b[1]);
const kCarp = (a, b) => kes(a[0] * b[0], a[1] * b[1]);
const kEsit = (a, b) => a[0] === b[0] && a[1] === b[1];
const kKiyas = (a, b) => { const x = a[0] * b[1] - b[0] * a[1]; return x > 0n ? 1 : x < 0n ? -1 : 0; };
const kYaz = (a) => (a[1] === 1n ? a[0].toString() : a[0] + '/' + a[1]);

function kanonik(x) {
  if (Array.isArray(x)) return '[' + x.map(kanonik).join(',') + ']';
  if (x !== null && typeof x === 'object') return '{' + Object.keys(x).sort().map((k) => JSON.stringify(k) + ':' + kanonik(x[k])).join(',') + '}';
  return JSON.stringify(x);
}
async function sha256(metin) {
  const b = new TextEncoder().encode(metin);
  if (typeof crypto !== 'undefined' && crypto.subtle) { const h = new Uint8Array(await crypto.subtle.digest('SHA-256', b)); let s = ''; for (const x of h) s += x.toString(16).padStart(2, '0'); return s; }
  return require('crypto').createHash('sha256').update(Buffer.from(b)).digest('hex');
}

// ------------------------------------------------------------------ kesirli polinomlar (artan)
function kpKirp(p) { let k = p.length; while (k > 0 && p[k - 1][0] === 0n) k--; return p.slice(0, k); }
function kpTopla(a, b) { const n = Math.max(a.length, b.length), r = []; for (let i = 0; i < n; i++) r.push(kTopla(a[i] || [0n, 1n], b[i] || [0n, 1n])); return kpKirp(r); }
function kpCarp(a, b) {
  if (!a.length || !b.length) return [];
  const r = []; for (let i = 0; i < a.length + b.length - 1; i++) r.push([0n, 1n]);
  for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) r[i + j] = kTopla(r[i + j], kCarp(a[i], b[j]));
  return kpKirp(r);
}
const kpOku = (dizi) => kpKirp(dizi.map(kesirOku));
const kpEsit = (a, b) => a.length === b.length && a.every((x, i) => kEsit(x, b[i]));
function tamsayiPol(p) { // aynı işaret, pozitif ölçekle tamsayı (ilkel olması gerekmez)
  p = kpKirp(p); if (!p.length) return [];
  let L = 1n; for (const c of p) L = L / (ebob(L, c[1]) || 1n) * c[1];
  let c = p.map((x) => x[0] * (L / x[1]));
  let g = 0n; for (const x of c) g = ebob(g, x); if (g > 1n) c = c.map((x) => x / g);
  if (c[c.length - 1] < 0n) c = c.map((x) => -x);
  return c;
}

// ------------------------------------------------------------------ Bareiss: önde gelen ana minörler
function minorler(M) {
  const n = M.length, A = M.map((r) => r.slice()), sonuc = [];
  let onceki = 1n;
  for (let k = 0; k < n; k++) {
    // sıfır köşegende satır değiştirme yapılmaz: ana minör gerçekten sıfırdır; kalan minörleri doğrudan hesapla
    const p = A[k][k]; sonuc.push(p);
    if (p === 0n) { for (let j = k + 1; j < n; j++) sonuc.push(dogrudanMinor(M, j + 1)); return sonuc; }
    for (let i = k + 1; i < n; i++) for (let j = k + 1; j < n; j++) A[i][j] = (A[i][j] * p - A[i][k] * A[k][j]) / onceki;
    onceki = p;
  }
  return sonuc;
}
function dogrudanMinor(M, k) { // k×k önde gelen ana minör, pivotlu kesirsiz eleme
  const A = M.slice(0, k).map((r) => r.slice(0, k)); let isaret = 1n, onceki = 1n;
  for (let c = 0; c < k; c++) {
    let p = -1; for (let r = c; r < k; r++) if (A[r][c] !== 0n) { p = r; break; }
    if (p < 0) return 0n;
    if (p !== c) { const t = A[c]; A[c] = A[p]; A[p] = t; isaret = -isaret; }
    for (let i = c + 1; i < k; i++) for (let j = c + 1; j < k; j++) A[i][j] = (A[i][j] * A[c][c] - A[i][c] * A[c][j]) / onceki;
    onceki = A[c][c];
  }
  return isaret * A[k - 1][k - 1];
}
function hurwitzMinorleri(c) { // c tamsayı artan, baş katsayı > 0; Δ_1 … Δ_n
  const n = c.length - 1; if (n < 1) return [];
  const a = (t) => (t >= 0 && t <= n ? c[t] : 0n);
  const M = [];
  for (let i = 1; i <= n; i++) { const r = []; for (let j = 1; j <= n; j++) r.push(a(n - 2 * j + i)); M.push(r); }
  return minorler(M);
}
function hurwitzKarar(c) { // c tamsayı artan
  c = c.slice(); while (c.length && c[c.length - 1] === 0n) c.pop();
  if (c.length <= 1) return { kararli: c.length === 1, delta: [] };
  if (c[c.length - 1] < 0n) c = c.map((x) => -x);
  const d = hurwitzMinorleri(c);
  return { kararli: d.every((x) => x > 0n), delta: d };
}
function sagSayisi(d) { // Δ'ların hepsi ≠ 0 ise ilk sütun işaretleri: +, Δ1, Δ2/Δ1, …
  if (d.some((x) => x === 0n)) return null;
  let onceki = 1n, isaret = [1], v = 0;
  for (const x of d) { isaret.push((x > 0n) === (onceki > 0n) ? 1 : -1); onceki = x; }
  for (let i = 1; i < isaret.length; i++) if (isaret[i] !== isaret[i - 1]) v++;
  return v;
}

// ------------------------------------------------------------------ tamsayı polinom: Sturm (eksendeki kökler için)
function kirpT(p) { let k = p.length; while (k > 0 && p[k - 1] === 0n) k--; return p.slice(0, k); }
function icerikT(p) { let g = 0n; for (const x of p) g = ebob(g, x); return g; }
function ilkelT(p) { p = kirpT(p); const g = icerikT(p); return g > 1n ? p.map((x) => x / g) : p; }
function turevT(p) { const r = []; for (let i = 1; i < p.length; i++) r.push(BigInt(i) * p[i]); return kirpT(r); }
function sozdeKalan(a, b) {
  let r = a.slice(); const db = b.length - 1, lb = b[db];
  let adim = r.length - 1 - db + 1;
  if (adim <= 0) return { r: kirpT(r), us: 0 };
  const us = adim;
  while (r.length - 1 >= db && r.length) {
    const k = r.length - 1 - db, c = r[r.length - 1];
    for (let i = 0; i < r.length; i++) r[i] *= lb;
    for (let i = 0; i <= db; i++) r[k + i] -= c * b[i];
    r = kirpT(r); adim--;
  }
  if (adim > 0) { const f = lb ** BigInt(adim); r = r.map((x) => x * f); }
  return { r, us };
}
function zincir(f0, f1) {
  const z = [ilkelT(f0)]; const g = ilkelT(f1); if (!g.length) return z; z.push(g);
  for (;;) {
    const a = z[z.length - 2], b = z[z.length - 1];
    const { r, us } = sozdeKalan(a, b);
    if (!r.length) break;
    const lb = b[b.length - 1], ters = (lb < 0n && us % 2 === 1) ? 1n : -1n;
    z.push(ilkelT(r.map((x) => x * ters)));
  }
  return z;
}
function isaretUc(p, arti) { const d = p.length - 1, l = p[d] > 0n ? 1 : -1; return arti ? l : (d % 2 === 0 ? l : -l); }
function isaretNokta(p, x) { // x = [n, d]
  const D = p.length - 1; let r = p[D], dk = 1n;
  for (let i = D - 1; i >= 0; i--) { dk *= x[1]; r = r * x[0] + p[i] * dk; }
  return r > 0n ? 1 : r < 0n ? -1 : 0;
}
function degisim(s) { let v = 0, o = 0; for (const x of s) { if (!x) continue; if (o && x !== o) v++; o = x; } return v; }
function V(z, x) { return degisim(z.map((p) => (x === '+' ? isaretUc(p, true) : x === '-' ? isaretUc(p, false) : isaretNokta(p, x)))); }
function gercelKatli(p) { // gerçel kök sayısı (katlılıkla)
  let f = ilkelT(p), t = 0, derin = 0;
  while (f.length > 1) { const z = zincir(f, turevT(f)); t += V(z, '-') - V(z, '+'); f = z[z.length - 1]; if (++derin > 300) throw new Error('derinlik'); }
  return t;
}
function eksenKokSayisi(c) { // p(iω) = A(ω) + i·B(ω); eksendeki kökler = ebob(A, B)'nin gerçel kökleri (katlılıkla)
  const A = [], B = [];
  c.forEach((x, k) => { A.push(k % 4 === 0 ? x : k % 4 === 2 ? -x : 0n); B.push(k % 4 === 1 ? x : k % 4 === 3 ? -x : 0n); });
  const a = kirpT(A), b = kirpT(B);
  if (!a.length && !b.length) throw new Error('sifir polinom');
  let g;
  if (!b.length) g = a; else if (!a.length) g = b;
  else { const z = a.length >= b.length ? zincir(a, b) : zincir(b, a); g = z[z.length - 1]; }
  return g.length > 1 ? gercelKatli(g) : 0;
}

// ------------------------------------------------------------------ Markov parametreleri ve Hankel minörleri
function hankelKarar(c) { // c tamsayı artan, baş katsayı > 0
  const n = c.length - 1;
  if (n < 1) return { kararli: true, H: [], H1: [] };
  const h = c.filter((_, i) => i % 2 === 0), g = c.filter((_, i) => i % 2 === 1);
  let N, D, atom;
  if (n % 2 === 0) { N = kirpT(g); D = kirpT(h); atom = false; } else { N = kirpT(h); D = kirpT([0n].concat(g)); atom = true; }
  if (!N.length || D.length - N.length !== 1) return { kararli: false, H: [], H1: [] };
  const m = D.length - 1, K = 2 * m + 1, d0 = D[m];
  // F(u) = N/D = Σ_j t_j u^{−j−1}; t_j·d0^{j+1} tamsayı: T_j = d0^j·N_{m−1−j} − Σ_{i<j} d0^{j−i−1}·T_i·D_{m−(j−i)}
  const Nc = (k) => (k >= 0 && k < N.length ? N[k] : 0n), Dc = (k) => (k >= 0 && k <= m ? D[k] : 0n);
  const T = [];
  for (let j = 0; j < K; j++) {
    let v = d0 ** BigInt(j) * Nc(m - 1 - j);
    for (let i = 0; i < j; i++) v -= d0 ** BigInt(j - i - 1) * T[i] * Dc(m - (j - i));
    T.push(v);
  }
  // s_j = (−1)^j t_j; H_{ab} = s_{a+b}: d0^{a+b+1}·s_{a+b} = (−1)^{a+b}·T_{a+b} — eşlenik ölçek (d0 > 0) imzayı korur
  const Hm = (boyut, kayma) => { const M = []; for (let a = 0; a < boyut; a++) { const r = []; for (let b = 0; b < boyut; b++) { const j = a + b + kayma; r.push((j % 2 ? -1n : 1n) * T[j]); } M.push(r); } return M; };
  const m1 = atom ? m - 1 : m;
  const H = minorler(Hm(m, 0)), H1 = minorler(Hm(m1, 1));
  return { kararli: H.every((x) => x > 0n) && H1.every((x) => x > 0n), H, H1 };
}

// ------------------------------------------------------------------ kapalı çevrim ve kaydırma
function kapali(kip, girdi) {
  const s = [[0n, 1n], [1n, 1n]];
  if (kip === 'polinom') return kpOku(girdi.katsayi);
  const N = kpOku(girdi.N), D = kpOku(girdi.D);
  if (kip === 'kazanc') return kpTopla(D, kpCarp(N, [kesirOku(girdi.K)]));
  if (kip === 'pid') {
    const Kp = kesirOku(girdi.Kp), Ki = kesirOku(girdi.Ki), Kd = kesirOku(girdi.Kd);
    if (Ki[0] !== 0n) return kpTopla(kpCarp(s, D), kpCarp(N, [Ki, Kp, Kd]));
    return kpTopla(D, kpCarp(N, [Kp, Kd]));
  }
  throw new Error('bilinmeyen kip');
}
function aile(kip, girdi, parametre) { // A + K·B
  const N = kpOku(girdi.N), D = kpOku(girdi.D), s = [[0n, 1n], [1n, 1n]], s2 = [[0n, 1n], [0n, 1n], [1n, 1n]];
  if (kip === 'kazanc') return { A: D, B: N };
  const Kp = kesirOku(girdi.Kp), Ki = kesirOku(girdi.Ki), Kd = kesirOku(girdi.Kd), sifir = [0n, 1n];
  if (parametre === 'Kp') return Ki[0] === 0n ? { A: kpTopla(D, kpCarp(N, [sifir, Kd])), B: N } : { A: kpTopla(kpCarp(s, D), kpCarp(N, [Ki, sifir, Kd])), B: kpCarp(s, N) };
  if (parametre === 'Ki') return { A: kpTopla(kpCarp(s, D), kpCarp(N, [sifir, Kp, Kd])), B: N };
  if (parametre === 'Kd') return Ki[0] === 0n ? { A: kpTopla(D, kpCarp(N, [Kp])), B: kpCarp(s, N) } : { A: kpTopla(kpCarp(s, D), kpCarp(N, [Ki, Kp])), B: kpCarp(s2, N) };
  throw new Error('bilinmeyen parametre');
}
function kaydir(p, sig) { // p(s − σ), kesirli
  let r = [];
  for (let i = p.length - 1; i >= 0; i--) r = kpTopla(kpCarp(r, [[-sig[0], sig[1]], [1n, 1n]]), [p[i]]);
  return r;
}
const kararliKesir = (p) => { const c = tamsayiPol(p); return c.length >= 1 && hurwitzKarar(c).kararli; };

// ------------------------------------------------------------------ 64 bitlik sayı: yarım ulp sınavı
function enYakin64Mu(y, x) { // y: makbuzdaki yuvarlanmış değer, x: kesin değer (kesir). y, x'e en yakın 64 bitlik sayı mı?
  if (x[0] === 0n) return y[0] === 0n;
  const d = y[1]; if ((d & (d - 1n)) !== 0n) return false;   // payda 2'nin kuvveti olmalı
  const m = mutlak(y[0]); if (m === 0n) return false;
  if ((y[0] < 0n) !== (x[0] < 0n)) return false;
  let mm = m; while ((mm & 1n) === 0n) mm >>= 1n;
  if (mm.toString(2).length > 53) return false;              // anlamlı kısım 53 biti aşamaz
  const k = BigInt(d.toString(2).length - 1);                 // y = ±m / 2^k
  const e = m.toString(2).length - 1 - Number(k);             // 2^e ≤ |y| < 2^(e+1)
  if (e < -1022 || e > 1023) return false;
  const ust2 = (u) => (u >= 0 ? [1n << BigInt(u), 1n] : [1n, 1n << BigInt(-u)]);
  const ulp = ust2(e - 52);
  const fark = kCikar(y, x);                                    // y − x
  const ikiKati = [mutlak(fark[0]) * 2n, fark[1]];
  // |y| tam 2'nin kuvveti ve |x| < |y| ise alttaki aralık yarı genişliktedir
  const ikininKuvveti = mm === 1n;
  const asagi = (y[0] > 0n) ? kKiyas(x, y) < 0 : kKiyas(x, y) > 0;
  const aralik = (ikininKuvveti && asagi) ? ust2(e - 53) : ulp;
  const c = kKiyas(ikiKati, aralik);
  if (c < 0) return true;
  if (c > 0) return false;
  // tam yarıda: anlamlı kısım (ulp ölçeğinde) çift olmalı
  const us = e - 52;
  const an = us >= 0 ? m / (d << BigInt(us)) : (m << BigInt(-us)) / d;
  return (an & 1n) === 0n;
}

// ------------------------------------------------------------------ denetim
async function denetle(mk) {
  const sonuc = [];
  const ekle = (ad, ok, ayrinti) => sonuc.push({ ad, ok: !!ok, ayrinti: ayrinti || {} });
  try {
    if (!mk || !mk.govde || typeof mk.sha256 !== 'string') throw new Error('makbuz bicimi');
    const g = mk.govde;
    if (g.tur !== 'kararlilik_sertifikasi') throw new Error('makbuz turu');
    const ozet = await sha256(kanonik(g));
    ekle('muhur', ozet === mk.sha256, { beklenen: mk.sha256.slice(0, 16), hesaplanan: ozet.slice(0, 16) });
    // polinom
    const p = kapali(g.kip, g.girdi);
    const pMk = kpOku(g.polinom);
    const isaretli = (q) => (q.length && q[q.length - 1][0] < 0n ? q.map((x) => [-x[0], x[1]]) : q);
    ekle('polinom', kpEsit(isaretli(p), pMk), { derece: pMk.length - 1 });
    const c = tamsayiPol(pMk), n = c.length - 1;
    // Hurwitz (yol A'nın bağımsız karşılığı)
    const hk = hurwitzKarar(c);
    const s = g.sonuc;
    ekle('hurwitz', hk.kararli === (s.hukum === 'kararli'), { kararli: hk.kararli, minor: hk.delta.length, sifir: hk.delta.filter((x) => x === 0n).length });
    // Hankel (yol B)
    const hb = hankelKarar(c);
    const isr = (x) => (x > 0n ? 1 : x < 0n ? -1 : 0);
    const hankelOk = hb.kararli === (s.hukum === 'kararli') && hb.kararli === s.hankel.kararli
      && (!s.hankel.isaretH || s.hankel.isaretH.every((v, i) => i >= hb.H.length || v === isr(hb.H[i])))
      && (!s.hankel.isaretH1 || s.hankel.isaretH1.every((v, i) => i >= hb.H1.length || v === isr(hb.H1[i])));
    ekle('hankel', hankelOk, { H: hb.H.length, H1: hb.H1.length });
    // sayım
    const sag = sagSayisi(hk.delta);
    const eksen = eksenKokSayisi(c);
    const sayimOk = s.sag + s.eksen + s.sol === n && eksen === s.eksen && (sag === null ? true : (sag === s.sag && s.eksen === 0))
      && (s.hukum === 'kararli' ? s.sag === 0 && s.eksen === 0 : s.hukum === 'sinirda' ? s.sag === 0 && s.eksen > 0 : s.sag > 0);
    ekle('sayim', sayimOk, { sag: sag === null ? 'tekil' : sag, eksen });
    // sönüm payı
    if (g.sonum) {
      const a = kesirOku(g.sonum.alt), u = kesirOku(g.sonum.ust);
      ekle('sonum', kKiyas(a, u) < 0 && kararliKesir(kaydir(pMk, a)) && !kararliKesir(kaydir(pMk, u)), { alt: g.sonum.alt.slice(0, 30), ust: g.sonum.ust.slice(0, 30) });
    }
    // tolerans
    if (g.tolerans || g.enBuyukTolerans) {
      const kose = (t) => { const alt = pMk.map((x) => kCikar(x, kCarp([mutlak(x[0]), x[1]], t))), ust = pMk.map((x) => kTopla(x, kCarp([mutlak(x[0]), x[1]], t)));
        const desen = [[0, 0, 1, 1], [1, 1, 0, 0], [0, 1, 1, 0], [1, 0, 0, 1]]; return desen.map((d) => pMk.map((_, k) => (d[k % 4] === 0 ? alt[k] : ust[k]))); };
      let ok = true;
      if (g.tolerans) {
        const t = kesirOku(g.tolerans.t), ks = kose(t);
        ks.forEach((k, i) => { const mkK = kpOku(g.tolerans.koseler[i].katsayi); if (!kpEsit(kpKirp(k), mkK)) ok = false; if (kararliKesir(k) !== (g.tolerans.koseler[i].hukum === 'kararli')) ok = false; });
        if (g.tolerans.kararli !== ks.every(kararliKesir)) ok = false;
      }
      if (g.enBuyukTolerans) {
        const a = kesirOku(g.enBuyukTolerans.alt), u = kesirOku(g.enBuyukTolerans.ust);
        if (!(kKiyas(a, u) < 0) || !kose(a).every(kararliKesir) || kose(u).every(kararliKesir)) ok = false;
      }
      ekle('tolerans', ok, {});
    }
    // parametre aralığı
    if (g.aralik) {
      const ar = g.aralik;
      const { A, B } = aile(g.kip, g.girdi, ar.parametre);
      let ok = kpEsit(A, kpOku(ar.A)) && kpEsit(B, kpOku(ar.B));
      if (ar.bos === 'sifir_kok') { // a_0(K) ≡ 0: her K'de s = 0 kökü var, kararlı küme boş
        const sabitSifir = (P) => !P.length || P[0][0] === 0n;
        ekle('aralik', ok && sabitSifir(A) && sabitSifir(B) && ar.araliklar.length === 0, { bos: true });
      } else {
      const nA = Math.max(A.length, B.length) - 1;
      const Kpol = (K) => kpTopla(A, kpCarp(B, [K]));
      // Δ_{n−1}(K): n+1 noktada bağımsız belirleyen
      const delta = kpOku(ar.delta);
      const deger = (P, K) => { let r = [0n, 1n]; for (let i = P.length - 1; i >= 0; i--) r = kTopla(kCarp(r, K), P[i]); return r; };
      for (let j = 0; j <= nA && ok; j++) {
        const K = kes(BigInt(2 * j - 3), 7n);
        const pk = Kpol(K); const cc = []; for (let i = 0; i <= nA; i++) cc.push(pk[i] || [0n, 1n]);
        let L = 1n; for (const x of cc) L = L / (ebob(L, x[1]) || 1n) * x[1];
        const tam = cc.map((x) => x[0] * (L / x[1]));
        const at = (t) => (t >= 0 && t <= nA ? tam[t] : 0n);
        let dv;
        if (nA < 2) dv = [1n, 1n];
        else { const M = []; for (let i = 1; i < nA; i++) { const r = []; for (let jj = 1; jj < nA; jj++) r.push(at(nA - 2 * jj + i)); M.push(r); } dv = kes(dogrudanMinor(M, nA - 1), L ** BigInt(nA - 1)); }
        if (!kEsit(deger(delta, K), dv)) ok = false;
      }
      // adaylar: Δ köklerinin sayısı ve her aralıkta tek kök
      const dT = tamsayiPol(delta);
      if (ok && dT.length > 1) {
        const z = zincir(dT, turevT(dT));
        const toplam = V(z, '-') - V(z, '+');
        const dAday = ar.adaylar.filter((x) => x.kaynak.includes('delta'));
        if (dAday.length !== toplam) ok = false;
        for (const x of dAday) {
          if (x.tam !== undefined) { if (isaretNokta(dT, kesirOku(x.tam)) !== 0) ok = false; }
          else { const l = kesirOku(x.l), r = kesirOku(x.r); if (V(z, l) - V(z, r) !== 1 || isaretNokta(dT, r) === 0) ok = false; }
        }
      }
      // sınama noktaları: her ara için bir nokta, kararı bağımsız
      const adayUcu = (x, sol) => (x.tam !== undefined ? kesirOku(x.tam) : kesirOku(sol ? x.l : x.r));
      for (const t of ar.testler) { const K = kesirOku(t.K); const pk = Kpol(K); const kk = pk.length ? kararliKesir(pk) : false; if (kk !== (t.hukum === 'kararli')) ok = false; }
      const aralar = ar.adaylar.length + 1, testAra = ar.testler.filter((t) => !ar.adaylar.some((x) => x.tam !== undefined && kEsit(kesirOku(x.tam), kesirOku(t.K))));
      if (testAra.length < aralar) ok = false;
      for (let i = 0; i + 1 < ar.adaylar.length; i++) {
        const u1 = adayUcu(ar.adaylar[i], false), u2 = adayUcu(ar.adaylar[i + 1], true);
        if (!testAra.some((t) => { const K = kesirOku(t.K); return kKiyas(K, u1) > 0 && kKiyas(K, u2) < 0; })) ok = false;
      }
      // en sol ve en sağ aralar da sınanmış olmalı
      if (ar.adaylar.length) {
        const ilk = adayUcu(ar.adaylar[0], true), son = adayUcu(ar.adaylar[ar.adaylar.length - 1], false);
        if (!testAra.some((t) => kKiyas(kesirOku(t.K), ilk) < 0) || !testAra.some((t) => kKiyas(kesirOku(t.K), son) > 0)) ok = false;
      }
      // her kararlı aralığın örnek noktası kararlı
      for (const a of ar.araliklar) if (a.ornek && !kararliKesir(Kpol(kesirOku(a.ornek)))) ok = false;
      // kapsama: bir ara sınama noktası, kararlıysa bir aralığın içinde, değilse hiçbirinin içinde değil
      const icinde = (K) => ar.araliklar.some((a) => {
        const solOk = a.sol === null || (a.sol.tam !== undefined ? (kKiyas(K, kesirOku(a.sol.tam)) > 0 || (a.sol.kapali && kKiyas(K, kesirOku(a.sol.tam)) === 0)) : kKiyas(K, kesirOku(a.sol.r)) > 0);
        const sagOk = a.sag === null || (a.sag.tam !== undefined ? (kKiyas(K, kesirOku(a.sag.tam)) < 0 || (a.sag.kapali && kKiyas(K, kesirOku(a.sag.tam)) === 0)) : kKiyas(K, kesirOku(a.sag.l)) < 0);
        return solOk && sagOk;
      });
      for (const t of ar.testler) if (icinde(kesirOku(t.K)) !== (t.hukum === 'kararli')) ok = false;
      // aralık uçları adaylardan biri olmalı
      const adayMi = (u) => ar.adaylar.some((x) => (u.tam !== undefined ? x.tam !== undefined && x.tam === u.tam : x.l === u.l && x.r === u.r));
      for (const a of ar.araliklar) { if (a.sol !== null && !adayMi(a.sol)) ok = false; if (a.sag !== null && !adayMi(a.sag)) ok = false; }
      ekle('aralik', ok, { aday: ar.adaylar.length, sinama: ar.testler.length });
      }
    }
    // yuvarlama
    if (g.yuvarlama) {
      const y = kpOku(g.yuvarlama.katsayi);
      let ok = y.length === pMk.length && y.every((v, i) => enYakin64Mu(v, pMk[i]));
      const cy = tamsayiPol(y); const hy = hurwitzKarar(cy);
      if (hy.kararli !== (g.yuvarlama.hukum === 'kararli')) ok = false;
      const sy = sagSayisi(hy.delta); if (sy !== null && sy !== g.yuvarlama.sag) ok = false;
      ekle('yuvarlama', ok, { hukum: g.yuvarlama.hukum, sag: g.yuvarlama.sag });
    }
  } catch (err) {
    ekle('bicim', false, { hata: String(err.message || err) });
  }
  return { surum: SURUM, ok: sonuc.length > 0 && sonuc.every((x) => x.ok), sonuc };
}

Object.assign(kok, { SURUM, denetle, kanonik, sha256, hurwitzKarar, hankelKarar, eksenKokSayisi, enYakin64Mu, kesirOku });
})(typeof module !== 'undefined' && module.exports ? module.exports : (self.KararlilikDenetci = self.KararlilikDenetci || {}));
