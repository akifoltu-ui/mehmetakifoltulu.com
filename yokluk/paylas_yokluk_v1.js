/* paylas_yokluk_v1.js — paylaşım katmanı: URL durumu + PNG makbuz kartı
 * Mehmet Akif Oltulu, 2026. PolyForm Noncommercial 1.0.0
 *
 * GÜVENLİK SÖZLEŞMESİ (bu dosyanın var oluş sebebi):
 *  1) URL'den gelen HİÇBİR şey DOM'a işaretleme (innerHTML) olarak yazılmaz.
 *     Sayılar sayı olarak ayrıştırılır ve sınırlanır; ifade, forma konmadan
 *     ÖNCE güvenli ayrıştırıcıdan geçirilir, geçmezse HİÇ alınmaz.
 *  2) Makbuz kartı yalnız <canvas> üzerine çizilir. fillText çalıştırmaz;
 *     kart hiçbir aşamada HTML'e dönüşmez.
 *  3) Dışarıya istek yok: kart yerel olarak üretilir, link yalnız kopyalanır.
 */
(function (kok) {
'use strict';
const SURUM = 'paylas_yokluk_v1.0';
const AY = (typeof require !== 'undefined') ? require('./ayristirici_yokluk_v1.js') : kok.YoklukAyristirici;

/* ---------------- sınırlar (URL'den gelen her şey bunlara uyar) ---------------- */
const SIN = {
  ifade: 400,          // en çok karakter
  sayi: 1e6,           // |alan sınırı| tavanı
  esik: 1e12,          // |eşik| tavanı
  url: 2000            // kurulan bağlantının en çok uzunluğu
};

function sayiOku(ham, tavan) {
  if (typeof ham !== 'string' || ham.length > 32) return null;
  if (!/^-?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(ham)) return null;   // yalnız sayı biçimi
  const v = Number(ham);
  if (!isFinite(v)) return null;
  if (Math.abs(v) > tavan) return null;
  return v;
}

/** URL'den gelen ifadeyi SINAR: uzunluk + güvenli ayrıştırıcı. Geçmezse null. */
function ifadeOku(ham) {
  if (typeof ham !== 'string') return null;
  if (ham.length === 0 || ham.length > SIN.ifade) return null;
  if (/[\u0000-\u001f\u007f]/.test(ham)) return null;        // denetim karakteri yok
  if (!AY) return null;
  try { AY.ayristir(ham, ['x', 'y']); } catch (e) { return null; }
  return ham;
}

/* ---------------- URL durumu ---------------- */
/** location.hash'ten durumu okur. Tek bir alan bile bozuksa TAMAMI reddedilir. */
function durumOku(ham) {
  const h = (typeof ham === 'string') ? ham : (kok.location ? kok.location.hash : '');
  if (!h || h.length < 2 || h.length > SIN.url) return null;
  const p = new URLSearchParams(h.charAt(0) === '#' ? h.slice(1) : h);
  const ifade = ifadeOku(p.get('i'));
  if (!ifade) return null;
  const xa = sayiOku(p.get('xa'), SIN.sayi), xb = sayiOku(p.get('xb'), SIN.sayi);
  const ya = sayiOku(p.get('ya'), SIN.sayi), yb = sayiOku(p.get('yb'), SIN.sayi);
  const e  = sayiOku(p.get('e'), SIN.esik);
  if (xa === null || xb === null || ya === null || yb === null || e === null) return null;
  if (!(xa < xb) || !(ya < yb)) return null;
  return { ifade: ifade, x: [xa, xb], y: [ya, yb], esik: e };
}

/** Durumdan bağlantı kurar. Taban adres verilmezse yalnız hash döner. */
function durumYaz(d, taban) {
  const p = new URLSearchParams();
  p.set('i', d.ifade); p.set('xa', String(d.x[0])); p.set('xb', String(d.x[1]));
  p.set('ya', String(d.y[0])); p.set('yb', String(d.y[1])); p.set('e', String(d.esik));
  const h = '#' + p.toString();
  return (taban ? String(taban).split('#')[0] : '') + h;
}

/* ---------------- PNG makbuz kartı (yalnız canvas) ---------------- */
const R = {
  zemin: '#0b0f14', kutu: '#0f141b', cizgi: 'rgba(240,179,90,0.22)',
  nc: '#f0b35a', tx: '#c9d2dc', dim: '#6f7f90', bas: '#f1f4f8',
  iyi: '#0aac23', kritik: '#dc3c3d', muhur: '#2ec4b6',
  mono: "ui-monospace,'Cascadia Mono','Segoe UI Mono',SFMono-Regular,Menlo,Consolas,monospace",
  sans: "ui-sans-serif,system-ui,'Segoe UI',Roboto,sans-serif"
};
const EN = 1000, OLCEK = 2;

/** uzun metni canvas genişliğine göre satırlara böler */
function sar(g, metin, genislik, enCok) {
  const kelime = String(metin).split(/(\s+|(?=[+\-*/^()]))/);
  const satir = []; let s = '';
  for (let i = 0; i < kelime.length; i++) {
    const d = s + kelime[i];
    if (g.measureText(d).width > genislik && s) { satir.push(s); s = kelime[i].replace(/^\s+/, ''); }
    else s = d;
    if (satir.length >= enCok) break;
  }
  if (s && satir.length < enCok) satir.push(s);
  if (satir.length >= enCok) satir[enCok - 1] = satir[enCok - 1].slice(0, -1) + '…';
  return satir;
}

function sayiKisa(v) {
  const n = Number(v);
  return isFinite(n) ? String(Math.round(n * 1e6) / 1e6) : String(v);
}

/**
 * Kartı çizer ve canvas döndürür. veri:
 *  { karar, ifade, alan:{x,y}, esik, kutu, yaprak, derinlik, muhur, karsi_ornek, tr }
 * Her alan canvas'a METİN olarak çizilir; hiçbiri HTML'e dönüşmez.
 * Yükseklik içeriğe göre hesaplanır — ölü boşluk bırakmaz.
 */
function kartCiz(veri, belge) {
  const dok = belge || kok.document;
  const T = !!veri.tr;

  // --- 1. ÖLÇÜM: once satirlari olc, sonra yuksekligi belirle ---
  const olc = dok.createElement('canvas').getContext('2d');
  olc.font = '16px ' + R.mono;
  const ifadeSatir = sar(olc, veri.ifade, EN - 72, 4);

  const muhurVar = /^[0-9a-f]{64}$/.test(String(veri.muhur || ''));
  const ornekVar = !!(veri.karsi_ornek && veri.karsi_ornek.x && veri.karsi_ornek.y);

  let y = 86;                                  // ust serit
  const yKarar = y + 54;  y = yKarar + 46;
  const yIddia = y;       y = yIddia + 26 + ifadeSatir.length * 24 + 6;
  const yAlan = y;        y = yAlan + 26;
  const yKutu = y;        y = yKutu + 74 + 26;
  const yAlt = y;                              // mühür / karşı örnek / not
  let altYuk = 0;
  if (muhurVar) altYuk = 60;
  else if (ornekVar) altYuk = 60;
  else altYuk = 30;
  y = yAlt + altYuk + 26;
  const BOY = Math.max(420, y + 62);           // + alt bilgi

  // --- 2. ÇİZİM ---
  const c = dok.createElement('canvas');
  c.width = EN * OLCEK; c.height = BOY * OLCEK;
  const g = c.getContext('2d');
  g.setTransform(OLCEK, 0, 0, OLCEK, 0, 0);

  g.fillStyle = R.zemin; g.fillRect(0, 0, EN, BOY);
  g.strokeStyle = R.cizgi; g.lineWidth = 2; g.strokeRect(1, 1, EN - 2, BOY - 2);

  g.fillStyle = R.kutu; g.fillRect(1, 1, EN - 2, 86);
  g.beginPath(); g.moveTo(1, 87); g.lineTo(EN - 1, 87); g.strokeStyle = R.cizgi; g.lineWidth = 1; g.stroke();
  g.fillStyle = R.nc; g.font = '600 13px ' + R.sans;
  g.fillText(T ? 'YOKLUK İSPATI MOTORU' : 'IMPOSSIBILITY ENGINE', 36, 36);
  g.fillStyle = R.bas; g.font = '700 26px ' + R.sans;
  g.fillText(T ? 'Makbuz' : 'Receipt', 36, 68);
  const tarih = new Date().toISOString().slice(0, 10);
  g.fillStyle = R.dim; g.font = '13px ' + R.mono;
  g.fillText(tarih, EN - 36 - g.measureText(tarih).width, 68);

  let renk = R.dim, metin = String(veri.karar || '');
  if (veri.karar === 'YOK')      { renk = R.iyi;    metin = T ? 'ÇÖZÜM YOK — İSPATLANDI' : 'NO SOLUTION — PROVEN'; }
  else if (veri.karar === 'VAR') { renk = R.kritik; metin = T ? 'ÇÖZÜM VAR' : 'SOLUTION EXISTS'; }
  else                           { renk = R.nc;     metin = T ? 'BELİRSİZ — BÜTÇE YETMEDİ' : 'UNDECIDED — BUDGET EXHAUSTED'; }
  g.fillStyle = renk; g.font = '700 30px ' + R.mono;
  g.fillText(metin, 36, yKarar);

  g.fillStyle = R.dim; g.font = '600 12px ' + R.sans;
  g.fillText(T ? 'İDDİA' : 'CLAIM', 36, yIddia);
  g.fillStyle = R.tx; g.font = '16px ' + R.mono;
  for (let i = 0; i < ifadeSatir.length; i++) g.fillText(ifadeSatir[i], 36, yIddia + 26 + i * 24);
  g.fillStyle = R.dim; g.font = '14px ' + R.mono;
  g.fillText((T ? '  bu alanda ' : '  on this domain ') +
             'x∈[' + veri.alan.x[0] + ', ' + veri.alan.x[1] + ']  ' +
             'y∈[' + veri.alan.y[0] + ', ' + veri.alan.y[1] + ']  ' +
             (T ? 'eşik ' : 'threshold ') + veri.esik, 36, yAlan);

  const kutular = [
    [T ? 'kutu' : 'boxes',    String(veri.kutu)],
    [T ? 'yaprak' : 'leaves', String(veri.yaprak)],
    [T ? 'derinlik' : 'depth', String(veri.derinlik)]
  ];
  const kw = (EN - 72 - 24) / 3;
  for (let i = 0; i < 3; i++) {
    const x = 36 + i * (kw + 12);
    g.fillStyle = R.kutu; g.fillRect(x, yKutu, kw, 74);
    g.strokeStyle = R.cizgi; g.lineWidth = 1; g.strokeRect(x + 0.5, yKutu + 0.5, kw - 1, 73);
    g.fillStyle = R.dim; g.font = '600 11px ' + R.sans;
    g.fillText(kutular[i][0].toUpperCase(), x + 16, yKutu + 26);
    g.fillStyle = R.bas; g.font = '600 24px ' + R.mono;
    g.fillText(kutular[i][1], x + 16, yKutu + 58);
  }

  // karara gore alt blok: muhur / karsi ornek / not
  g.fillStyle = R.dim; g.font = '600 12px ' + R.sans;
  if (muhurVar) {
    g.fillText(T ? 'MÜHÜR — SHA-256' : 'SEAL — SHA-256', 36, yAlt);
    g.fillStyle = R.muhur; g.font = '15px ' + R.mono;
    const m = String(veri.muhur);
    g.fillText(m.slice(0, 32), 36, yAlt + 26);
    g.fillText(m.slice(32), 36, yAlt + 48);
  } else if (ornekVar) {
    g.fillText(T ? 'KARŞI ÖRNEK — iddiayı düşüren kutu' : 'COUNTEREXAMPLE — the box that refutes the claim', 36, yAlt);
    g.fillStyle = R.kritik; g.font = '15px ' + R.mono;
    g.fillText('x ∈ [' + sayiKisa(veri.karsi_ornek.x[0]) + ', ' + sayiKisa(veri.karsi_ornek.x[1]) + ']', 36, yAlt + 26);
    g.fillText('y ∈ [' + sayiKisa(veri.karsi_ornek.y[0]) + ', ' + sayiKisa(veri.karsi_ornek.y[1]) + ']', 36, yAlt + 48);
  } else {
    g.fillStyle = R.nc; g.font = '14px ' + R.mono;
    g.fillText(T ? 'Bu koşum için sertifika düzenlenmez.' : 'No certificate is issued for this run.', 36, yAlt + 10);
  }

  g.fillStyle = R.kutu; g.fillRect(1, BOY - 62, EN - 2, 61);
  g.beginPath(); g.moveTo(1, BOY - 62); g.lineTo(EN - 1, BOY - 62);
  g.strokeStyle = R.cizgi; g.lineWidth = 1; g.stroke();
  g.fillStyle = R.tx; g.font = '13px ' + R.sans;
  g.fillText(muhurVar
      ? (T ? 'Bu makbuz bana güvenmeni gerektirmez: sertifikayı indirip kendi makinende yeniden denetle.'
           : 'This receipt does not ask you to trust me: download the certificate and re-check it yourself.')
      : (T ? 'Yokluk iddiası bu alanda geçerli değil — motor bunu saklamaz, gösterir.'
           : 'The impossibility claim does not hold here — the engine shows this rather than hiding it.'),
    36, BOY - 36);
  g.fillStyle = R.dim; g.font = '12px ' + R.mono;
  g.fillText('mehmetakifoltulu.com', 36, BOY - 16);
  return c;
}

function kartIndir(veri, belge) {
  const dok = belge || kok.document;
  const c = kartCiz(veri, dok);
  const ad = 'yokluk_makbuz_' + String(veri.muhur || '').slice(0, 12) + '.png';
  if (c.toBlob) {
    c.toBlob(function (b) {
      const u = URL.createObjectURL(b), a = dok.createElement('a');
      a.href = u; a.download = ad;
      dok.body.appendChild(a); a.click(); dok.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(u); }, 1500);
    }, 'image/png');
  }
  return c;
}

const API = { SURUM, SIN, sayiOku, ifadeOku, durumOku, durumYaz, kartCiz, kartIndir, sar };
if (typeof module !== 'undefined' && module.exports) module.exports = API;
else kok.YoklukPaylas = API;
})(typeof self !== 'undefined' ? self : this);
