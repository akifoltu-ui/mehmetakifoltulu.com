/* baglama_denetci_v1 — Kaynak-bağlama makbuzu denetçisi · Source-binding receipt checker
 * Makbuz türü kaynak-baglama/v1 (bağdaştırıcı text-grounding.source-binding 1.0.0); kural seti R3 (ONKAYIT_v2_0_A3), K = 3, saat kipi 'var'.
 * Mehmet Akif Oltulu, 2026. Tüm hakları saklıdır.
 *
 * Üreticiden (kaynak_baglama_v1.py, baglama_v3.py) ayrı yazıldı; üreticinin hiçbir işlevini çağırmaz. Kurallar ön-kayıttaki tanımlardır,
 * burada JavaScript'te baştan kurulur. Python düzenli ifadelerinin anlamı (\b \w \s \d . $) pyKaynak ile birebir kurulur.
 * v1.7 makbuzunun okuyucuları (kesir, kanonik JSON, SHA-256, Nn, katlama, cümle listesi, kimlik, alıntı ve sayı desenleri) denetci_hal_v1.3'ten
 * satır satır kopyalandı (aşağıdaki @KOPYA bölümü; kaynak dosya değişmedi).
 *
 * Girdi: { makbuz: { sha256, govde }, girdi_metin: { cevap, kaynak, talimat }, v17: { sha256, govde } }
 * Sınanan kalemler:
 *   1) mühür      kanonik gövdenin SHA-256'sı makbuzdakiyle aynı mı
 *   2) sürüm      sürüm, bağdaştırıcı, kural seti, sınır cümleleri; denetçinin sözlük dosyaları kural setindeki parmak izleriyle aynı mı
 *   3) girdi      cevap, kaynak, talimat SHA-256'sı; görev ve dil; v1.7 makbuzu denetci_hal_v1.3 ile baştan denetlenir
 *   4) yeniden    kaynak birimleri, yapı birimleri, her cümlenin konumu, çapaları, bağlam çapaları, kararı, eksik çapaları, hüküm ve sayım
 *   5) tanık      her kabulde: en çok K birim, gerekli her çapa kapsanır, sayı–ad eşleşmesi sağlanır, destek listesi doğru
 *   6) gövde      tanıklar dahil bütün gövde, baştan kurulan gövdeyle kanonik olarak aynı mı
 * Durum: kalemlerin hepsi geçerse gövdedeki durum; biri düşerse TAMPERED_OR_INVALID.
 */
(function (kok) {
'use strict';
const SURUM = 'baglama_denetci_v1';
const MAKBUZ_SURUM = 'kaynak-baglama/v1';
const ADAPTOR = { id: 'text-grounding.source-binding', version: '1.0.0', model_agnostic: true };
const KURAL = {
  ad: 'R3', K: 3, saat_kipi: 'var', birim: 'cumle (a.m./p.m. birlesik)',
  on_kayit_md5: '95d039b6701d3fe0a55a9db753ba5c58', on_kayit_sha256: '393fa7042094f7e0762da78eb4e83402e569b77bc207875493482cf4e7a459cf',
  arac_md5: '975efc7066a04f0272982fc264cf047e', arac_sha256: '1a2e4962b6942c11c9a744ccabfe234320a53ed07b3d9a00fb1ca46987d0f0ca',
  sozluk: { aff_md5: 'ba0d8ffb6886794521270d653820025b', dic_md5: '3e2d8d8dde79faabe88283c1063a6ee7',
    aff_sha256: '70fe5778717d097ce2f3326baaa5c1e4d2206d81a5a81d3ea8e11c4770806dd5', dic_sha256: '829a043cf078d1e80e886289a13823454977f442a239a859d2133ea61944aa60', bicim: 137063 },
  beyan: { H1: 'Ret_et 408/670 >= 2 x Isaret_et 62/670 TUTTU', H2: 'Ret_ets 230/5200 = %4.4 TUTTU', H3: '41/41 TUTTU',
    H4: 'yanlis kaynak Ret 3373/3996 = %84.4 TUTTU', kayit: 'BAGLAMA_v3.txt md5 c40bba8694c75a759544462e8873771b' },
};
const SINIR = [
  { tr: 'Kapsam: bağlama, cümledeki çapaların (sayı, alıntı, kimlik, ad, özellik, saat) gösterilen kaynak birimlerinde bulunduğunu doğrular; cümlenin anlamı bir sonraki katmanın konusudur.',
    en: "Scope: binding verifies that the sentence's anchors (numbers, quotes, identifiers, names, attributes, hours) occur in the shown source units; the meaning of the sentence is the subject of the next layer." },
  { tr: 'Kural seti R3, Yelp biçimli yapılı kaynaklarda (RAGTruth Data2txt) ön-kayıtlı sınavı geçti; başka görevlerde durum MODEL_MISMATCH_RISK olarak yazılır.',
    en: 'Rule set R3 passed its pre-registered test on Yelp-format structured sources (RAGTruth Data2txt); for other tasks the state is written as MODEL_MISMATCH_RISK.' },
  { tr: 'Çapası olan cümleler bağlanır; çapası olmayan cümleler PARTIAL_BLIND_SPOT olarak işaretlenir.',
    en: 'Sentences with anchors are bound; sentences without anchors are marked PARTIAL_BLIND_SPOT.' },
  { tr: 'En yüksek durum VERIFIED_CONDITIONAL; negatif kontroller kural seti düzeyinde ön-kayıtla ölçüldü (kural.beyan).',
    en: 'The highest state is VERIFIED_CONDITIONAL; negative controls were measured at rule-set level under pre-registration (kural.beyan).' },
  { tr: 'Görev, dil ve talimat üreticinin beyanıdır ve SHA-256 ile mühürlüdür; talimatta geçen ad ve alıntılar bağlam çapası sayılır, talimat asıl istemle talimat_sha256 üzerinden sınanır.',
    en: 'Task, language and instruction are declared by the producer and sealed with SHA-256; names and quotes found in the instruction count as context anchors, and the instruction is checked against the original prompt through talimat_sha256.' },
];
const DURUMLAR = ['TAMPERED_OR_INVALID', 'FAILED_NEGATIVE_CONTROL', 'MODEL_MISMATCH_RISK', 'UNSUPPORTED_PRIOR', 'PARTIAL_BLIND_SPOT', 'VERIFIED_CONDITIONAL', 'VERIFIED_UNCONDITIONAL'];
const GOREVLER = new Set(['Data2txt', 'QA', 'Summary']);

// ------------------------------------------------------------------ @KOPYA denetci_hal_v1.3
// kaynak: denetci_hal_v1_3.js md5 c2fda6323022e94724ab3d9a7ab950f8, satirlar 27-29, 36-36, 60-70, 72-81, 89-100, 140-141, 151-152, 279-291, 298-316, 328-355
const mut = (a) => (a < 0n ? -a : a);
function ebob(a, b) { a = mut(a); b = mut(b); while (b) { const t = a % b; a = b; b = t; } return a; }
function Q(p, q) { if (q === undefined) q = 1n; if (q === 0n) throw new Error('payda sifir'); if (q < 0n) { p = -p; q = -q; } const g = ebob(p, q) || 1n; return [p / g, q / g]; }
function qOku(s) { const m = String(s).match(/^(-?[0-9]+)(?:\/([0-9]+))?$/); if (!m) throw new Error('kesir okunamadi: ' + String(s).slice(0, 30)); return Q(BigInt(m[1]), m[2] ? BigInt(m[2]) : 1n); }
function kanonik(x) {
  if (Array.isArray(x)) return '[' + x.map(kanonik).join(',') + ']';
  if (x !== null && typeof x === 'object') return '{' + Object.keys(x).sort().map((k) => JSON.stringify(k) + ':' + kanonik(x[k])).join(',') + '}';
  return JSON.stringify(x);
}
async function sha256(metin) {
  const b = new TextEncoder().encode(metin);
  if (typeof crypto !== 'undefined' && crypto.subtle) return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', b))).map((x) => x.toString(16).padStart(2, '0')).join('');
  return require('crypto').createHash('sha256').update(Buffer.from(b)).digest('hex');
}

const kp = (s) => Array.from(s);
const dilim = (c, b, e) => c.slice(b, e).join('');
const BOS = /[\t\n\v\f\r \u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]+/gu;
const BOS1 = /^[\t\n\v\f\r \u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]$/u;
function Nn(s) {
  let t = s.normalize('NFC').replace(/[\u201C\u201D\u201E\u201F\u00AB\u00BB\u2033]/gu, '"').replace(/[\u2018\u2019\u201A\u201B\u2032]/gu, "'").replace(/[\u2013\u2014\u2212]/gu, '-').replace(BOS, ' ');
  if (t.startsWith(' ')) t = t.slice(1);
  if (t.endsWith(' ')) t = t.slice(0, -1);
  return t;
}
const DESEN = {
  tr: [/^[0-9]{1,3}(?:\.[0-9]{3})+(?:,[0-9]+)?$/u, /^[0-9]+,[0-9]+$/u, /^[0-9]+\.[0-9]+$/u, /^[0-9]+$/u],
  en: [/^[0-9]{1,3}(?:,[0-9]{3})+(?:\.[0-9]+)?$/u, /^[0-9]+\.[0-9]+$/u, /^[0-9]+,[0-9]+$/u, /^[0-9]+$/u],
};
function govdeDeger(t, bicim) {
  const D = DESEN[bicim]; if (!D.some((r) => r.test(t))) return null;
  let tam = t, kes = '';
  if (D[0].test(t)) { const parca = t.split(bicim === 'tr' ? ',' : '.'); tam = parca[0].split(bicim === 'tr' ? '.' : ',').join(''); kes = parca[1] || ''; }
  else if (t.indexOf(',') >= 0) { const p = t.split(','); tam = p[0]; kes = p[1]; }
  else if (t.indexOf('.') >= 0) { const p = t.split('.'); tam = p[0]; kes = p[1]; }
  return [Q(BigInt(tam + kes), 10n ** BigInt(kes.length)), kes.length];
}
const kG = (t) => t.toLowerCase().split('i\u0307').join('i'); // ONKAYIT_v1_7 D3, genel katlama
const kT = (t) => t.split('I').join('\u0131').split('\u0130').join('i').toLowerCase(); // D3, Türkçe katlama
const katlaF = (t, f) => f(t).replace(/[^\p{L}\p{N} ]/gu, ' ').split(' ').filter(Boolean).join(' ');
const katlaIkisi = (q, s) => [kG, kT].some((f) => { const a = katlaF(q, f); return !!a && (' ' + katlaF(s, f) + ' ').includes(' ' + a + ' '); });
function cumleListesi(cevap) {
  const c = kp(cevap), kes = [];
  for (let i = 0; i < c.length; i++) {
    if ('.!?\u2026'.includes(c[i]) && (i + 1 === c.length || BOS1.test(c[i + 1]))) kes.push(i + 1);
    if (c[i] === '\n') kes.push(i + 1);
  }
  kes.push(c.length); kes.sort((a, b) => a - b);
  const r = []; let b = 0;
  for (const e of kes) { if (e <= b) continue; let x = b, y = e; while (x < y && BOS1.test(c[x])) x++; while (y > x && BOS1.test(c[y - 1])) y--; if (y > x) r.push([x, y]); b = e; }
  return r;
}

// ------------------------------------------------------------------ v1.2: denetçinin kendi taraması (ONKAYIT_v1_6_1 §2)
const BOSLUK_SINIFI = '\\t\\n\\v\\f\\r \\u00A0\\u1680\\u2000-\\u200A\\u2028\\u2029\\u202F\\u205F\\u3000\\uFEFF';
const KIMLIK_DESEN = [
  ['doi', new RegExp('10\\.[0-9]{4,9}(?:\\.[0-9]+)*/[^' + BOSLUK_SINIFI + '"\'<>\\[\\](){}]+', 'gu')],
  ['arxiv', /(?:[aA][rR][xX][iI][vV]:[ \t]?|[aA][rR][xX][iI][vV]\.[oO][rR][gG]\/(?:abs|pdf)\/)([0-9]{4}\.[0-9]{4,5}|[a-z-]+(?:\.[A-Z]{2})?\/[0-9]{7})(v[0-9]+)?/gu],
  ['isbn', /ISBN(?:-1[03])?:?[ \t]?(97[89](?:[- ]?[0-9]){10}|[0-9](?:[- ]?[0-9]){8}[- ]?[0-9Xx])(?![0-9Xx])/gu],
  ['url', new RegExp('https?://[^' + BOSLUK_SINIFI + '<>"\']+', 'gu')],
];
function kimlikTara(t) { // [{tur, b, e}] UTF-16; isbn dışında sondaki noktalama atılır
  const r = [];
  for (const [tur, re] of KIMLIK_DESEN) {
    re.lastIndex = 0; let m;
    while ((m = re.exec(t))) { let n = m[0].length; if (tur !== 'isbn') { const s = m[0].match(/[.,;:!?]+$/u); if (s) n -= s[0].length; } r.push({ tur, b: m.index, e: m.index + n }); }
  }
  return r;
}
const satirBol = (t) => { const r = []; let b = 0; for (const st of t.split('\n')) { r.push([b, st]); b += st.length + 1; } return r; };
const TEK_SATIR = '\\r?\\n(?!\\r?\\n)|\\r(?!\\n)';
const TIRNAK_DESEN = [/"([^"\n]{1,2000})"/gu, new RegExp('\u201C((?:[^\u201D\\r\\n]|' + TEK_SATIR + '){1,2000})\u201D', 'gu'),
  new RegExp('\u201E((?:[^\u201C\u201D\\r\\n]|' + TEK_SATIR + '){1,2000})[\u201C\u201D]', 'gu'), new RegExp('\u00AB((?:[^\u00BB\\r\\n]|' + TEK_SATIR + '){1,2000})\u00BB', 'gu')];
