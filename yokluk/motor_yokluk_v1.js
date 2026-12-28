/* motor_yokluk_v1.js — Yokluk İspatı Motoru · Impossibility-proof engine
 * Mehmet Akif Oltulu, 2026. Tüm hakları saklıdır. PolyForm Noncommercial 1.0.0
 *
 * Soru: z_1 = 1 ve |z_j| >= 1 olan bir diziliş, duvarın altına inebilir mi?
 *   F(z) = max_{2<=k<=n+1} |z_1^k + ... + z_n^k|.  Erdős Problemi #973'ün niceliği
 *   Δ*_n = inf F(z)'dir. 8 <= n <= 30 için kesin değer yayımlandı (veri/kesin_v1.json).
 *
 * Bu motor DUVARI KURMAZ, duvarı KULLANIR. Alt sınırın nasıl kanıtlandığı burada yoktur;
 * burada olan tek şey, kullanıcının verdiği dizilişin değerini yuvarlamasız ölçmektir.
 *
 * Yuvarlama neden yok: z_j = a + b·i gaussian kesir ise z_j^k de gaussian kesirdir, dolayısıyla
 *   S_k = Σ_j z_j^k gaussian kesir ve |S_k|² = (Re S_k)² + (Im S_k)² TAM KESİRDİR.
 *   Karşılaştırma F² ile L² arasında yapılır (L = yayımlanmış alt uç), yani karekök hiç alınmaz.
 *   Bütün aritmetik BigInt kesirdir; ölçümde yuvarlama yoktur. Çizim ve canlı gösterge için
 *   ayrıca 64 bitlik hızlı yol vardır ve o yol makbuza GİRMEZ (tahmin diye etiketlenir).
 *
 * Kapsam sınırı: motor "duvar aşılamaz" demez; "senin bu dizilişin duvarı aşmadı" der ve bunu
 *   tam aritmetikle kanıtlar. Duvarın kendisi [1,2]'de kanıtlanmıştır.
 */
