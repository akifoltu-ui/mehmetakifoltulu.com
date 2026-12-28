/* isci_yokluk_v1.js — arena botu (Web Worker) · arena bot worker
 * Mehmet Akif Oltulu, 2026. Tüm hakları saklıdır. PolyForm Noncommercial 1.0.0
 *
 * Bot yalnız ARAR; hiçbir şey kanıtlamaz. Bulduğu en iyi diziliş ana iş parçacığına gönderilir,
 * orada TAM aritmetikle yeniden ölçülür ve makbuz ondan kurulur. Botun 64 bitlik değeri
 * makbuza girmez.
 *
 * Yöntem: çok başlangıçlı tavlama + küçük adımlı yerel iniş. Ders kitabı; özel bir şey yok.
 * (Gerçek alt sınırın kanıtı bu yolla elde edilmez; bu botun duvara ne kadar UZAK kaldığı
 *  sayfanın göstermek istediği şeyin ta kendisidir.)
 */
'use strict';

let dur = false;
// ölçülmüş tavan: yarıçap 1,6 üstüne çıkınca arama kötü havzaya düşüyor (bkz. yeniden başlatma notu)
const R_TAVAN = 1.5;

function F(ax, ay, n) {
  const px = ax.slice(), py = ay.slice();
  let best = 0, kEn = 2;
  for (let k = 1; k <= n + 1; k++) {
    if (k > 1) for (let j = 0; j < n; j++) { const nx = px[j] * ax[j] - py[j] * ay[j]; py[j] = px[j] * ay[j] + py[j] * ax[j]; px[j] = nx; }
    if (k < 2) continue;
    let sx = 0, sy = 0;
    for (let j = 0; j < n; j++) { sx += px[j]; sy += py[j]; }
    const m = Math.hypot(sx, sy);
    if (m > best) { best = m; kEn = k; }
  }
  return { F: best, k: kEn };
}

/** th,r -> ax,ay  (ilk nokta 1'de sabit) */
function kur(n, th, r, ax, ay) {
  ax[0] = 1; ay[0] = 0;
  for (let j = 1; j < n; j++) { ax[j] = r[j - 1] * Math.cos(th[j - 1]); ay[j] = r[j - 1] * Math.sin(th[j - 1]); }
}

function tavla(n, th, r, adim, T0, T1) {
  const d = n - 1, ax = new Array(n), ay = new Array(n);
  kur(n, th, r, ax, ay);
  let cur = F(ax, ay, n).F, en = cur;
  const bth = th.slice(), br = r.slice();
  for (let i = 0; i < adim; i++) {
    const T = T0 * Math.pow(T1 / T0, i / adim);
    const j = (Math.random() * d) | 0;
    const oth = th[j], orr = r[j];
    const mod = (Math.random() * 3) | 0;
    if (mod === 0) th[j] += (Math.random() - 0.5) * T * 8;
    else if (mod === 1) { r[j] += (Math.random() - 0.5) * T * 4; if (r[j] < 1) r[j] = 1; if (r[j] > R_TAVAN) r[j] = R_TAVAN; }
    else { th[j] += (Math.random() - 0.5) * T * 8; r[j] += (Math.random() - 0.5) * T * 4; if (r[j] < 1) r[j] = 1; if (r[j] > R_TAVAN) r[j] = R_TAVAN; }
    kur(n, th, r, ax, ay);
    const v = F(ax, ay, n).F;
    if (v < cur || Math.random() < Math.exp(-(v - cur) / (T * 0.08))) {
      cur = v;
      if (v < en) { en = v; for (let q = 0; q < d; q++) { bth[q] = th[q]; br[q] = r[q]; } }
    } else { th[j] = oth; r[j] = orr; }
  }
  for (let q = 0; q < n - 1; q++) { th[q] = bth[q]; r[q] = br[q]; }
  return en;
}

function cila(n, th, r) {
  const d = n - 1, ax = new Array(n), ay = new Array(n);
  kur(n, th, r, ax, ay);
  let cur = F(ax, ay, n).F;
  for (let ad = 1e-2; ad > 1e-11; ad *= 0.6) {
    let gelisme = true, tur = 0;
    while (gelisme && tur++ < 60) {
      gelisme = false;
      for (let j = 0; j < d; j++) {
        for (let s = 0; s < 4; s++) {
          const oth = th[j], orr = r[j];
          if (s === 0) th[j] += ad; else if (s === 1) th[j] -= ad;
          else if (s === 2) { r[j] += ad; if (r[j] > R_TAVAN) r[j] = R_TAVAN; } else { r[j] -= ad; if (r[j] < 1) r[j] = 1; }
          kur(n, th, r, ax, ay);
          const v = F(ax, ay, n).F;
          if (v < cur - 1e-15) { cur = v; gelisme = true; } else { th[j] = oth; r[j] = orr; }
        }
      }
    }
  }
  return cur;
}

self.onmessage = function (e) {
  const d = e.data || {};
  if (d.komut === 'dur') { dur = true; return; }
  if (d.komut !== 'kos') return;
  dur = false;
  const n = d.n | 0, baslangic = d.baslangic || 40, adim = d.adim || 60000;
  const dd = n - 1;
  let enIyi = Infinity, bth = null, br = null, deneme = 0;

  for (let b = 0; b < baslangic && !dur; b++) {
    const th = new Array(dd), r = new Array(dd);
    if (b === 0 && d.th && d.r) { for (let j = 0; j < dd; j++) { th[j] = d.th[j]; r[j] = d.r[j]; } }
    // ÖLÇÜLDÜ (2026-12-28): yeniden başlatmada yarıçapı 3'e kadar serbest bırakmak büyük n'de
    // aramayı 1,56–1,77 yarıçaplı kötü havzalara düşürüyordu (n = 30'da F = 219083'e kaçtı).
    // İyi dizilişlerin yarıçapı 1,00–1,10 bandında ölçüldü; yeniden başlatma oraya daraltıldı.
    else for (let j = 0; j < dd; j++) { th[j] = 2 * Math.PI * Math.random(); r[j] = Math.random() < 0.6 ? 1 : 1 + Math.random() * 0.3; }

    tavla(n, th, r, adim, 0.6, 1e-7);
    const v = cila(n, th, r);
    deneme += adim;
    if (v < enIyi) {
      enIyi = v; bth = th.slice(); br = r.slice();
      self.postMessage({ tur: 'iyilesme', F: enIyi, th: bth, r: br, deneme });
    } else {
      self.postMessage({ tur: 'ilerleme', F: enIyi, deneme });
    }
  }
  self.postMessage({ tur: 'bitti', F: enIyi, th: bth, r: br, deneme, durduruldu: dur });
};