const DISLA_DESEN = [/(?<![0-9])[0-9]{4}-[0-9]{2}-[0-9]{2}(?![0-9])/gu, /(?<![0-9])[0-9]{1,2}[./-][0-9]{1,2}[./-][0-9]{2,4}(?![0-9])/gu,
  /(?<![0-9])[0-9]{1,2}:[0-9]{2}(?::[0-9]{2})?(?![0-9])/gu, /\[[0-9]{1,3}(?:[,\-\u2013][0-9]{1,3})*\]/gu];
const SAYI_DESEN = {
  tr: /(?<![0-9.,])([+\-\u2212]?)([0-9]{1,3}(?:\.[0-9]{3})+(?:,[0-9]+)?|[0-9]+,[0-9]+|[0-9]+\.[0-9]+|[0-9]+)(?![0-9]|[.,][0-9])/gu,
  en: /(?<![0-9.,])([+\-\u2212]?)([0-9]{1,3}(?:,[0-9]{3})+(?:\.[0-9]+)?|[0-9]+\.[0-9]+|[0-9]+,[0-9]+|[0-9]+)(?![0-9]|[.,][0-9])/gu,
};
const ONDE_HARF = /[0-9A-Za-z\u00C0-\u024F]/u;
function sayiTara(t, bicim) { // [{b, e, deger, hane, birim}] UTF-16
  const yasak = [];
  for (const re of DISLA_DESEN) { re.lastIndex = 0; let m; while ((m = re.exec(t))) yasak.push([m.index, m.index + m[0].length]); }
  for (const k of kimlikTara(t)) yasak.push([k.b, k.e]);
  for (const [b, st] of satirBol(t)) { const m = st.match(/^[ \t]*[0-9]{1,3}[.)][ \t]/u); if (m) yasak.push([b, b + m[0].length]); }
  const r = [], re = SAYI_DESEN[bicim]; re.lastIndex = 0; let m;
  while ((m = re.exec(t))) {
    let b = m.index, e = m.index + m[0].length, isr = m[1];
    if (isr && b > 0 && ONDE_HARF.test(t[b - 1])) { b += 1; isr = ''; }
    if (yasak.some(([x, y]) => b < y && x < e)) continue;
    const gd = govdeDeger(m[2], bicim); if (!gd) throw new Error('sayi govdesi okunamadi');
    let [deger, hane] = gd, birim = '';
    const sonra = t.slice(e, e + 40).match(/^[ \t]?%|^[ \t]+(?:[Pp]ercent|[Pp]er cent)(?![A-Za-z])/u);
    if (sonra) { birim = '%'; e += sonra[0].length; }
    else if (b > 0 && t[b - 1] === '%') { birim = '%'; b -= 1; }
    else { const once = t.slice(Math.max(0, b - 12), b).match(/(?:yüzde|Yüzde|YÜZDE)[ \t]+$/u); if (once) { birim = '%'; b -= once[0].length; } }
    if (isr === '-' || isr === '\u2212') deger = Q(-deger[0], deger[1]);
    r.push({ b, e, deger, hane, birim });
  }
  return r;
}
// ------------------------------------------------------------------ @KOPYA sonu

// ------------------------------------------------------------------ Python düzenli ifadeleri (re, str kalıpları) → JavaScript (u bayrağı)
const PW = '\\p{L}\\p{N}_';                                                                                    // Python \w: harf, sayı, alt çizgi
const PS = '\\t\\n\\v\\f\\r \\x1c-\\x1f\\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000';   // Python \s: str.isspace
const PB = '(?:(?<=[' + PW + '])(?![' + PW + '])|(?<![' + PW + '])(?=[' + PW + ']))';                         // Python \b
function pyKaynak(src) {
  let o = '', sinif = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === '\\') {
      const x = src[++i];
      if (x === undefined) throw new Error('desen sonunda ters bolu');
      if (x === 'w') o += sinif ? PW : '[' + PW + ']';
      else if (x === 's') o += sinif ? PS : '[' + PS + ']';
      else if (x === 'd') o += '\\p{Nd}';
      else if ('WSDbBAZ'.includes(x)) {
        if (sinif) throw new Error('sinif icinde desteklenmeyen kacis \\' + x);
        if (x === 'W') o += '[^' + PW + ']'; else if (x === 'S') o += '[^' + PS + ']'; else if (x === 'D') o += '\\P{Nd}'; else if (x === 'b') o += PB;
        else throw new Error('desteklenmeyen kacis \\' + x);
      } else if (/[0-9A-Za-z]/.test(x)) o += '\\' + x;
      else if ('^$\\.*+?()[]{}|/'.includes(x) || (sinif && x === '-')) o += '\\' + x;
      else o += x;                                                                                              // \" \' \- \& gibi: düz karakter
      continue;
    }
    if (sinif) { if (c === ']') sinif = false; o += c; continue; }
    if (c === '[') { sinif = true; o += '['; if (src[i + 1] === '^') { o += '^'; i++; } if (src[i + 1] === ']') { o += '\\]'; i++; } continue; }
    if (c === '(' && src.startsWith('(?P<', i)) { o += '(?<'; i += 3; continue; }
    if (c === '.') { o += '[^\\n]'; continue; }                                                                // Python . : satır sonu dışında her şey
    if (c === '$') { o += '(?=\\n?$)'; continue; }                                                             // Python $ : sonda ya da sondaki \n'den önce
    o += c;
  }
  if (sinif) throw new Error('kapanmamis sinif');
  return o;
}
class P {   // py: Python kalıbının kendisi (sınavda Python'un rx.pattern'iyle karşılaştırılır)
  constructor(src, bayrak = '') {
    this.py = src; this.bayrak = bayrak; const s = pyKaynak(src);
    this.g = new RegExp(s, 'gu' + bayrak); this.y = new RegExp(s, 'yu' + bayrak); this.t = new RegExp('(?:' + s + ')(?![\\s\\S])', 'yu' + bayrak);
  }
  hepsi(s) { const r = []; this.g.lastIndex = 0; let m; while ((m = this.g.exec(s))) { if (!m[0].length) throw new Error('bos eslesme: ' + this.py); r.push(m); } return r; }   // finditer
  ara(s) { this.g.lastIndex = 0; const m = this.g.exec(s); this.g.lastIndex = 0; return m; }                                                      // search
  bas(s) { this.y.lastIndex = 0; return this.y.exec(s); }                                                                                          // match
  tam(s) { this.t.lastIndex = 0; return this.t.exec(s); }                                                                                          // fullmatch
  say(s) { return this.hepsi(s).length; }
  sil(s, f) { return s.replace(this.g, f); }                                                                                                       // sub
}
const mSon = (m) => m.index + m[0].length;

// ------------------------------------------------------------------ Python davranışı: str yöntemleri, bool, int
const PY_KENAR = new RegExp('^[' + PS + ']+|[' + PS + ']+$', 'gu');
const pyStrip = (s, k) => { if (k === undefined) return s.replace(PY_KENAR, ''); let b = 0, e = s.length; while (b < e && k.includes(s[b])) b++; while (e > b && k.includes(s[e - 1])) e--; return s.slice(b, e); };
const PY_AYIR = new RegExp('[' + PS + ']+', 'u');
const pySplit = (s) => s.split(PY_AYIR).filter((x) => x.length > 0);
const PY_SATIR = /\r\n|[\n\r\v\f\x1c\x1d\x1e\x85\u2028\u2029]/u;
const pySatirlar = (s) => { const r = s.split(PY_SATIR); if (r.length && r[r.length - 1] === '') r.pop(); return r; };
const BUYUK = /^\p{Uppercase}$/u, KUCUK = /^\p{Lowercase}$/u;
const buyukMu = (c) => c !== undefined && BUYUK.test(c), kucukMu = (c) => c !== undefined && KUCUK.test(c);
const has = (o, k) => o !== null && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k);
const sozlukMu = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const pyBos = (v) => v === null || v === undefined || v === false || v === 0 || v === '' || (Array.isArray(v) && v.length === 0) || (sozlukMu(v) && Object.keys(v).length === 0);
function pyInt(s) {   // Python int(): kenar boşlukları, işaret, ASCII rakamlar, rakamlar arasında tek alt çizgi
  const t = pyStrip(String(s));
  if (/^[+-]?[0-9]+(?:_[0-9]+)*$/.test(t)) return parseInt(t.replace(/_/g, ''), 10);
  if (/[^\x00-\x7f]/u.test(t) && /\p{Nd}/u.test(t)) throw new Error('KAPSAM: ASCII disi rakam');
  throw new Error('int okunamadi');
}
const qAnahtar = (q) => q[0] + '/' + q[1];
const bit = (m, i) => ((m >> BigInt(i)) & 1n) === 1n;
const sirala = (a) => [...a].sort((x, y) => x - y);

