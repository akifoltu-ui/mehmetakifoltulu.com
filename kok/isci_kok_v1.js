/* isci_kok_v1.js — Kök Sertifikası hesap katmanı. Arka plan işçisinde çalışır; işçi açılamazsa aynı kod sayfada çalışır.
 * Motor ve denetçi ayrı dosyalardır; denetçi motoru çağırmaz. */
'use strict';
(function () {
  const isciMi = typeof importScripts === 'function' && typeof document === 'undefined';
  if (isciMi) importScripts('motor_kok_v1_1.js', 'denetci_kok_v1.js');
  const kok = isciMi ? self : window;
  const K = kok.KokMotor, D = kok.KokDenetci, X = K.xi;
  let xiVeri = null, xiM = null;
  const simdi = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

  async function xiYukle(adres) {
    if (xiM) return;
    const r = await fetch(adres + 'xi_moment_v1.json', { cache: 'force-cache' });
    if (!r.ok) throw new Error('xi verisi ' + r.status);
    xiVeri = await r.json(); xiM = X.xiYukle(xiVeri);
  }
  function pivotOzet(p) {
    return { H: p.H.map((x) => ({ i: x.isaret, y: x.yaklasik, g: x.genislik })), H1: p.H1.map((x) => ({ i: x.isaret, y: x.yaklasik, g: x.genislik })), ilk: X.ilkNegatif(p) };
  }
  async function isle(g) {
    const kimlik = g.kimlik, t0 = simdi();
    try {
      if (g.is === 'ping') return { kimlik, is: 'ping', tamam: true };
      if (g.is === 'coz') {
        const p = g.ifade !== undefined ? K.cozumle(g.ifade) : g.katsayi.map((x) => K.Q.of(x));
        const r = K.cozum(p, { yon: g.yon || 'oto' });
        const mk = await K.makbuz(r);
        return { kimlik, is: 'coz', sonuc: r, makbuz: mk, ms: simdi() - t0 };
      }
      if (g.is === 'denetle') return { kimlik, is: 'denetle', sonuc: await D.denetle(g.makbuz), ms: simdi() - t0 };
      if (g.is === 'muhurle') return { kimlik, is: 'muhurle', sha256: await D.sha256(D.kanonik(g.govde)) }; // bozma sınavı: denetçinin kendi SHA-256'sı
      if (g.is === 'xi_temel') {
        await xiYukle(g.kok);
        const p = X.xiPivotlar(xiM, null);
        let ort = 0, top = 0; // sertifikadaki h ve h1 aralıklarıyla örtüşme
        for (const [ad, ref] of [['H', xiVeri.h], ['H1', xiVeri.h1]]) p.ham[ad].forEach((x, k) => {
          const r = X.aralikOndaliktan(ref[k][0], ref[k][1]); top++;
          if (!(x[1] < r[0] || r[1] < x[0])) ort++;
        });
        return { kimlik, is: 'xi_temel', pivot: pivotOzet(p), ortusme: [ort, top], kaynak: xiVeri.kaynak, ms: simdi() - t0 };
      }
      if (g.is === 'xi') {
        await xiYukle(g.kok);
        const p = X.xiPivotlar(xiM, X.dortluMoment(g.delta, g.gamma, 12));
        return { kimlik, is: 'xi', pivot: pivotOzet(p), delta: g.delta, gamma: g.gamma, ms: simdi() - t0 };
      }
      return { kimlik, is: g.is, hata: 'bilinmeyen istek' };
    } catch (e) {
      return { kimlik, is: g.is, hata: String((e && e.message) || e) };
    }
  }
  if (isciMi) self.onmessage = async (ev) => self.postMessage(await isle(ev.data || {}));
  else window.KokIsci = { isle };
})();
