/* isci_ispat_v1.js — Modül B işçisi (Web Worker)
 * Mehmet Akif Oltulu, 2026. PolyForm Noncommercial 1.0.0
 * Arayüzü (UI) asla kilitlemez: ispat burada koşar, kutular parça parça yollanır.
 */
'use strict';
importScripts('aralik_yokluk_v1.js', 'ayristirici_yokluk_v1.js', 'ispat_yokluk_v1.js');

const IS = self.YoklukIspat;

self.onmessage = async function (ev) {
  const g = ev.data;
  if (g.cmd !== 'ispatla') return;
  let yigin = [];
  let sayac = 0;
  const t0 = Date.now();

  function gonder(zorla) {
    if (yigin.length && (zorla || yigin.length >= 240)) {
      self.postMessage({ tur: 'kutular', kutular: yigin, sayac: sayac, sure: Date.now() - t0 });
      yigin = [];
    }
  }

  try {
    const sonuc = IS.ispatla(g.ifade, g.alan, g.esik, g.butce, function (kutu, karar, derinlik) {
      sayac++;
      const adlar = Object.keys(kutu).sort();
      yigin.push({
        x: [kutu[adlar[0]].a, kutu[adlar[0]].b],
        y: adlar[1] ? [kutu[adlar[1]].a, kutu[adlar[1]].b] : [0, 0],
        k: karar === 'muhurlu' ? 1 : karar === 'karsiornek' ? 2 : 0,
        d: derinlik
      });
      gonder(false);
    });
    gonder(true);
    let sert = null;
    if (sonuc.karar === 'YOK') sert = await IS.muhurle(sonuc);
    self.postMessage({ tur: 'bitti', sonuc: sonuc, sertifika: sert, sure: Date.now() - t0 });
  } catch (e) {
    gonder(true);
    self.postMessage({ tur: 'hata', mesaj: String(e && e.message ? e.message : e) });
  }
};