function eslemeKur() {   // astral kod noktaları U+E000… alanına: kod birimi indisi = kod noktası indisi (Python'un konumları); eşitlikler korunur
  const ileri = new Map(), geri = new Map();
  const e = (t) => {
    if (typeof t !== 'string') return t;
    if (/[\uE000-\uF8FF]/u.test(t)) throw new Error('KAPSAM: ozel kullanim alani karakteri');
    if (!/[\uD800-\uDFFF]/.test(t)) return t;
    let r = '';
    for (const c of t) {
      if (c.codePointAt(0) > 0xFFFF) { if (!ileri.has(c)) { const p = String.fromCharCode(0xE000 + ileri.size); ileri.set(c, p); geri.set(p, c); } r += ileri.get(c); }
      else r += c;
    }
    return r;
  };
  e.geri = (t) => (typeof t === 'string' && geri.size ? Array.from(t, (c) => geri.get(c) || c).join('') : t);
  return e;
}

// ------------------------------------------------------------------ alıntı yardımcıları (ikizin alintilar / denetle_alinti kuralı; desenler @KOPYA'dan)
function alintilarIc(t) {   // [[b, e, ic]] sıralı ve tekil
  const r = [];
  for (const re of TIRNAK_DESEN) { re.lastIndex = 0; let m; while ((m = re.exec(t))) r.push([m.index, m.index + m[0].length, m[1]]); }
  for (const [b, st] of satirBol(t)) {
    if (st[0] !== '>') continue;
    let ic = st.slice(1); if (ic[0] === ' ' || ic[0] === '\t') ic = ic.slice(1); if (ic.endsWith('\r')) ic = ic.slice(0, -1);
    if (ic.length) r.push([b, b + st.length, ic]);
  }
  r.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  return r.filter((x, i) => i === 0 || x[0] !== r[i - 1][0] || x[1] !== r[i - 1][1]);
}
function alintiHukumleri(c, k) {
  const ns = Nn(k), r = [];
  for (const [, , ic] of alintilarIc(c)) {
    const nq = Nn(ic), kel = nq ? nq.split(' ').length : 0;
    if (kel < 3) r.push('KISA_TIRNAK');
    else if (ns.includes(nq)) r.push('ALINTI_VAR');
    else if (katlaIkisi(nq, ns)) r.push('ALINTI_BICIM_FARKI');
    else r.push('ALINTI_YOK');
  }
  return r;
}

// ------------------------------------------------------------------ sözlük (A2 EK1 madde 1): en_US hunspell, küçük harfle başlayan kökler + ekler
function sozlukAc(affMetin, dicMetin) {
  const aff = pySatirlar(affMetin), kural = new Map();
  let i = 0;
  while (i < aff.length) {
    const p = pySplit(aff[i]);
    if (p.length >= 4 && (p[0] === 'PFX' || p[0] === 'SFX') && (p[2] === 'Y' || p[2] === 'N') && /^[0-9]+$/.test(p[3])) {
      const tip = p[0], bay = p[1], capraz = p[2] === 'Y', n = parseInt(p[3], 10), L = [];
      for (let j = 0; j < n; j++) {
        const q = pySplit(aff[i + 1 + j]);
        const sil = q[2] === '0' ? '' : q[2], ek = q[3] === '0' ? '' : q[3].split('/')[0], kosul = q.length > 4 ? q[4] : '.';
        L.push([sil, ek, new P(tip === 'SFX' ? kosul + '$' : '^' + kosul)]);
      }
      kural.set(bay, [tip, capraz, L]); i += 1 + n;
    } else i += 1;
  }
  const D = new Set();
  for (const satir of pySatirlar(dicMetin).slice(1)) {
    const k = satir.indexOf('/'), kokS = k < 0 ? satir : satir.slice(0, k), bayS = k < 0 ? '' : satir.slice(k + 1);
    let bay = '';
    if (bayS) { const x = pySplit(bayS); if (!x.length) throw new Error('sozluk satiri okunamadi'); bay = x[0]; }
    if (!kokS || !kucukMu(String.fromCodePoint(kokS.codePointAt(0)))) continue;
    const bicimler = new Set([kokS]), son = [], on = [];
    for (const f of bay) {
      if (!kural.has(f)) continue;
      const [tip, capraz, L] = kural.get(f);
      for (const [sil, ek, rx] of L) {
        if (tip === 'SFX' && rx.ara(kokS) && kokS.endsWith(sil)) { const w = kokS.slice(0, kokS.length - sil.length) + ek; bicimler.add(w); son.push([w, capraz]); }
        else if (tip === 'PFX' && rx.ara(kokS) && kokS.startsWith(sil)) { bicimler.add(ek + kokS.slice(sil.length)); on.push([ek, sil, capraz]); }
      }
    }
    for (const [ek, sil, pc] of on) if (pc) for (const [w, sc] of son) if (sc) bicimler.add(ek + w.slice(sil.length));
    for (const b of bicimler) D.add(b);
  }
  return D;
}

// ------------------------------------------------------------------ A2 (R2') yardımcıları: sözcük, ad, birim
const ISLEV = new Set(`a an the this that these those it its he she they we i you his her hers their theirs our ours your yours
them us me him my mine himself herself itself themselves ourselves yourself
in on at for with by from to of into onto upon over under above below between among through throughout across
along around about against within without beyond toward towards via per near
and but or nor if as so than then there here when whenever while where wherever which who whom whose what whatever
why how however also additionally overall according based both either neither each every all any some many most
more less fewer few several such other another others same
not no yes is are was were be been being am has have had do does did done can could will would shall should may
might must
first second third fourth fifth last next previous former latter
one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen
eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand million billion trillion
dozen half
furthermore moreover therefore thus hence finally lastly firstly secondly thirdly meanwhile instead although though
because since after before during despite unless until once whether
please note unfortunately sure okay ok well indeed perhaps maybe certainly generally typically usually often
sometimes overall summary conclusion answer question passage passages response provided given following
mr mrs ms dr st`.split(/\s+/).filter(Boolean));
const ISLEV2 = new Set([...ISLEV, ...`none accordingly therefore consequently alternatively specifically notably regarding below here
step steps option options item items location overview details information`.split(/\s+/).filter(Boolean)]);
const TOK = new P(String.raw`(?<![0-9A-Za-zÀ-ɏ])[A-Za-zÀ-ɏ][A-Za-zÀ-ɏ0-9'’&.\-]*`);
const KUCUK_SOZ = new P(String.raw`(?<![A-Za-zÀ-ɏ0-9])[a-zß-ÿĀ-ɏ][a-zß-ÿĀ-ɏ'’\-]*`);
const TEMIZ1 = new P(String.raw`['’]s$`), TEMIZ2 = new P(String.raw`[.,;:!?)\"'’\-]+$`);
const temizle = (t) => TEMIZ2.sil(TEMIZ1.sil(t, ''), '');
const kacis = (k) => k.split('\\n').join(' \n').split('\\t').join('  ').split('\\"').join(' "');   // aynı uzunlukta karşılıklar, konumlar korunur
const EYALET = new Map(Object.entries({ Alabama: 'AL', Alaska: 'AK', Arizona: 'AZ', Arkansas: 'AR', California: 'CA', Colorado: 'CO', Connecticut: 'CT',
  Delaware: 'DE', Florida: 'FL', Georgia: 'GA', Hawaii: 'HI', Idaho: 'ID', Illinois: 'IL', Indiana: 'IN', Iowa: 'IA',
  Kansas: 'KS', Kentucky: 'KY', Louisiana: 'LA', Maine: 'ME', Maryland: 'MD', Massachusetts: 'MA', Michigan: 'MI',
  Minnesota: 'MN', Mississippi: 'MS', Missouri: 'MO', Montana: 'MT', Nebraska: 'NE', Nevada: 'NV', 'New Hampshire': 'NH',
  'New Jersey': 'NJ', 'New Mexico': 'NM', 'New York': 'NY', 'North Carolina': 'NC', 'North Dakota': 'ND', Ohio: 'OH', Oklahoma: 'OK',
  Oregon: 'OR', Pennsylvania: 'PA', 'Rhode Island': 'RI', 'South Carolina': 'SC', 'South Dakota': 'SD', Tennessee: 'TN',
  Texas: 'TX', Utah: 'UT', Vermont: 'VT', Virginia: 'VA', Washington: 'WA', 'West Virginia': 'WV', Wisconsin: 'WI',
  Wyoming: 'WY', 'District of Columbia': 'DC' }));
const KOD = new Map([...EYALET].map(([a, k]) => [k, a]));
const COKLU = [...EYALET.keys()].filter((a) => a.includes(' ')).sort((a, b) => b.split(' ').length - a.split(' ').length);
const AY = new Map(['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'].map((m, i) => [m, i + 1]));
for (const [k, v] of [['jan', 1], ['feb', 2], ['mar', 3], ['apr', 4], ['jun', 6], ['jul', 7], ['aug', 8], ['sep', 9], ['sept', 9], ['oct', 10], ['nov', 11], ['dec', 12]]) AY.set(k, v);
const TOK2 = new P(String.raw`[A-Za-zÀ-ɏ0-9]+(?:[.\-'’][A-Za-zÀ-ɏ0-9]+)*`);
const SIK = new P(String.raw`[.\-'’]`);
const sik = (t) => SIK.sil(t.toLowerCase(), '');

