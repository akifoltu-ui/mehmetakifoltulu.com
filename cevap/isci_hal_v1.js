/* isci_hal_v1.js — Cevap Denetçisi arka plan işçisi: motor ve ayrı denetçi burada çalışır, sayfa yalnız çizer.
 * Mehmet Akif Oltulu, 2026. Tüm hakları saklıdır. */
importScripts('veri_hal_v1.js', 'motor_hal_v1_6_1.js', 'denetci_hal_v1_2.js');
self.onmessage = async (ev) => {
  const g = ev.data || {};
  if (g.is === 'ping') { self.postMessage({ is: 'ping', kimlik: g.kimlik }); return; }
  try {
    if (g.is === 'denetle') self.postMessage({ kimlik: g.kimlik, sonuc: await self.HAL.denetle(g.cevap, g.kaynak, g.ayar) });
    else if (g.is === 'sina') self.postMessage({ kimlik: g.kimlik, sonuc: await self.HAL_DENETCI.denetle(g.makbuz, self.HAL_HEDEF) });
    else self.postMessage({ kimlik: g.kimlik, hata: 'bilinmeyen is' });
  } catch (e) { self.postMessage({ kimlik: g.kimlik, hata: String((e && e.message) || e) }); }
};
