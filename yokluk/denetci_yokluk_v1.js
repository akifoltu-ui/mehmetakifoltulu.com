/* denetci_yokluk_v1.js — Yokluk makbuzu denetçisi · Impossibility-receipt checker
 * Mehmet Akif Oltulu, 2026. Tüm hakları saklıdır. PolyForm Noncommercial 1.0.0
 *
 * Motordan AYRI yazıldı; motorun hiçbir işlevini çağırmaz ve motorun yolunu kullanmaz:
 *   1) mühür   : kanonik gövdenin SHA-256'sı makbuzdakiyle aynı mı
 *   2) biçim   : alanlar, türler, n ile dizilişin uzunluğu
 *   3) kısıt   : her nokta için |z_j|² >= 1 (kendi kesir aritmetiğiyle yeniden)
 *   4) kuvvet  : S_k = Σ_j z_j^k, k = 2..n+1 — BİNOM AÇILIMIYLA değil, ikili kuvvet almayla
 *                (motor ardışık çarpıyor; burada kare-al-çarp ile, yani başka bir yolla)
 *   5) deger   : F² = max_k |S_k|² ve onu veren k, makbuzdakiyle birebir
 *   6) duvar   : L < Δ*_n < L + 10^-g kaydına göre F² ile L² ve (L+10^-g)² kıyası
 *   7) hüküm   : makbuzdaki üç bayrak ölçümle uyuşuyor mu
 * Bütün aritmetik tamsayıdır (BigInt); yuvarlama yoktur.
 *
 * Denetçi duvarın KENDİSİNİ kanıtlamaz — duvar yayımlanmış kayıttır (makbuzda kaynağı yazar).
 * Denetçinin kanıtladığı: "bu diziliş bu değeri verir ve bu değer duvarın altında değildir".
 */