(function (kok) {
'use strict';
const SURUM = 'motor_yokluk_v1.0';

// ------------------------------------------------------------------ BigInt kesir
function mut(a) { return a < 0n ? -a : a; }
function ebob(a, b) { a = mut(a); b = mut(b); while (b) { const t = a % b; a = b; b = t; } return a; }

/** kesir: [pay, payda], payda > 0, sadeleşmiş */
function kes(n, d) {
  if (d === undefined) d = 1n;
  if (d === 0n) throw new Error('payda sifir');
  if (d < 0n) { n = -n; d = -d; }
  if (n === 0n) return [0n, 1n];
  const g = ebob(n, d) || 1n;
  return g === 1n ? [n, d] : [n / g, d / g];
}
const kTopla = (a, b) => kes(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
const kCikar = (a, b) => kes(a[0] * b[1] - b[0] * a[1], a[1] * b[1]);
const kCarp  = (a, b) => kes(a[0] * b[0], a[1] * b[1]);
const kKiyas = (a, b) => { const x = a[0] * b[1] - b[0] * a[1]; return x > 0n ? 1 : (x < 0n ? -1 : 0); };
const kYaz   = (a) => (a[1] === 1n ? a[0].toString() : a[0] + '/' + a[1]);
const kSifir = [0n, 1n], kBir = [1n, 1n];

function kesirOku(s) {
  const m = String(s).trim().match(/^(-?\d+)(?:\/(\d+))?$/);
  if (!m) throw new Error('kesir okunamadi: ' + String(s).slice(0, 40));
  return kes(BigInt(m[1]), m[2] === undefined ? 1n : BigInt(m[2]));
}

/** ondalık metni tam kesre çevirir: "0.1467..." -> [pay, 10^hane] */
function ondalikOku(s) {
  s = String(s).trim().replace(/[\u2212\u2013]/g, '-');
  const m = s.match(/^([+-]?)(\d*)(?:\.(\d*))?$/);
  if (!m || (m[2] === '' && (m[3] === undefined || m[3] === ''))) throw new Error('ondalik okunamadi: ' + s.slice(0, 40));
  const isaret = m[1] === '-' ? -1n : 1n;
  const tam = m[2] || '0', kesr = m[3] || '';
  return kes(BigInt(tam + kesr) * isaret, 10n ** BigInt(kesr.length));
}

/** 64 bitlik ondalığın TAM değeri (yaklaşıklık yok) */
function ondanKesir(x) {
  if (!Number.isFinite(x)) throw new Error('sayi sonlu degil');
  if (x === 0) return kSifir;
  let e = 0n, y = x;
  while (!Number.isInteger(y)) { y *= 2; e += 1n; }
  return kes(BigInt(y), 2n ** e);
}

/** kesri d haneli ondalığa YUVARLAMADAN kırpar (aşağı doğru); yalnız gösterim için */
function kesirYazOndalik(a, d) {
  const neg = a[0] < 0n;
  let n = mut(a[0]);
  const tam = n / a[1];
  let kalan = n % a[1];
  let s = (neg ? '-' : '') + tam.toString();
  if (d > 0) {
    const olc = 10n ** BigInt(d);
    const kesrBas = (kalan * olc) / a[1];
    s += '.' + kesrBas.toString().padStart(d, '0');
  }
  return s;
}

// ------------------------------------------------------------------ gaussian kesir: z = a + b i
const gKes  = (a, b) => ({ a, b });
const gTopla = (x, y) => gKes(kTopla(x.a, y.a), kTopla(x.b, y.b));
const gCarp  = (x, y) => gKes(kCikar(kCarp(x.a, y.a), kCarp(x.b, y.b)), kTopla(kCarp(x.a, y.b), kCarp(x.b, y.a)));
/** |z|² tam kesir */
const gNormKare = (x) => kTopla(kCarp(x.a, x.a), kCarp(x.b, x.b));

// ------------------------------------------------------------------ ölçüm
/**
 * Dizilişin değerini TAM ölçer.
 * @param {Array<{a:string,b:string}>} dizilis  her nokta gaussian kesir (pay/payda metinleri)
 * @returns {{n, FKare, enBuyukK, SKare:Array, normKare:Array, duvarDisi:Array}}
 *   FKare   : F(z)² tam kesir
 *   enBuyukK: F'yi veren k
 *   SKare[k]: |S_k|² tam kesir, k = 2..n+1
 *   normKare[j]: |z_j|² tam kesir
 *   duvarDisi: |z_j|² < 1 olan noktaların sırası (kısıt ihlali)
 */
function olc(dizilis) {
  const n = dizilis.length;
  if (n < 1) throw new Error('dizilis bos');
  if (n > 64) throw new Error('n cok buyuk (en fazla 64)');
  const z = dizilis.map((p) => gKes(kesirOku(p.a), kesirOku(p.b)));

  // kısıt: |z_j| >= 1  <=>  |z_j|² >= 1
  const normKare = z.map(gNormKare);
  const duvarDisi = [];
  for (let j = 0; j < n; j++) if (kKiyas(normKare[j], kBir) < 0) duvarDisi.push(j);

  // kuvvetler: z_j^k, k = 1..n+1 — yinelemeli, her adımda tam
  const kuv = z.map((x) => ({ ...x }));           // z_j^1
  const SKare = new Array(n + 2).fill(null);
  let FKare = kSifir, enBuyukK = 2;

  for (let k = 1; k <= n + 1; k++) {
    if (k > 1) for (let j = 0; j < n; j++) { const y = gCarp(kuv[j], z[j]); kuv[j].a = y.a; kuv[j].b = y.b; }
    if (k < 2) continue;
    let S = gKes(kSifir, kSifir);
    for (let j = 0; j < n; j++) S = gTopla(S, kuv[j]);
    const mk = gNormKare(S);
    SKare[k] = mk;
    if (kKiyas(mk, FKare) > 0) { FKare = mk; enBuyukK = k; }
  }
  return { n, FKare, enBuyukK, SKare, normKare, duvarDisi };
}

// ------------------------------------------------------------------ duvarla karşılaştırma
/**
 * Yayımlanmış alt uç L ile karşılaştırır. Kayıt: L < Δ*_n < L + 10^-50.
 * Karekök alınmaz: F² ile (L+10^-50)² karşılaştırılır.
 * @returns {{kirildi:boolean, kesin:boolean, pay:Array, payOndalik:string}}
 *   kirildi : F² < L²  (duvarın ALTINA inildi — kanıtlı sayıya göre imkânsız)
 *   kesin   : F² > (L+10^-50)²  (duvarın kesinlikle ÜSTÜNDE)
 *   pay     : F² − (L+10^-50)²  tam kesir
 */
function duvarlaKiyas(FKare, L_ondalik, genislik_us) {
  const L = ondalikOku(L_ondalik);
  const U = kTopla(L, kes(1n, 10n ** BigInt(genislik_us)));   // üst uç
  const LK = kCarp(L, L), UK = kCarp(U, U);
  const kirildi = kKiyas(FKare, LK) < 0;
  const kesin   = kKiyas(FKare, UK) > 0;
  const pay = kCikar(FKare, UK);
  return { kirildi, kesin, pay, payOndalik: kesirYazOndalik(pay, 60) };
}

// ------------------------------------------------------------------ hızlı yol (yalnız canlı gösterge; makbuza girmez)
/** 64 bitlikle F(z) tahmini. TAHMİNDİR; ölçüm değildir. */
function hizliF(noktalar) {
  const n = noktalar.length;
  let F = 0, kEn = 2;
  const ax = noktalar.map((p) => p.x), ay = noktalar.map((p) => p.y);
  const px = ax.slice(), py = ay.slice();
  for (let k = 1; k <= n + 1; k++) {
    if (k > 1) for (let j = 0; j < n; j++) { const nx = px[j] * ax[j] - py[j] * ay[j]; py[j] = px[j] * ay[j] + py[j] * ax[j]; px[j] = nx; }
    if (k < 2) continue;
    let sx = 0, sy = 0;
    for (let j = 0; j < n; j++) { sx += px[j]; sy += py[j]; }
    const m = Math.hypot(sx, sy);
    if (m > F) { F = m; kEn = k; }
  }
  return { F, k: kEn };
}

// ------------------------------------------------------------------ makbuz gövdesi
function kanonik(x) {
  if (Array.isArray(x)) return '[' + x.map(kanonik).join(',') + ']';
  if (x !== null && typeof x === 'object') return '{' + Object.keys(x).sort().map((k) => JSON.stringify(k) + ':' + kanonik(x[k])).join(',') + '}';
  return JSON.stringify(x);
}
async function sha256(metin) {
  const b = new TextEncoder().encode(metin);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', b));
    let s = ''; for (const x of h) s += x.toString(16).padStart(2, '0');
    return s;
  }
  const c = require('crypto');
  return c.createHash('sha256').update(Buffer.from(b)).digest('hex');
}

/**
 * Deneme makbuzu kurar. Makbuzda YALNIZ kullanıcının dizilişi, ölçülen tam değerler ve
 * yayımlanmış duvar kaydı bulunur; yöntem hakkında hiçbir şey bulunmaz.
 */
async function makbuzKur(dizilis, duvarKaydi) {
  const o = olc(dizilis);
  const k = duvarlaKiyas(o.FKare, duvarKaydi.L, duvarKaydi.genislik_us);
  const govde = {
    tur: 'yokluk-deneme/v1',
    n: o.n,
    dizilis: dizilis.map((p) => ({ a: kYaz(kesirOku(p.a)), b: kYaz(kesirOku(p.b)) })),
    olcum: {
      F_kare: kYaz(o.FKare),
      en_buyuk_k: o.enBuyukK,
      S_kare: o.SKare.map((x, i) => (i < 2 ? null : kYaz(x))).slice(2),
      norm_kare: o.normKare.map(kYaz),
      duvar_disi: o.duvarDisi
    },
    duvar: { n: duvarKaydi.n, L: duvarKaydi.L, genislik_us: duvarKaydi.genislik_us, kaynak: duvarKaydi.kaynak },
    hukum: {
      kisit_saglandi: o.duvarDisi.length === 0,
      duvar_kirildi: k.kirildi,
      duvarin_ustunde_kesin: k.kesin,
      pay_F2_eksi_U2: kYaz(k.pay)
    },
    surum: SURUM
  };
  const muhur = await sha256(kanonik(govde));
  return { govde, muhur };
}

const dis = { SURUM, kes, kesirOku, ondalikOku, ondanKesir, kesirYazOndalik, kTopla, kCikar, kCarp, kKiyas, kYaz,
              gKes, gTopla, gCarp, gNormKare, olc, duvarlaKiyas, hizliF, kanonik, sha256, makbuzKur };
if (typeof module !== 'undefined' && module.exports) module.exports = dis; else kok.YoklukMotor = dis;
})(typeof globalThis !== 'undefined' ? globalThis : this);