function baglamKur(cevap, esc) {
  return { kucuk: new Set(KUCUK_SOZ.hepsi(cevap + '\n' + esc).map((m) => kG(m[0]))), kaynakta: new Set(TOK.hepsi(esc).map((m) => kG(temizle(m[0])))) };
}
function adlar2(metin, B, D) {   // [[gösterim, b, e, alternatifler]]
  const toks = TOK.hepsi(metin).map((m) => [m.index, temizle(m[0])]);
  const adlar = []; let j = 0;
  while (j < toks.length) {
    const [b, t] = toks[j];
    const es = COKLU.find((ad) => { const s = ad.split(' '), x = toks.slice(j, j + s.length); return x.length === s.length && x.every((y, i) => y[1] === s[i]); });
    if (es) { const n = es.split(' ').length, z = toks[j + n - 1]; adlar.push([es, b, z[0] + z[1].length, [['kat', es], ['kod', EYALET.get(es)]]]); j += n; continue; }
    j += 1;
    if (!t || !buyukMu(t[0])) continue;
    if (t.length === 1) continue;
    const tl = t.toLowerCase();
    if (ISLEV2.has(tl)) continue;
    if (j === 1) { const f = kG(t); if (B.kucuk.has(f)) continue; if (!B.kaynakta.has(f) && D.has(tl)) continue; }
    const alt = [['kat', t]], s = sik(t);
    if (s.length > 1 && !ISLEV2.has(s)) alt.push(['sik', s]);
    if (EYALET.has(t)) alt.push(['kod', EYALET.get(t)]);
    if (KOD.has(t)) alt.push(['ad', KOD.get(t)]);
    const ay = tl.replace(/\.+$/u, ''); if (AY.has(ay)) alt.push(['ay', AY.get(ay)]);
    adlar.push([t, b, b + t.length, alt]);
  }
  const gor = new Set();
  return adlar.filter((a) => (gor.has(a[0]) ? false : (gor.add(a[0]), true)));
}
function birimKur(esc, bs, B, ks, kaplar, D) {
  return bs.map(([b, e]) => {
    const ham = esc.slice(b, e), sk = TOK2.hepsi(ham).map((m) => sik(m[0])), ngr = new Set(sk);
    for (let i = 0; i + 1 < sk.length; i++) ngr.add(sk[i] + sk[i + 1]);
    for (let i = 0; i + 2 < sk.length; i++) ngr.add(sk[i] + sk[i + 1] + sk[i + 2]);
    let kap = 0; kaplar.forEach(([kb], i) => { if (kb <= b && i > kap) kap = i; });
    return { b, e, ham, kat: kG(ham), N: Nn(ham), nums: new Set(ks.filter((n) => b <= n.b && n.e <= e).map((n) => qAnahtar(n.deger) + '|' + n.birim)), ngr, rakipsiz: adlar2(ham, B, D).length === 0, kap };
  });
}
const YELP = new P(String.raw`\{"review_stars"`), QA_P = new P(String.raw`passage \d+:`), SATIR_P = new P(String.raw`\n`);
function kaplarKur(esc, gorev) {
  let s = [0];
  if (gorev === 'Data2txt') s = s.concat(YELP.hepsi(esc).map((m) => m.index));
  else if (gorev === 'QA') s = s.concat(QA_P.hepsi(esc).map((m) => m.index));
  else s = s.concat(SATIR_P.hepsi(esc).map(mSon));
  s = sirala(new Set(s));
  return s.map((a, i) => [a, i + 1 < s.length ? s[i + 1] : esc.length]);
}
const KAT_SINIR = /[0-9a-zß-ÿĀ-ɏ]/u, KOD_SINIR = /[A-Za-z]/u;
function sinirliVar(samanlik, igne, sinir) {   // Python: re.search(r'(?<!S)' + re.escape(igne) + r'(?!S)', samanlik)
  if (!igne.length) throw new Error('bos igne');
  for (let i = samanlik.indexOf(igne); i >= 0; i = samanlik.indexOf(igne, i + 1)) {
    const o = samanlik[i - 1], s = samanlik[i + igne.length];
    if (!(o !== undefined && sinir.test(o)) && !(s !== undefined && sinir.test(s))) return true;
  }
  return false;
}
function adKapsar(alt, u) {
  for (const [tur, v] of alt) {
    if (tur === 'kat' || tur === 'ad') { if (sinirliVar(u.kat, kG(v), KAT_SINIR)) return true; }
    else if (tur === 'sik') {
      for (const x of [v, v + 's', v + 'es', v.endsWith('s') ? v.slice(0, -1) : null, v.endsWith('es') ? v.slice(0, -2) : null])
        if (x && x.length > 1 && !ISLEV2.has(x) && u.ngr.has(x)) return true;
    } else if (tur === 'kod') { if (sinirliVar(u.ham, v, KOD_SINIR)) return true; }
    else if (tur === 'ay') { if (new RegExp('(?<![0-9])\\p{Nd}{4}-' + String(v).padStart(2, '0') + '-\\p{Nd}{2}', 'u').test(u.ham)) return true; }
  }
  return false;
}
const C5 = new Set(['SAYI_KAYNAKTA', 'SAYI_DEGER_VAR', 'SAYI_YUVARLANMIS', 'SAYI_BICIM_FARKI', 'SAYI_TURETILEBILIR']);
function capalar2(cb, ce, g17, cevap, B, D) {   // [tur, değer, ek, b, e]
  const A = [];
  for (const x of g17.sayi) {
    const [b, e] = x.konum;
    if (!(cb <= b && e <= ce) || x.hukum === 'SAYI_META') continue;
    const tanik = C5.has(x.hukum) ? ((x.dayanak || {}).kaynak ?? null) : null;
    A.push(['sayi', [qOku(x.deger), x.birim], tanik, b, e]);
  }
  for (const x of g17.alinti) { const [b, e] = x.konum; if (cb <= b && e <= ce && x.hukum !== 'KISA_TIRNAK') A.push(['alinti', x.metin, null, b, e]); }
  for (const x of g17.kimlik) { const [b, e] = x.konum; if (cb <= b && e <= ce) A.push(['kimlik', x.metin, null, b, e]); }
  for (const [ad, b, e, alt] of adlar2(cevap.slice(cb, ce), B, D)) A.push(['ad', ad, alt, cb + b, cb + e]);
  return A;
}
function kapsar2(c, u) {
  const [tur, v, ek] = c;
  if (tur === 'sayi') { if (u.nums.has(qAnahtar(v[0]) + '|' + v[1])) return true; return Array.isArray(ek) && ek.length > 0 && ek.every((p) => u.b <= p && p < u.e); }
  if (tur === 'alinti') { if (u.N.includes(Nn(v))) return true; return alintiHukumleri('"' + v + '"', u.ham).some((h) => h === 'ALINTI_VAR' || h === 'ALINTI_BICIM_FARKI'); }
  if (tur === 'kimlik') return u.ham.includes(v);
  return adKapsar(ek, u);
}
function arasi(cevap, x, y) {   // iki çapanın arasındaki sözcük sayısı
  const [[, e1], [b2]] = [x, y].sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  return b2 < e1 ? 0 : TOK2.say(cevap.slice(e1, b2));
}

// ------------------------------------------------------------------ A3: özellik sözlüğü ve kutup
const LEKS = [
  ['WiFi', 'free', String.raw`\bfree (?:wi-?fi|wireless(?: internet)?|internet)\b`],
  ['WiFi', 'paid', String.raw`\bpaid (?:wi-?fi|wireless(?: internet)?|internet)\b`],
  ['WiFi', null, String.raw`\bwi-?fi\b|\bwireless (?:internet|access)\b|\binternet access\b`],
  ['RestaurantsReservations', null, String.raw`(?<!initial )(?<!any )(?<!some )(?<!serious )(?<!my )(?<!our )(?<!their )\breserv(?:ation|ations|e|es|ed|ing)\b(?! about)`],
  ['OutdoorSeating', null, String.raw`\boutdoor (?:seating|dining|areas?|patios?|tables?|spaces?|options?|terraces?|seats?)\b|\bpatios?\b|\bterraces?\b|\bal fresco\b|\boutside (?:seating|dining|tables?)\b|\bsidewalk (?:seating|tables?)\b`],
  ['RestaurantsTakeOut', null, String.raw`\btake-?outs?\b|\btake[- ]outs?\b|\bcarry[- ]?outs?\b|\bto-go\b|\btake-?aways?\b`],
  ['RestaurantsGoodForGroups', null, String.raw`\b(?:good|great|suitable|ideal|perfect|recommended|friendly|accommodating|welcoming|well-suited|popular|caters?) (?:for|to|with) (?:large |big )?groups\b|\bgroup[- ]friendly\b|\baccommodat\w* (?:large |big )?groups\b|\b(?:large|larger|big|bigger) groups\b|\bgroup (?:dining|gatherings?|outings?|settings?|events?)\b`],
  ['BusinessParking', 'valet', String.raw`\bvalet(?: parking)?\b`],
  ['BusinessParking', 'validated', String.raw`\bvalidated parking\b|\bparking validation\b`],
  ['BusinessParking', 'garage', String.raw`\bgarage parking\b|\bparking garages?\b|\bparking in (?:a |the )?garage\b`],
  ['BusinessParking', 'street', String.raw`\bstreet parking\b|\bparking on the street\b|\bon-street parking\b`],
  ['BusinessParking', 'lot', String.raw`\bparking lots?\b|\blot parking\b|\bparking in (?:a |the )?lot\b`],
  ['BusinessParking', null, String.raw`\bparking\b`],
  ['Music', 'live', String.raw`\blive (?:music|bands?|musicians?|performances?|entertainment)\b|\bbands?\b`],
  ['Music', 'dj', String.raw`\bdjs?\b`],
  ['Music', 'jukebox', String.raw`\bjukebox(?:es)?\b`],
  ['Music', 'background_music', String.raw`\bbackground music\b`],
  ['Music', 'karaoke', String.raw`\bkaraoke\b`],
  ['Music', null, String.raw`\bmusic\b`],
].concat([['casual', 'casual'], ['romantic', 'romantic'], ['intimate', 'intimate'], ['classy', 'classy'], ['hipster', 'hipsters?'], ['touristy', 'touristy'],
  ['trendy', 'trendy'], ['upscale', 'upscale'], ['divey', 'divey|dive bars?']].map(([k, p]) => ['Ambience', k, String.raw`\b` + p + String.raw`\b`]))
  .map(([k, a, p]) => [k, a, new P(p, 'i')]);

const CUMLECIK = new P(String.raw`;|\s+-\s+|\bbut\b|\bhowever\b|\balthough\b|\bthough\b|\bwhile\b|\bwhereas\b|\byet\b|\bexcept\b|\bunlike\b|,? and (?:it|they|the \w+|there|customers|guests|patrons|visitors|diners|reviewers)\b|,? and (?:also )?(?:has|have|had|offers?|offered|provides?|provided|features?|serves?|is|are|was|were)\b`, 'i');
const OLUMSUZ_ON = new P(String.raw`\b(?:no|not|never|without|lacks?|lacking|neither|nor|none|cannot|unable|absence of)\b|n['’]t\b`, 'i');
const OLUMSUZ_DEGIL = new P(String.raw`\bmore often than not\b|\bnot only\b|\bno matter\b|\bnot to mention\b|\bno doubt\b|\bnot sure\b|\bnothing but\b|\bno shortage\b|\bnot just\b`, 'i');
const OLUMSUZ_SON = new P(String.raw`^\W*(?:[\w'’-]+\W+){0,4}?(?:(?:is|are|was|were)\s+not\b|(?:isn|aren|wasn|weren)['’]t\b|not (?:available|offered|provided|accepted|allowed|possible|an option)\b|unavailable\b)`, 'i');
const BILINMEZ_GUCLU = new P(String.raw`\b(?:not (?:mentioned|specified|stated|indicated|clear)|no (?:\w+ ){0,2}(?:information|mention|details|data|indication|clarity)|unknown|unclear|uncertain|unsure|unspecified|does(?:n['’]t| not) (?:mention|specify|indicate|say|state|list)|did(?:n['’]t| not) (?:mention|specify))\b|\bno\b[^.;,]{0,40}\bmentioned\b`, 'i');
const BILINMEZ_SON = new P(String.raw`^\W*(?:[\w'’-]+\W+){0,4}?(?:(?:is|are|was|were)\s+(?:not\s+)?(?:mentioned|specified|stated|indicated|unknown|unclear|uncertain)|(?:isn|aren)['’]t\s+(?:mentioned|specified))\b`, 'i');
const BILINMEZ = new P(String.raw`\b(?:not (?:listed|known|provided|available|included)|does(?:n['’]t| not) (?:provide|include))\b`, 'i');
const BILGI = new P(String.raw`\b(?:information|info|details|data|mention\w*|specif\w*|listed|indicat\w*|stated)\b`, 'i');
const FIIL = new P(String.raw`\b(?:is|are|was|were|be|been|does|do|did|has|have|had|offers?|offered|provides?|provided|features?|featured|serves?|served|maintains?|remains?|seems?|appears?|adds?|makes?|includes?|accepts?|allows?|takes?|boasts?|indicates?|says?|said|notes?|noted|mentions?|mentioned|describes?|described|can|could|will|would)(?![\w-])|\bthere(?:['’]s| is| are| was| were)\b`, 'i');
const GORELI = new P(String.raw`^\s*(?:which|who|that|where|when)\b`, 'i');
const SONRA_FIIL = new P(String.raw`^\s+(?:is|are|was|were|can|could|remains?|seems?|appears?)\b`, 'i');
const SOZ = new P(String.raw`[\w'’-]+`);
const VEYA = new P(String.raw`^\s*(?:or|nor)\b`, 'i'), THE = new P(String.raw`^\s*the\b`, 'i');
const NO_MENT = new P(String.raw`\bno\b[^.;,]{0,40}\bmentioned\b`, 'i'), AND = new P(String.raw`\band\b`);
const BASKA = new P(String.raw`\b(?:look|go|try) (?:elsewhere|somewhere else)\b|\bconsider other options\b|\bother options\b`, 'i');