(function (kok) {
'use strict';
const SURUM = 'denetci_yokluk_v1.0';

const mut = (a) => (a < 0n ? -a : a);
function ebob(a, b) { a = mut(a); b = mut(b); while (b) { const t = a % b; a = b; b = t; } return a; }
function K(n, d) {
  if (d === undefined) d = 1n;
  if (d === 0n) throw new Error('payda sifir');
  if (d < 0n) { n = -n; d = -d; }
  if (n === 0n) return [0n, 1n];
  const g = ebob(n, d) || 1n;
  return g === 1n ? [n, d] : [n / g, d / g];
}
const topla = (a, b) => K(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
const cikar = (a, b) => K(a[0] * b[1] - b[0] * a[1], a[1] * b[1]);
const carp  = (a, b) => K(a[0] * b[0], a[1] * b[1]);
const kiyas = (a, b) => { const x = a[0] * b[1] - b[0] * a[1]; return x > 0n ? 1 : (x < 0n ? -1 : 0); };
const yaz   = (a) => (a[1] === 1n ? a[0].toString() : a[0] + '/' + a[1]);
const BIR = [1n, 1n], SIFIR = [0n, 1n];

function oku(s) {
  const m = String(s).match(/^(-?\d+)(?:\/(\d+))?$/);
  if (!m) throw new Error('kesir okunamadi: ' + String(s).slice(0, 40));
  return K(BigInt(m[1]), m[2] === undefined ? 1n : BigInt(m[2]));
}
function ondalik(s) {
  const m = String(s).trim().match(/^([+-]?)(\d*)(?:\.(\d*))?$/);
  if (!m || (m[2] === '' && (m[3] === undefined || m[3] === ''))) throw new Error('ondalik okunamadi');
  const i = m[1] === '-' ? -1n : 1n, t = m[2] || '0', f = m[3] || '';
  return K(BigInt(t + f) * i, 10n ** BigInt(f.length));
}

// gaussian: {a, b}
const gC = (x, y) => ({ a: cikar(carp(x.a, y.a), carp(x.b, y.b)), b: topla(carp(x.a, y.b), carp(x.b, y.a)) });
const gT = (x, y) => ({ a: topla(x.a, y.a), b: topla(x.b, y.b) });
const gN = (x) => topla(carp(x.a, x.a), carp(x.b, x.b));

/** z^e — kare-al-çarp (motorun ardışık çarpımından FARKLI yol) */
function gUs(z, e) {
  let sonuc = { a: BIR, b: SIFIR }, taban = { a: z.a, b: z.b }, k = e;
  while (k > 0) {
    if (k & 1) sonuc = gC(sonuc, taban);
    taban = gC(taban, taban);
    k >>= 1;
  }
  return sonuc;
}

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
  return require('crypto').createHash('sha256').update(Buffer.from(b)).digest('hex');
}

/**
 * @param {{govde:object, muhur:string}} makbuz
 * @returns {Promise<{karar:'GECERLI'|'RED', kapilar:Array<{ad,sonuc,not}>}>}
 */
async function denetle(makbuz) {
  const kapilar = [];
  // ADLAR: kapı kimliği sabit (makbuz biçiminin parçası), görünen ad iki dilli
  const AD = { muhur:['mühür','seal'], bicim:['biçim','format'], norm_kare:['|z|²','|z|²'],
               kisit:['kısıt','constraint'], S_kare:['kuvvet toplamları','power sums'],
               deger:['değer','value'], duvar_payi:['duvar payı','wall margin'],
               hukum:['hüküm','verdict'], 'n araligi':['n aralığı','range of n'],
               cozumleme:['çözümleme','parsing'], OLAGANUSTU:['OLAĞANÜSTÜ','EXTRAORDINARY'] };
  let hepsi = true;
  const kapi = (ad, sonuc, tr, en) => {
    const a = AD[ad] || [ad, ad];
    kapilar.push({ ad, ad_tr: a[0], ad_en: a[1], sonuc, not: tr || '', not_en: (en !== undefined ? en : (tr || '')) });
    if (!sonuc) hepsi = false;
    return sonuc;
  };

  try {
    if (!makbuz || typeof makbuz !== 'object') throw new Error('makbuz okunamadi');
    const g = makbuz.govde, m = makbuz.muhur;

    // 0) BOYUT — pahalı hiçbir iş yapılmadan ÖNCE. Kötü niyetli bir dosya
    //    kanonikleştirme ve SHA-256 adımında sayfayı kilitleyebilirdi (ölçüldü:
    //    n = 4000 ve 20.000 haneli kesirle sayfa 12 sn yanıt vermedi). Bu kapı
    //    o işi hiç başlatmaz. Sınırlar yayımlanmış aralığın (n = 8…30) çok üstünde.
    // Sınırlar ÖLÇÜLDÜ, tahmin değil: geçerli bir makbuzda en uzun tam kesir
    // dizgesi n = 8'de 285, n = 20'de 720, n = 30'da 1083 karakter. Büyüme ~36·n,
    // yani n = 64 tavanında ~2400. Sınır bunun üstünde, ama sınırsız değil.
    const SIN = { n: 64, kesir: 256, dizi: 70, metin: 4000 };
    function olcu(x, derinlik) {
      if (derinlik > 8) return false;
      if (x === null || typeof x === 'number' || typeof x === 'boolean') return true;
      if (typeof x === 'string') return x.length <= SIN.metin;
      if (Array.isArray(x)) return x.length <= SIN.dizi && x.every((v) => olcu(v, derinlik + 1));
      if (typeof x === 'object') {
        const an = Object.keys(x);
        return an.length <= 40 && an.every((k) => k.length <= 40 && olcu(x[k], derinlik + 1));
      }
      return false;
    }
    const boyutTamam = !!g && typeof g === 'object'
      && Number.isInteger(g.n) && g.n >= 1 && g.n <= SIN.n
      && Array.isArray(g.dizilis) && g.dizilis.length <= SIN.n
      && g.dizilis.every((pp) => pp && typeof pp === 'object'
           && typeof pp.a === 'string' && typeof pp.b === 'string'
           && pp.a.length <= SIN.kesir && pp.b.length <= SIN.kesir)
      && typeof m === 'string' && m.length <= 128
      && olcu(g, 0);
    kapi('boyut', boyutTamam,
      boyutTamam ? 'n ≤ ' + SIN.n + ', her kesir ≤ ' + SIN.kesir + ' hane — sınırlar içinde'
                 : 'makbuz sınırların dışında (n, dizi uzunluğu ya da sayı uzunluğu)',
      boyutTamam ? 'n ≤ ' + SIN.n + ', each rational ≤ ' + SIN.kesir + ' chars — within limits'
                 : 'the receipt is outside the limits (n, array length, or number length)');
    if (!boyutTamam) return { karar: 'RED', kapilar };

    // 1) mühür
    const hesap = await sha256(kanonik(g));
    kapi('muhur', hesap === m, hesap === m ? '' : 'hesaplanan ' + hesap.slice(0, 16) + '… makbuzdaki ' + String(m).slice(0, 16) + '…', hesap === m ? '' : 'computed ' + hesap.slice(0, 16) + '… receipt says ' + String(m).slice(0, 16) + '…');

    // 2) biçim
    const bicim = g && g.tur === 'yokluk-deneme/v1' && Number.isInteger(g.n) && Array.isArray(g.dizilis)
      && g.dizilis.length === g.n && g.olcum && g.duvar && g.hukum;
    kapi('bicim', !!bicim, bicim ? '' : 'alanlar eksik ya da n ile diziliş uzunluğu uyuşmuyor', bicim ? '' : 'fields missing, or n does not match the configuration length');
    if (!bicim) return { karar: 'RED', kapilar };
    if (g.n < 1 || g.n > 64) { kapi('n araligi', false, 'n = ' + g.n, 'n = ' + g.n); return { karar: 'RED', kapilar }; }

    const z = g.dizilis.map((p) => ({ a: oku(p.a), b: oku(p.b) }));

    // 3) kısıt |z_j|^2 >= 1
    const nk = z.map(gN);
    const disarida = [];
    for (let j = 0; j < g.n; j++) if (kiyas(nk[j], BIR) < 0) disarida.push(j);
    const nkEsit = Array.isArray(g.olcum.norm_kare) && g.olcum.norm_kare.length === g.n
      && nk.every((x, j) => yaz(x) === String(g.olcum.norm_kare[j]));
    kapi('norm_kare', nkEsit, nkEsit ? '' : 'makbuzdaki |z_j|² değerleri yeniden hesaplananla aynı değil', nkEsit ? '' : 'the |z_j|² values in the receipt differ from the recomputed ones');
    const dEsit = JSON.stringify(disarida) === JSON.stringify(g.olcum.duvar_disi || []);
    kapi('kisit', dEsit, dEsit ? (disarida.length ? 'ihlal var: ' + disarida.join(',') : 'hepsi |z_j| ≥ 1') : 'ihlal listesi uyuşmuyor', dEsit ? (disarida.length ? 'violated at: ' + disarida.join(',') : 'all |z_j| ≥ 1') : 'the violation list does not match');

    // 4+5) S_k ve F^2 — kare-al-çarp ile
    let F = SIFIR, kEn = 2;
    const sk = [];
    for (let k = 2; k <= g.n + 1; k++) {
      let S = { a: SIFIR, b: SIFIR };
      for (let j = 0; j < g.n; j++) S = gT(S, gUs(z[j], k));
      const v = gN(S);
      sk.push(yaz(v));
      if (kiyas(v, F) > 0) { F = v; kEn = k; }
    }
    const skEsit = Array.isArray(g.olcum.S_kare) && g.olcum.S_kare.length === sk.length
      && sk.every((x, i) => x === String(g.olcum.S_kare[i]));
    kapi('S_kare', skEsit, skEsit ? (sk.length + ' kuvvet toplamı yeniden kuruldu') : 'kuvvet toplamları uyuşmuyor', skEsit ? (sk.length + ' power sums rebuilt') : 'the power sums do not match');
    const fEsit = yaz(F) === String(g.olcum.F_kare) && kEn === g.olcum.en_buyuk_k;
    kapi('deger', fEsit, fEsit ? 'F² ve k yeniden kuruldu' : 'F² ya da k uyuşmuyor', fEsit ? 'F² and k rebuilt' : 'F² or k does not match');

    // 6) duvar
    const L = ondalik(g.duvar.L);
    const U = topla(L, K(1n, 10n ** BigInt(g.duvar.genislik_us)));
    const LK = carp(L, L), UK = carp(U, U);
    const kirildi = kiyas(F, LK) < 0;
    const kesin = kiyas(F, UK) > 0;
    const pay = cikar(F, UK);
    { const t = 'F² − U² = ' + yaz(pay).slice(0, 40) + (yaz(pay).length > 40 ? '…' : ''); kapi('duvar_payi', yaz(pay) === String(g.hukum.pay_F2_eksi_U2), t, t); }

    // 7) hüküm
    const h = g.hukum;
    const hEsit = h.kisit_saglandi === (disarida.length === 0)
      && h.duvar_kirildi === kirildi
      && h.duvarin_ustunde_kesin === kesin;
    kapi('hukum', hEsit, hEsit ? (kesin ? 'duvarın KESİN üstünde' : (kirildi ? 'DUVAR KIRILDI' : 'belirsiz bantta')) : 'bayraklar ölçümle uyuşmuyor', hEsit ? (kesin ? 'strictly above the wall' : (kirildi ? 'WALL BROKEN' : 'in the undecided band')) : 'the flags do not match the measurement');

    // duvar kırıldı iddiası varsa bu olağanüstü bir iddiadır; ayrıca işaretlenir
    if (kirildi) kapi('OLAGANUSTU', true, 'bu makbuz duvarın altına inildiğini öne sürüyor — yayımlanmış kayıtla çelişir', 'this receipt claims the wall was crossed — it contradicts the published record');

  } catch (e) {
    { const t = String(e && e.message ? e.message : e); kapi('cozumleme', false, t, t); }
  }
  return { karar: hepsi ? 'GECERLI' : 'RED', kapilar };
}

const dis = { SURUM, denetle, sha256, kanonik };
if (typeof module !== 'undefined' && module.exports) module.exports = dis; else kok.YoklukDenetci = dis;
})(typeof globalThis !== 'undefined' ? globalThis : this);