function cumlecik(metin, b, e) {   // b–e aralığını içeren yan cümle sınırları
  let s = 0, t = metin.length;
  for (const m of CUMLECIK.hepsi(metin)) { if (mSon(m) <= b) s = mSon(m); else if (m.index >= e) { t = m.index; break; } }
  return [s, t];
}
function kapsamda(ara, sinir, sonra) {   // ipucu sonu ile anma başı arasındaki metin kapsam içinde mi (virgülle sıralanan liste kuralı)
  if (SOZ.say(ara) > sinir) return false;
  const parca = ara.split(',');
  if (parca.length === 1) return true;
  for (const x of parca.slice(1)) {
    if (VEYA.bas(x)) continue;
    if (FIIL.ara(x) || GORELI.bas(x) || THE.bas(x) || SOZ.say(x) > 4) return false;
  }
  return !SONRA_FIIL.bas(sonra);
}
const sonSon = (L) => mSon(L[L.length - 1]);
function kutup(metin, b, e) {
  const [s, t] = cumlecik(metin, b, e), on = metin.slice(s, b), son = metin.slice(e, t);
  if (NO_MENT.hepsi(metin.slice(s, t)).some((m) => m.index <= b - s && e - s <= mSon(m))) return '?';
  const g = BILINMEZ_GUCLU.hepsi(on);
  if ((g.length && kapsamda(on.slice(sonSon(g)), 12, son)) || BILINMEZ_SON.ara(son)) return '?';
  const z = BILINMEZ.hepsi(on);
  if (z.length && BILGI.ara(metin.slice(s, t)) && kapsamda(on.slice(sonSon(z)), 12, son)) return '?';
  const on2 = OLUMSUZ_DEGIL.sil(on, (x) => ' '.repeat(x.length));
  const ip = OLUMSUZ_ON.hepsi(on2);
  if (ip.length && kapsamda(on2.slice(sonSon(ip)), 8, son) && !(AND.ara(on2.slice(sonSon(ip))) && SONRA_FIIL.bas(son))) return '-';
  if (OLUMSUZ_SON.ara(son) || BASKA.ara(son)) return '-';
  return '+';
}
const AMB_ISIM = String.raw`(?:atmosphere|ambiance|ambience|vibes?|setting|feel|environment|decor|décor|spot|place|restaurant|bar|cafe|café|eatery|establishment|dining|experience|venue|lounge|joint|space|interior|crowd|scene|feeling|mood|surroundings)`;
const MUZIK_FIIL = new P(String.raw`\b(?:plays?|played|playing|offers?|offered|has|have|had|features?|provides?|hosts?|with|enjoy)\b(?:\W+[\w'’-]+){0,2}\W+$`, 'i');
const MUZIK_SONRA = new P(String.raw`^\s+(?:(?:is|was|are|were)\s+(?:played|playing|available|offered|provided|loud|great|good)|nights?\b|venue|scene|events?|performances?)`, 'i');
const AMB_SONRA = new P(String.raw`^(?:\s*(?:,|and|or|&)?\s*[\w'’-]+){0,3}?\s+` + AMB_ISIM + String.raw`\b`, 'i');
const AMB_ONCE = new P(String.raw`(?:\b` + AMB_ISIM + String.raw`\s+(?:is|was|feels|felt|seems|remains|appears)\s+(?:[\w'’-]+\s+){0,3}|\bdescrib\w*\s+(?:it\s+|the\s+[\w'’-]+\s+|them\s+)?as\s+(?:[\w'’-]+\s+){0,3}|\b(?:is|was|seems|appears|feels)\s+(?:to\s+be\s+)?(?:an?\s+)?(?:[\w'’-]+\s+)?)$`, 'i');
const DIVE = new P(String.raw`dive bars?`, 'i');
function baglamTamam(k, a, metin, b, e, p) {   // genel 'music' ve ortam sıfatları yalnız ilgili bağlamda çapa olur
  if (k === 'Music' && a === null) return p !== '+' || !!(MUZIK_FIIL.ara(metin.slice(Math.max(0, b - 60), b)) || MUZIK_SONRA.bas(metin.slice(e, e + 40)));
  if (k === 'Ambience') {
    if (a === 'divey' && DIVE.bas(metin.slice(b, e))) return true;
    return !!(AMB_SONRA.bas(metin.slice(e, e + 60)) || AMB_ONCE.ara(metin.slice(Math.max(0, b - 80), b)));
  }
  return true;
}
function ozellikAnma(metin) {   // [[anahtar, alt, kutup, b, e]] özelden genele, üst üste binen atlanır
  const alinan = [], out = [];
  for (const [k, a, rx] of LEKS) for (const m of rx.hepsi(metin)) {
    const b = m.index, e = mSon(m);
    if (alinan.some(([x, y]) => b < y && x < e)) continue;
    alinan.push([b, e]); const pol = kutup(metin, b, e);
    if (baglamTamam(k, a, metin, b, e, pol)) out.push([k, a, pol, b, e]);
  }
  return out.sort((x, y) => x[3] - y[3]);
}
const mantik = (v) => (v === true ? ['+'] : v === false ? ['-'] : ['?']);
const SOZDIZE = new P(String.raw`(\w+)\s*:\s*(\w+)`);
const DUZELT = new Map([['jkebox', 'jukebox'], ['backgrond_msic', 'background_music'], ['no_msic', 'no_music']]);
function sozlukDizesi(v) {   // "{dj: False, live: Tre, ...}" -- 'u' harfleri silinmiş biçim
  if (typeof v !== 'string') return null;
  const d = new Map();
  for (const m of SOZDIZE.hepsi(v)) { const k = DUZELT.get(m[1]) || m[1], x = m[2]; d.set(k, x === 'True' || x === 'Tre' ? true : x === 'False' || x === 'Flse' ? false : null); }
  return d.size ? d : null;
}
function destekJson(oz, k, a) {   // kaynaktaki değer → desteklenen kutuplar
  if (!has(oz, k)) return ['?'];
  const v = oz[k];
  if (k === 'WiFi') {
    if (v === null) return ['?'];
    const s = typeof v === 'string' ? pyStrip(v, "u'\"").toLowerCase() : null;   // dize olmayan değerin Python str()'i free/paid/no olmaz
    if (a === 'free') return s === 'free' ? ['+'] : (s === 'no' || s === 'paid') ? ['-'] : ['?'];
    if (a === 'paid') return s === 'paid' ? ['+'] : (s === 'no' || s === 'free') ? ['-'] : ['?'];
    return (s === 'free' || s === 'paid') ? ['+'] : s === 'no' ? ['-'] : ['?'];
  }
  if (k === 'BusinessParking' || k === 'Music' || k === 'Ambience') {
    const d = sozlukMu(v) ? new Map(Object.entries(v)) : sozlukDizesi(v);
    if (d === null) { if (typeof v === 'boolean' && k === 'Music') return (a === null || v === false) ? mantik(v) : ['?']; return ['?']; }
    if (a === null) {
      if (k === 'Ambience') return ['?'];
      const vs = [...d.values()];
      if (vs.some((x) => x === true)) return ['+'];
      if (d.size && vs.every((x) => x === false)) return ['-'];
      return ['?'];
    }
    return mantik(d.has(a) ? d.get(a) : undefined);
  }
  return mantik(v);
}

// ------------------------------------------------------------------ A3: açılış saatleri
const GUNLER = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const GUN_ADI = String.raw`(?:Mondays?|Tuesdays?|Wednesdays?|Thursdays?|Fridays?|Saturdays?|Sundays?|Mon|Tues?|Wed|Thur?s?|Fri|Sat|Sun)\b`;
const gunNo = (t) => { t = t.toLowerCase(); for (let i = 0; i < 7; i++) if (t.startsWith(GUNLER[i].toLowerCase().slice(0, 3))) return i; return null; };
const SAAT = (n) => String.raw`(?:(?P<h${n}>\d{1,2})(?::(?P<m${n}>\d{2}))?\s*(?P<p${n}>[ap]\.?\s?m\b\.?)?|(?P<w${n}>noon|midnight))`;
const ARALIK = new P(String.raw`(?:\bfrom\s+|\bbetween\s+)?` + SAAT(1) + String.raw`\s*(?:to|until|till|-|–|—|and|through)\s*` + SAAT(2), 'i');
const TEK = new P(String.raw`\b(?P<tur>opens?|opening|closes?|closing|until|till)\s+(?:at\s+|around\s+)?` + SAAT(1), 'i');
const GUN_ARALIK = new P(String.raw`(?P<g1>` + GUN_ADI + String.raw`)\s*(?:through|thru|to|until|-|–|—)\s*(?P<g2>` + GUN_ADI + ')', 'i');
const GUN_TEK = new P(GUN_ADI, 'i');
const HER_GUN = new P(String.raw`\b(?:daily|every ?day|each day|seven days a week|7 days a week|all week(?: long)?|all seven days|every day of the week)\b`, 'i');
const HAFTA_ICI = new P(String.raw`\bweekdays?\b`, 'i'), HAFTA_SONU = new P(String.raw`\b(?:weekends?|the weekend)\b`, 'i');
const KAPALI = new P(String.raw`\bclosed\b`, 'i');
const SAAT_IPUCU = new P(String.raw`\b(?:open|opens|opened|opening|operat\w*|hours|closes?|closing|closed)\b`, 'i');
const OGUN = new P(String.raw`\bhappy hours?\b|\bbrunch\b|\bbreakfast\b|\blunch\b|\bdinner\b|\bkitchen\b|\bdeliver\w*\b|\bspecials?\b|\bmenu\b|\bserved\b`, 'i');
const PARCA = new P(String.raw`;|,?\s+but\b|,?\s+while\b|,?\s+whereas\b|,? and (?:is |are )?closed\b|(?<![ap]\.m)(?<![AP]\.M)\.\s(?=[A-Z])`);
const HARIC = new P(String.raw`\b(?:except|other than|excluding)\b`, 'i');
const HARIC_ILE = new P(String.raw`\bwith (?:varying|different|extended|later|earlier|shorter|longer|reduced)\b`, 'i');
const ARA = new P(String.raw`[\s,&]*(?:and|or|&|as well as)?[\s,]*`, 'i');
const KAP_SAAT = new P(String.raw`\bclosed (?:at|by|from|between|until|around)\b`, 'i');
const YIRMIDORT = new P(String.raw`\b24 hours\b|\b24/7\b|\baround the clock\b|\b24-hour\b`, 'i');
const ACIK = new P(String.raw`\b(?:open|opens|operat\w*)\b`, 'i');
const birlesim = (L) => { const s = new Set(); for (const x of L) for (const y of x) s.add(y); return s; };
const fark = (a, b) => new Set([...a].filter((x) => !b.has(x)));
const yedi = () => new Set([0, 1, 2, 3, 4, 5, 6]);

function dakika(md, n, vp = null) {
  const w = md['w' + n];
  if (w) return w.toLowerCase() === 'noon' ? [720, true] : [0, true];
  let h = pyInt(md['h' + n]); const m = pyInt(md['m' + n] || 0); let p = md['p' + n] || vp;
  if (h > 24 || m > 59) return null;
  if (p === null || p === undefined) return [h * 60 + m, false];
  p = p.toLowerCase()[0];
  if (h > 12) return null;
  if (p === 'a') h = h === 12 ? 0 : h; else h = h === 12 ? 12 : h + 12;
  return [h * 60 + m, true];
}
function gunIfadeleri(t) {   // [[b, e, günler]] yan yana gün sözcükleri tek ifade sayılır
  const toks = [];
  for (const m of GUN_ARALIK.hepsi(t)) {
    const a = gunNo(m.groups.g1), b = gunNo(m.groups.g2);
    if (a === null || b === null) continue;
    const s = new Set(); let i = a;
    for (;;) { s.add(i); if (i === b) break; i = (i + 1) % 7; }
    toks.push([m.index, mSon(m), s]);
  }
  for (const m of GUN_TEK.hepsi(t)) {
    if (toks.some(([x, y]) => x <= m.index && m.index < y)) continue;
    const w = m[0];
    if (w.length <= 4 && !buyukMu(w[0])) continue;
    const n = gunNo(w);
    if (n !== null) toks.push([m.index, mSon(m), new Set([n])]);
  }
  for (const [rx, s] of [[HER_GUN, [0, 1, 2, 3, 4, 5, 6]], [HAFTA_ICI, [0, 1, 2, 3, 4]], [HAFTA_SONU, [5, 6]]])
    for (const m of rx.hepsi(t)) if (!toks.some(([x, y]) => x <= m.index && m.index < y)) toks.push([m.index, mSon(m), new Set(s)]);
  toks.sort((x, y) => x[0] - y[0]);
  const out = [];
  for (const [b, e, s] of toks) {
    if (out.length && ARA.tam(t.slice(out[out.length - 1][1], b))) { const o = out[out.length - 1]; out[out.length - 1] = [o[0], e, birlesim([o[2], s])]; }
    else out.push([b, e, new Set(s)]);
  }
  return out;
}
function saatler(t) {   // [[b, e, açılış, kapanış]] yalnız güvenli okunanlar
  const out = [];
  for (const m of ARALIK.hepsi(t)) {
    const md = m.groups, g = m[0].toLowerCase();
    if (AND.ara(g) && !pyStrip(g).startsWith('between')) continue;
    const yd = !!(md.h1 && md.h2 && md.m1 && md.m2 && !md.p1 && !md.p2 && Math.max(pyInt(md.h1), pyInt(md.h2)) > 12 && Math.max(pyInt(md.h1), pyInt(md.h2)) <= 24);
    if (yd) { out.push([m.index, mSon(m), pyInt(md.h1) * 60 + pyInt(md.m1), pyInt(md.h2) * 60 + pyInt(md.m2)]); continue; }
    if (md.h1 && !md.p1 && !md.p2 && !(md.w1 || md.w2)) continue;
    const b2 = dakika(md, 2);
    if (b2 === null) continue;
    const p2 = md.p2;
    let b1;
    if (md.h1 && !md.p1 && p2) {
      const h1 = pyInt(md.h1), h2 = md.h2 ? pyInt(md.h2) : 12;
      const vp = (p2.toLowerCase()[0] === 'p' && h1 < h2 && h1 !== 12) ? p2 : (p2.toLowerCase()[0] === 'p' ? 'am' : p2);
      b1 = dakika(md, 1, vp);
    } else b1 = dakika(md, 1);
    if (b1 === null || !b1[1] || !b2[1]) continue;
    out.push([m.index, mSon(m), b1[0], b2[0]]);
  }
  for (const m of TEK.hepsi(t)) {
    if (out.some(([x, y]) => (x <= m.index && m.index < y) || (x < mSon(m) && mSon(m) <= y))) continue;
    const b1 = dakika(m.groups, 1);
    if (b1 === null || !b1[1]) continue;
    const acilis = m.groups.tur.toLowerCase().startsWith('open');
    out.push([m.index, mSon(m), acilis ? b1[0] : null, acilis ? null : b1[0]]);
  }
  return out.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
}
function saatIddialari(metin) {   // [[günler|null, açılış|null, kapanış|null, kapalı (true|false|'24'), b, e]]
  const out = [], parcalar = []; let s = 0;
  for (const m of PARCA.hepsi(metin)) { parcalar.push([s, m.index]); s = m.index; }
  parcalar.push([s, metin.length]);
  const genel = HER_GUN.ara(metin) ? yedi() : null;
  for (const [ps, pe] of parcalar) {
    const t = metin.slice(ps, pe);
    if (!SAAT_IPUCU.ara(t)) continue;
    let hm = HARIC.ara(t);
    if (hm === null) { const hw = HARIC_ILE.ara(t), ons = OGUN.ara(t) ? [] : saatler(t); if (hw && ons.length && ons[0][0] < hw.index) hm = hw; }
    const hb = hm ? hm.index : t.length;
    const gi = gunIfadeleri(t), haric = hm ? birlesim(gi.filter(([b]) => b >= hb).map((x) => x[2])) : new Set();
    const giAsil = gi.filter(([b]) => b < hb);
    if (KAPALI.ara(t) && !KAP_SAAT.ara(t)) {
      const km = KAPALI.ara(t);
      let yakin = giAsil.filter(([b]) => b >= mSon(km)).map((x) => x[2]);
      if (!yakin.length) yakin = giAsil.filter(([, e]) => e <= km.index).map((x) => x[2]);
      if (yakin.length && !ARALIK.ara(t)) out.push([new Set(yakin[0]), null, null, true, ps + km.index, ps + mSon(km)]);
      continue;
    }
    if (YIRMIDORT.ara(t)) {
      const gunler = giAsil.length ? birlesim(giAsil.map((x) => x[2])) : yedi(), m24 = YIRMIDORT.ara(t);
      out.push([fark(gunler, haric), null, null, '24', ps + m24.index, ps + mSon(m24)]); continue;
    }
    const sa = OGUN.ara(t) ? [] : saatler(t);
    if (sa.length) {
      const onek = !giAsil.some(([b]) => b >= sa[sa.length - 1][1]);
      sa.forEach(([tb, te, ac, kap], j) => {
        const onceki = j ? sa[j - 1][1] : 0, sonraki = j + 1 < sa.length ? sa[j + 1][0] : hb;
        const once = giAsil.filter(([b, e]) => b >= onceki && e <= tb).map((x) => x[2]);
        const sonra = giAsil.filter(([b, e]) => b >= te && e <= sonraki).map((x) => x[2]);
        let gunler;
        if (onek) gunler = once.length ? once[once.length - 1] : (sonra.length ? sonra[0] : genel);
        else gunler = sonra.length ? sonra[0] : (once.length ? once[once.length - 1] : genel);
        if (haric.size && tb >= hb) gunler = new Set(haric);
        else if (gunler !== null) gunler = fark(gunler, haric);
        out.push([gunler && gunler.size ? new Set(gunler) : null, ac, kap, false, ps + tb, ps + te]);
      });
    } else if (giAsil.length && ACIK.ara(t)) {
      let kumeler = giAsil.map((x) => x[2]);
      const altKume = (h, g) => h.size < g.size && [...h].every((x) => g.has(x));
      kumeler = kumeler.filter((g) => !kumeler.some((h) => altKume(h, g)));
      const gunler = fark(birlesim(kumeler), haric);
      if (gunler.size) out.push([gunler, null, null, false, ps + giAsil[0][0], ps + giAsil[giAsil.length - 1][1]]);
    }
  }
  return out;
}
function saatTablosu(h) {   // gün → [açılış, kapanış] dakika, null (kapalı) ya da 'bozuk'; 0:0-0:0 kapalı
  if (pyBos(h)) return null;
  if (!sozlukMu(h)) throw new Error('KAPSAM: hours sozluk degil');
  const T = { ham: h, gun: [] };
  for (let i = 0; i < 7; i++) {
    const v = has(h, GUNLER[i]) ? h[GUNLER[i]] : null;
    if (pyBos(v) || v === '0:0-0:0') { T.gun.push(null); continue; }
    try {
      if (typeof v !== 'string') throw new Error('dize degil');
      const p = v.split('-'); if (p.length !== 2) throw new Error('iki parca degil');
      const a = p[0].split(':'), b = p[1].split(':'); if (a.length !== 2 || b.length !== 2) throw new Error('iki parca degil');
      T.gun.push([pyInt(a[0]) * 60 + pyInt(a[1]), pyInt(b[0]) * 60 + pyInt(b[1])]);
    } catch (x) { if (String(x.message).startsWith('KAPSAM')) throw x; T.gun.push('bozuk'); }
  }
  return T;
}
function saatDogru(iddia, T, kipi) {
  const [gunler, ac, kap, kapali] = iddia;
  if (T === null) return false;
  if (kapali === '24') return (gunler && gunler.size ? [...gunler] : [0, 1, 2, 3, 4, 5, 6]).every((i) => (has(T.ham, GUNLER[i]) ? T.ham[GUNLER[i]] : null) === '0:0-0:0');
  const esit = (x, y) => x % 1440 === y % 1440;
  const tutar = (i) => {
    const v = T.gun[i];
    if (v === 'bozuk') return false;
    if (kapali) return v === null;
    if (v === null) return false;
    return (ac === null || esit(ac, v[0])) && (kap === null || esit(kap, v[1]));
  };
  if (gunler && gunler.size) return [...gunler].every(tutar);
  const acik = [0, 1, 2, 3, 4, 5, 6].filter((i) => T.gun[i] !== null && T.gun[i] !== 'bozuk');
  if (!acik.length) return false;
  return kipi === 'var' ? acik.some(tutar) : acik.every(tutar);
}
const AMPM = new P(String.raw`\b[ap]\.m\.$`, 'i');
function cumleler3(metin) {   // ikizin cümle bölmesi; 'a.m.'/'p.m.' ile biten parça sonrakiyle birleşir
  const out = [];
  for (const [b, e] of cumleListesi(metin)) {
    const o = out[out.length - 1];
    if (o && AMPM.ara(metin.slice(o[0], o[1]))) out[out.length - 1] = [o[0], e]; else out.push([b, e]);
  }
  return out;
}

// ------------------------------------------------------------------ A3: yapı (Data2txt kaynağı bir kez çözülür) ve birim desteği
const YORUM_P = new P('"review_text": "'), KATEGORI_P = new P('"categories": "');
const yAnahtar = (k, a, p) => k + '\u0000' + String(a) + '\u0000' + p;
function yapiKur(kaynak, esc, U) {
  const Y = { ok: false };
  let d;
  try { d = JSON.parse(kaynak); } catch (x) { if (/(?:^|[^A-Za-z0-9_"])(?:NaN|-?Infinity)(?:[^A-Za-z0-9_"]|$)/u.test(kaynak)) throw new Error('KAPSAM: JSON icinde NaN/Infinity'); return Y; }
  if (!sozlukMu(d) || !has(d, 'attributes')) return Y;
  Y.ok = true; Y.oz = pyBos(d.attributes) ? {} : d.attributes;
  if (!sozlukMu(Y.oz)) throw new Error('KAPSAM: attributes sozluk degil');
  Y.T = saatTablosu(has(d, 'hours') ? d.hours : null);
  const birim = (p) => { const i = U.findIndex((u) => u.b <= p && p < u.e); return i < 0 ? null : i; };
  const ust = esc.indexOf('"attributes"'), hs = esc.indexOf('"hours"');
  Y.oz_birim = ust >= 0 ? birim(ust) : null;
  Y.saat_birim = hs >= 0 ? birim(hs) : Y.oz_birim;
  const rv = YORUM_P.hepsi(esc).map((m) => [mSon(m), esc.indexOf('"}', mSon(m))]);
  const km = KATEGORI_P.ara(esc); if (km) rv.push([mSon(km), esc.indexOf('"', mSon(km))]);
  Y.yorum = new Map();
  U.forEach((u, ui) => {
    for (const [rb, re_] of rv) {
      const x = Math.max(u.b, rb), y = Math.min(u.e, re_ > 0 ? re_ : esc.length);
      if (y <= x) continue;
      for (const [k, a, p] of ozellikAnma(esc.slice(x, y))) { if (!Y.yorum.has(ui)) Y.yorum.set(ui, new Set()); Y.yorum.get(ui).add(yAnahtar(k, a, p)); }
    }
  });
  return Y;
}
function capalar3(cb, ce, cevap) {
  const A = [], t = cevap.slice(cb, ce);
  for (const [k, a, p, b, e] of ozellikAnma(t)) A.push(['ozn', [k, a, p], null, cb + b, cb + e]);
  for (const d of saatIddialari(t)) A.push(['saat', d, null, cb + d[4], cb + d[5]]);
  return A;
}
function kapsarYapi(c, ui, Y, kipi) {
  if (c[0] === 'ozn') {
    const [k, a, p] = c[1];
    if (ui === Y.oz_birim && destekJson(Y.oz, k, a).includes(p)) return true;
    const yr = Y.yorum.get(ui) || new Set();
    if (p !== '?' && (yr.has(yAnahtar(k, a, p)) || (a !== null && p === '-' && k !== 'Ambience' && yr.has(yAnahtar(k, null, p)))
      || (a === null && p === '+' && [...yr].some((x) => { const q = x.split('\u0000'); return q[0] === k && q[2] === '+'; })))) return true;
    return false;
  }
  if (c[0] === 'saat') return ui === Y.saat_birim && saatDogru(c[1], Y.T, kipi);
  return false;
}

// ------------------------------------------------------------------ en iyi ispatçı (A2 EK1 madde 4): ≤ K birimlik bütün kümeler, eksiksiz arama; tanık kaydedilir
function ciftTamam(S, n, p, gm, U) {
  return S.some((u) => bit(gm(u), n) && (bit(gm(u), p) || (U[u].rakipsiz && S.some((v) => bit(gm(v), p) && U[v].kap === U[u].kap))));
}
function karar(Ai0, cov, tcov, U, K, A, cevap) {
  if (!Ai0.length) return { karar: 'capasiz', baglam: [] };
  let tum = 0n; for (const m of cov) tum |= m;
  const baglam = Ai0.filter((i) => !bit(tum, i) && bit(tcov, i));   // F1: hiçbir birimde yok, talimatta var → bağlam çapası
  const Ai = Ai0.filter((i) => !baglam.includes(i));
  if (!Ai.length) return { karar: 'capasiz', baglam };
  let gerek = 0n; for (const i of Ai) gerek |= 1n << BigInt(i);
  if ((tum & gerek) !== gerek) return { karar: 'ret_yok', baglam, eksik: Ai.filter((i) => !bit(tum, i)) };
  const adi = Ai.filter((i) => A[i][0] === 'ad'), es = new Map();
  for (const i of Ai) {   // E2: sayıya en yakın ad, en çok 8 sözcük
    if (A[i][0] !== 'sayi' || !adi.length) continue;
    let j = null, jd = null;
    for (const a of adi) { const d = arasi(cevap, [A[i][3], A[i][4]], [A[a][3], A[a][4]]); if (j === null || d < jd || (d === jd && a < j)) { j = a; jd = d; } }
    if (jd <= 8) es.set(i, j);
  }
  const grup = new Map();
  cov.forEach((m0, ui) => { const m = m0 & gerek; if (m) { const k = m + '|' + U[ui].rakipsiz + '|' + U[ui].kap; if (!grup.has(k)) grup.set(k, ui); } });
  const G = [...grup.values()], gmT = new Map(G.map((g) => [g, cov[g] & gerek])), gm = (u) => gmT.get(u);
  const ortu = new Map(Ai.map((i) => [i, G.filter((g) => bit(gm(g), i))]));
  const gorulen = new Set(); let bulunan = null;
  function ara(S, kapli, kalan, esle) {
    const anahtar = sirala(S).join(',') + '|' + esle;
    if (gorulen.has(anahtar)) return false;
    gorulen.add(anahtar);
    const eksik = gerek & ~kapli;
    if (eksik) {
      if (kalan === 0) return false;
      let a = null;
      for (const i of Ai) if (bit(eksik, i) && (a === null || ortu.get(i).length < ortu.get(a).length)) a = i;
      for (const u of ortu.get(a)) if (!S.includes(u) && ara(S.concat([u]), kapli | gm(u), kalan - 1, esle)) return true;
      return false;
    }
    if (!esle) { bulunan = S.slice(); return true; }
    for (const [n, p] of es) {
      if (ciftTamam(S, n, p, gm, U)) continue;
      if (kalan === 0) return false;
      const aday = new Set(ortu.get(n).filter((u) => bit(gm(u), p) || U[u].rakipsiz));
      for (const u of S) if (bit(gm(u), n) && U[u].rakipsiz) for (const v of ortu.get(p)) if (U[v].kap === U[u].kap) aday.add(v);
      for (const u of sirala(aday)) if (!S.includes(u) && ara(S.concat([u]), kapli | gm(u), kalan - 1, esle)) return true;
      return false;
    }
    bulunan = S.slice(); return true;
  }
  const ic = { gerek, gerekli: Ai, es: [...es] };
  if (ara([], 0n, K, true)) return { karar: 'kabul', baglam, tanik: sirala(bulunan), ic };
  return { karar: ara([], 0n, K, false) ? 'ret_esleme' : 'ret_daginik', baglam, ic };
}
function destekKur(S, gerekli, cov) { return gerekli.map((i) => [i, S.find((u) => bit(cov[u], i))]); }
function tanikSina(t, ic, cov, U, K) {   // makbuzdaki tanık geçerli mi (aramanın kendisinden bağımsız)
  if (!sozlukMu(t) || !Array.isArray(t.birimler) || !Array.isArray(t.destek) || Object.keys(t).length !== 2) return 'tanik bicimi';
  const S = t.birimler;
  if (!S.length || S.length > K) return 'birim sayisi ' + S.length;
  if (!S.every((u) => Number.isInteger(u) && u >= 0 && u < U.length)) return 'gecersiz birim';
  if (!S.every((u, i) => i === 0 || S[i - 1] < u)) return 'birimler sirali ve tekil degil';
  let m = 0n; for (const u of S) m |= cov[u] & ic.gerek;
  if (m !== ic.gerek) return 'gerekli capalar kapsanmiyor';
  const gm = (u) => cov[u] & ic.gerek;
  for (const [n, p] of ic.es) if (!ciftTamam(S, n, p, gm, U)) return 'sayi-ad eslesmesi saglanmiyor (' + n + ',' + p + ')';
  if (kanonik(destekKur(S, ic.gerekli, cov)) !== kanonik(t.destek)) return 'destek listesi';
  return null;
}

// ------------------------------------------------------------------ gövdeyi baştan kurma
function capaYaz(c, devir, E) {
  const [tur, v, ek, b, e] = c;
  if (tur === 'sayi') return { tur: 'sayi', konum: [b, e], deger: qAnahtar(v[0]), birim: v[1], tanik: Array.isArray(ek) && ek.length ? ek.slice() : null, devir };
  if (tur === 'alinti' || tur === 'kimlik' || tur === 'ad') return { tur, konum: [b, e], deger: E.geri(v) };
  if (tur === 'ozn') return { tur: 'ozn', konum: [b, e], anahtar: v[0], alt: v[1], kutup: v[2] };
  const [g, ac, kap, kapali] = v;
  return { tur: 'saat', konum: [b, e], gunler: g && g.size ? sirala(g) : null, acilis: ac, kapanis: kap, tip: kapali === '24' ? '24' : (kapali ? 'kapali' : 'acik') };
}
async function yenidenKur(gm, gorev, v17, ortam) {   // gm: girdi_metin; v17: { sha256, govde }
  const E = eslemeKur(), D = ortam.D;
  const cevap = E(gm.cevap), kaynak = E(gm.kaynak), talimat = gm.talimat ? E(gm.talimat) : null;
  const g17 = { sayi: v17.govde.sayi, alinti: v17.govde.alinti.map((x) => ({ ...x, metin: E(x.metin) })), kimlik: v17.govde.kimlik.map((x) => ({ ...x, metin: E(x.metin) })) };
  const esc = kacis(kaynak), B = baglamKur(cevap, esc);
  const U = birimKur(esc, cumleler3(esc), B, sayiTara(esc, 'en'), kaplarKur(esc, gorev), D);
  const Y = gorev === 'Data2txt' ? yapiKur(kaynak, esc, U) : null;
  const T = talimat ? birimKur(kacis(talimat), [[0, talimat.length]], B, [], [[0, talimat.length]], D)[0] : null;
  const cumleler = [], icler = [], say = new Map();
  for (const [cb, ce] of cumleler3(cevap)) {
    const A = capalar2(cb, ce, g17, cevap, B, D), n2 = A.length;
    if (Y && Y.ok) A.push(...capalar3(cb, ce, cevap));
    let tcov = 0n;
    if (T) A.forEach((c, i) => { if ((c[0] === 'ad' || c[0] === 'alinti') && kapsar2(c, T)) tcov |= 1n << BigInt(i); });
    const cov = U.map((u, ui) => { let m = 0n; A.forEach((c, i) => { if (i < n2 ? kapsar2(c, u) : kapsarYapi(c, ui, Y, KURAL.saat_kipi)) m |= 1n << BigInt(i); }); return m; });
    const sa = A.filter((c) => c[0] === 'saat').map((c) => [c[3], c[4]]);
    const devir = A.map((c) => c[0] === 'sayi' && sa.some(([x, y]) => x <= c[3] && c[4] <= y));   // saat iddiasının içindeki sayı saat çapasına devredilir
    const k = karar(A.map((c, i) => i).filter((i) => !devir[i]), cov, tcov, U, KURAL.K, A, cevap);
    const kay = { konum: [cb, ce], capalar: A.map((c, i) => capaYaz(c, devir[i], E)), baglam: k.baglam, karar: k.karar };
    if (k.karar === 'kabul') kay.tanik = { birimler: k.tanik, destek: destekKur(k.tanik, k.ic.gerekli, cov) };
    if (k.karar === 'ret_yok') kay.eksik = k.eksik;
    cumleler.push(kay); icler.push({ cov, ic: k.ic });
    say.set(k.karar, (say.get(k.karar) || 0) + 1);
  }
  let durum;
  if (gorev !== 'Data2txt' || !Y || !Y.ok) durum = 'MODEL_MISMATCH_RISK';
  else if ([...say.keys()].some((x) => x.startsWith('ret'))) durum = 'UNSUPPORTED_PRIOR';
  else if (say.get('capasiz')) durum = 'PARTIAL_BLIND_SPOT';
  else durum = 'VERIFIED_CONDITIONAL';
  const sayim = {}; for (const x of [...say.keys()].sort()) sayim[x] = say.get(x);
  const govde = {
    surum: MAKBUZ_SURUM, adaptor: ADAPTOR, kural: KURAL, tarih: null,
    girdi: { cevap_sha256: await sha256(gm.cevap), kaynak_sha256: await sha256(gm.kaynak), talimat_sha256: gm.talimat ? await sha256(gm.talimat) : null,
      gorev, bicim: 'en', v17_sha256: v17.sha256, v17_arac: v17.govde.arac },
    birimler: U.map((u) => [u.b, u.e]),
    yapi: Y && Y.ok ? { ozellik_birimi: Y.oz_birim, saat_birimi: Y.saat_birim } : null,
    cumleler, hukum: { durum, sayim }, sinir: SINIR, onceki_makbuz_sha256: null,
  };
  return { govde, icler, U };
}

// ------------------------------------------------------------------ denetim
async function denetle(kayit, ortam) {
  const kalem = [], ekle = (ad, durum, ayrinti) => kalem.push({ ad, durum, ayrinti });
  const bitir = (tanikEsit) => { const gecti = kalem.every((k) => k.durum === 'gecti'); return { surum: SURUM, gecti, durum: gecti ? kayit.makbuz.govde.hukum.durum : 'TAMPERED_OR_INVALID', kalem, tanik_esit: tanikEsit }; };
  const mk = kayit && kayit.makbuz, g = mk && mk.govde, gm = kayit && kayit.girdi_metin;
  if (!sozlukMu(g) || typeof mk.sha256 !== 'string' || !sozlukMu(gm)) { ekle('muhur', 'dustu', 'govde, sha256 ya da girdi_metin yok'); return { surum: SURUM, gecti: false, durum: 'TAMPERED_OR_INVALID', kalem }; }
  // 1 mühür
  const muhur = (await sha256(kanonik(g))) === mk.sha256;
  ekle('muhur', muhur ? 'gecti' : 'dustu', muhur ? mk.sha256 : 'kanonik govdenin SHA-256 degeri makbuzdakiyle ayni degil');
  // 2 sürüm, bağdaştırıcı, kural seti, sınır; denetçinin sözlüğü
  const sorun = [];
  if (g.surum !== MAKBUZ_SURUM) sorun.push('surum');
  if (kanonik(g.adaptor) !== kanonik(ADAPTOR)) sorun.push('adaptor');
  if (kanonik(g.kural) !== kanonik(KURAL)) sorun.push('kural seti');
  if (kanonik(g.sinir) !== kanonik(SINIR)) sorun.push('sinir cumleleri');
  if (typeof g.tarih !== 'string' || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(g.tarih)) sorun.push('tarih');
  if (!(g.onceki_makbuz_sha256 === null || (typeof g.onceki_makbuz_sha256 === 'string' && /^[0-9a-f]{64}$/.test(g.onceki_makbuz_sha256)))) sorun.push('onceki makbuz');
  if (kanonik(ortam.sozluk) !== kanonik(KURAL.sozluk)) sorun.push('denetcinin sozlugu kural setindekiyle ayni degil');
  ekle('surum', sorun.length ? 'dustu' : 'gecti', sorun.length ? sorun.join(', ') : MAKBUZ_SURUM + ' / ' + ADAPTOR.id + ' ' + ADAPTOR.version + ' / R3');
  // 3 girdi
  const gi = sozlukMu(g.girdi) ? g.girdi : {}, s2 = [];
  if (typeof gm.cevap !== 'string' || typeof gm.kaynak !== 'string' || !(gm.talimat === null || gm.talimat === undefined || typeof gm.talimat === 'string')) s2.push('girdi metni');
  else {
    if ((await sha256(gm.cevap)) !== gi.cevap_sha256) s2.push('cevap sha256');
    if ((await sha256(gm.kaynak)) !== gi.kaynak_sha256) s2.push('kaynak sha256');
    if ((gm.talimat ? await sha256(gm.talimat) : null) !== gi.talimat_sha256) s2.push('talimat sha256');
  }
  if (!GOREVLER.has(gi.gorev)) s2.push('gorev');
  if (gi.bicim !== 'en') s2.push('dil');
  const v17 = kayit.v17;
  if (!sozlukMu(v17) || !sozlukMu(v17.govde) || v17.sha256 !== gi.v17_sha256 || v17.govde.arac !== gi.v17_arac) s2.push('v1.7 makbuzu govdedeki izle ayni degil');
  else if (!s2.includes('girdi metni')) {
    const d17 = await ortam.HAL_DENETCI.denetle({ govde: v17.govde, sha256: v17.sha256, girdi_metin: { cevap: gm.cevap, kaynak: gm.kaynak, denklem: '' } }, ortam.HAL_HEDEF);
    if (!d17.gecti) s2.push('v1.7 makbuzu denetci_hal_v1.3 sinavini gecmedi: ' + d17.kalem.filter((k) => k.durum !== 'gecti').map((k) => k.ad).join(','));
  }
  ekle('girdi', s2.length ? 'dustu' : 'gecti', s2.length ? s2.join(', ') : 'cevap, kaynak, talimat ve v1.7 makbuzu tutarli');
  if (s2.length) return bitir(null);
  // 4 yeniden kurma
  let R;
  try { R = await yenidenKur(gm, gi.gorev, v17, ortam); }
  catch (x) { ekle('yeniden', 'dustu', (String(x.message).startsWith('KAPSAM') ? 'kapsam disi girdi: ' : 'yeniden kurulamadi: ') + x.message); return bitir(null); }
  const r = R.govde, s3 = [];
  if (kanonik(r.birimler) !== kanonik(g.birimler)) s3.push('kaynak birimleri');
  if (kanonik(r.yapi) !== kanonik(g.yapi)) s3.push('yapi birimleri');
  if (!Array.isArray(g.cumleler) || g.cumleler.length !== r.cumleler.length) s3.push('cumle sayisi');
  else r.cumleler.forEach((c, i) => {
    const m = g.cumleler[i], { tanik, ...cT } = c, { tanik: mt, ...mT } = sozlukMu(m) ? m : {};
    if (kanonik(cT) !== kanonik(mT)) {
      const alan = ['konum', 'capalar', 'baglam', 'karar', 'eksik'].find((a) => kanonik(cT[a]) !== kanonik(mT[a])) || 'alan';
      s3.push('cumle ' + i + ' ' + alan);
    } else if ((tanik === undefined) !== (mt === undefined)) s3.push('cumle ' + i + ' tanik var/yok');
  });
  if (kanonik(r.hukum) !== kanonik(g.hukum)) s3.push('hukum');
  ekle('yeniden', s3.length ? 'dustu' : 'gecti', s3.length ? s3.slice(0, 5).join(', ') + (s3.length > 5 ? ' (+' + (s3.length - 5) + ')' : '') : R.govde.cumleler.length + ' cumle, ' + R.U.length + ' birim baştan kuruldu');
  // 5 tanık
  const s4 = []; let tanikEsit = 0, tanikSay = 0;
  if (!s3.length) r.cumleler.forEach((c, i) => {
    if (c.karar !== 'kabul') return;
    tanikSay++;
    const t = g.cumleler[i].tanik, hata = tanikSina(t, R.icler[i].ic, R.icler[i].cov, R.U, KURAL.K);
    if (hata) s4.push('cumle ' + i + ': ' + hata);
    else { if (kanonik(t) === kanonik(c.tanik)) tanikEsit++; c.tanik = t; }
  });
  ekle('tanik', s3.length ? 'dustu' : (s4.length ? 'dustu' : 'gecti'), s3.length ? 'yeniden kurma dustugu icin sinanmadi' : (s4.length ? s4.slice(0, 5).join(', ') : tanikSay + ' kabulun tanigi gecerli'));
  // 6 bütün gövde
  r.tarih = g.tarih; r.onceki_makbuz_sha256 = g.onceki_makbuz_sha256;
  const tam = kanonik(r) === kanonik(g);
  ekle('govde', tam ? 'gecti' : 'dustu', tam ? 'govde baştan kurulanla ayni' : 'govde baştan kurulanla ayni degil');
  return bitir({ esit: tanikEsit, toplam: tanikSay });
}

function ortamKur(yollar, HAL_DENETCI, HAL_HEDEF) {   // Node: sözlük dosyaları okunur, açılır, parmak izleri alınır
  const fs = require('fs'), cr = require('crypto');
  const aff = fs.readFileSync(yollar.aff), dic = fs.readFileSync(yollar.dic), iz = (b, a) => cr.createHash(a).update(b).digest('hex');
  const D = sozlukAc(aff.toString('utf8'), dic.toString('utf8'));
  return { D, HAL_DENETCI, HAL_HEDEF, sozluk: { aff_md5: iz(aff, 'md5'), dic_md5: iz(dic, 'md5'), aff_sha256: iz(aff, 'sha256'), dic_sha256: iz(dic, 'sha256'), bicim: D.size } };
}

const BAGLAMA_DENETCI = { SURUM, MAKBUZ_SURUM, DURUMLAR, denetle, yenidenKur, ortamKur, kanonik, sha256,
  ic: { pyKaynak, P, LEKS, sozlukAc, alintiHukumleri, cumleler3, ozellikAnma, saatIddialari, tanikSina,
    desen: { CUMLECIK, OLUMSUZ_ON, OLUMSUZ_DEGIL, BILINMEZ_GUCLU, BILINMEZ, BILGI, FIIL, SOZ, ARALIK, TEK, GUN_ARALIK, GUN_TEK, HER_GUN, HAFTA_ICI, HAFTA_SONU,
      KAPALI, SAAT_IPUCU, OGUN, PARCA, HARIC, HARIC_ILE, OLUMSUZ_SON, BILINMEZ_SON, GORELI, SONRA_FIIL, MUZIK_SONRA, AMB_SONRA, MUZIK_FIIL, AMB_ONCE, AMPM, ARA,
      VEYA, THE, NO_MENT, AND, BASKA, DIVE, SOZDIZE, KAP_SAAT, YIRMIDORT, ACIK, YELP, QA: QA_P, YORUM: YORUM_P, KATEGORI: KATEGORI_P, TOK, KUCUK_SOZ, TOK2, TEMIZ1, TEMIZ2, SIK } } };
kok.BAGLAMA_DENETCI = BAGLAMA_DENETCI;
if (typeof module !== 'undefined' && module.exports) module.exports = BAGLAMA_DENETCI;
})(typeof globalThis !== 'undefined' ? globalThis : this);
