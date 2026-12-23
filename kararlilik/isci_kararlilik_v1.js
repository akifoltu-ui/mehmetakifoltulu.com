/* isci_kararlilik_v1.js — Kararlılık Sertifikası hesap katmanı. Arka plan işçisinde çalışır; işçi açılamazsa aynı kod sayfada çalışır.
 * Motor ve denetçi ayrı dosyalardır; denetçi motoru çağırmaz.
 * Mehmet Akif Oltulu, 2026. Tüm hakları saklıdır. */
'use strict';
(function () {
  const isciMi = typeof importScripts === 'function' && typeof document === 'undefined';
  if (isciMi) importScripts('motor_kararlilik_v1.js', 'denetci_kararlilik_v1.js');
  const kok = isciMi ? self : window;
  const M = kok.KararlilikMotor, D = kok.KararlilikDenetci, Q = M.Q;
  const simdi = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

  // ------------------------------------------------------------ girdi → kapalı çevrim polinomu
  function kur(g) {
    const kip = g.kip;
    if (kip === 'polinom') {
      let p; try { p = M.cozumle(g.ifade); } catch (e) { throw new Error('[p] ' + e.message); }
      if (M.derece(p) < 1) throw new Error('[p] derece en az 1 olmali');
      return { kip, p, girdi: { ifade: g.ifade, katsayi: M.kirp(p).map(String) } };
    }
    let N, Dp;
    try { N = M.cozumle(g.N); } catch (e) { throw new Error('[N] ' + e.message); }
    try { Dp = M.cozumle(g.D); } catch (e) { throw new Error('[D] ' + e.message); }
    if (!N.length) throw new Error('[N] pay sifir olamaz');
    if (M.derece(Dp) < 1) throw new Error('[D] payda en az birinci derece olmali');
    const sayi = (x, ad) => { try { return Q.parse(String(x).trim() === '' ? '0' : x); } catch (e) { throw new Error('kazanc okunamadi: ' + ad); } };
    if (kip === 'kazanc') {
      const K = sayi(g.K, 'K');
      const tg = { N, D: Dp, K };
      return { kip, p: M.kapaliCevrim('kazanc', tg), tg, girdi: { ifadeN: g.N, ifadeD: g.D, N: N.map(String), D: Dp.map(String), K: K.toString() } };
    }
    const tg = { N, D: Dp, Kp: sayi(g.Kp, 'Kp'), Ki: sayi(g.Ki, 'Ki'), Kd: sayi(g.Kd, 'Kd') };
    return { kip, p: M.kapaliCevrim('pid', tg), tg, girdi: { ifadeN: g.N, ifadeD: g.D, N: N.map(String), D: Dp.map(String), Kp: tg.Kp.toString(), Ki: tg.Ki.toString(), Kd: tg.Kd.toString() } };
  }
  const isr = (x) => (x > 0n ? 1 : x < 0n ? -1 : 0);
  function ozet(s) {
    return { hukum: s.hukum, n: s.n, sag: s.sag, eksen: s.eksen, sol: s.sol, gercel: s.gercel, kompleksCift: s.kompleksCift, sifirKok: s.sifirKok,
      eksenFrekans: s.eksenFrekans, routh: { duzenli: s.routh.duzenli, isaret: s.routh.isaret, satir: s.routh.satir || null },
      hankel: s.stieltjes ? { kararli: s.stieltjes.kararli, m: s.stieltjes.m, m1: s.stieltjes.m1, isaretH: s.stieltjes.minorH.map(isr), isaretH1: s.stieltjes.minorH1.map(isr) } : null };
  }
  const uc = (u, basamak) => (u === null ? null : (u.tam ? { tam: M.kisaYaz(u.tam), yaklasik: u.tam.toNumber(), kapali: !!u.kapali, kesin: true } :
    { l: u.l.ondalik(basamak || 12), r: u.r.ondalik(basamak || 12), yaklasik: (u.l.toNumber() + u.r.toNumber()) / 2, kapali: false, kesin: false }));
  const aralikOzet = (a, basamak) => a.araliklar.map((x) => ({ sol: uc(x.sol, basamak), sag: uc(x.sag, basamak) }));
  const durum = new Map(); // son çözümün tam nesneleri (makbuz için)
  function asagi(q, basamak) { // q > 0: basamak anlamlı haneye AŞAĞI kesilmiş ondalık (güvence yönünde; yalnız ekran)
    const n = q.n < 0n ? -q.n : q.n, d = q.d, p10 = (x) => 10n ** BigInt(x);
    if (n === 0n) return '0';
    let e = n.toString().length - d.toString().length;
    if (!(e >= 0 ? n >= d * p10(e) : n * p10(-e) >= d)) e -= 1;
    const k = basamak - 1 - e;
    const tam = k >= 0 ? (n * p10(k)) / d : n / (d * p10(-k)); // BigInt bölmesi = taban
    return (k >= 0 ? new Q(tam, p10(k)) : new Q(tam * p10(-k), 1n)).ondalik(basamak);
  }
  function polKisa(p) { // gösterim: uzun katsayılar 10 anlamlı haneyle, çok terimde orta kısım "…"
    p = M.kirp(p); const terim = []; let kisaldi = false;
    for (let i = p.length - 1; i >= 0; i--) {
      const c = p[i]; if (c.isZero()) continue;
      let k = M.kisaYaz(c.abs()); if (k.length > 12) { k = c.abs().ondalik(10); kisaldi = true; }
      const bir = k === '1' && i > 0;
      terim.push({ neg: c.sign() < 0, s: (bir ? '' : k) + (i === 0 ? '' : (bir ? '' : '·') + (i === 1 ? 's' : 's^' + i)) });
    }
    let parca = terim; if (terim.length > 9) parca = [...terim.slice(0, 5), null, ...terim.slice(-3)];
    const metin = parca.map((x, j) => (x === null ? ' + …' : (j === 0 ? (x.neg ? '−' : '') : (x.neg ? ' − ' : ' + ')) + x.s)).join('');
    return { metin, kisaldi: kisaldi || terim.length > 9 };
  }

  async function isle(g) {
    const kimlik = g.kimlik, t0 = simdi();
    try {
      if (g.is === 'ping') return { kimlik, is: 'ping', tamam: true };
      if (g.is === 'coz') {
        const k = kur(g.girdi);
        const s = M.sinav(k.p);
        const y = M.yuvarlamaSinavi(k.p);
        let ortak = 0;
        if (k.tg) ortak = M.ebob(k.tg.N, k.tg.D).length - 1;
        durum.set('son', { k, s, y });
        return { kimlik, is: 'coz', sonuc: ozet(s), polinom: polKisa(s.p), yuvarlama: { hukum: y.hukum, sag: y.sag, eksen: y.eksen, degisen: y.degisen },
          kokler: M.aberth(s.p), koklerYuv: M.aberth(y.katsayi), ortak, ms: simdi() - t0 };
      }
      if (g.is === 'ek') { // sönüm payı, tolerans, parametre aralığı ve makbuz
        const son = durum.get('son');
        if (!son) throw new Error('once cozum gerekli');
        const { k, s, y } = son;
        const r = { kip: k.kip, girdi: k.girdi, sinav: s, yuvarlama: y };
        const cikti = { kimlik, is: 'ek' };
        if (s.hukum === 'kararli') {
          r.sonum = M.sonumPayi(s.p);
          r.enBuyukTolerans = M.enBuyukTolerans(s.p);
          const hane = (a, u) => { // alt ile üstün ortak anlamlı hane sayısı (en az 1, en çok 12)
            if (a.isZero() || u.isZero()) return 1;
            const g = u.sub(a).div(u.abs()).toNumber(); return Math.max(1, Math.min(12, Math.floor(-Math.log10(Math.max(g, 1e-300)))));
          };
          const d1 = hane(r.sonum.alt, r.sonum.ust);
          cikti.sonum = { deger: r.sonum.ust.ondalik(Math.min(d1, 7)), hane: d1, alt: r.sonum.alt.ondalik(12), ust: r.sonum.ust.ondalik(12) };
          if (r.enBuyukTolerans) { const e = r.enBuyukTolerans, d2 = hane(e.alt, e.ust); cikti.enBuyuk = { yuzde: asagi(e.alt.mul(Q.int(100)), Math.min(d2, 6)), hane: d2, alt: e.alt.ondalik(12), ust: e.ust.ondalik(12), cokKucuk: !!e.cokKucuk }; } else cikti.enBuyuk = null;
        }
        const t = Q.parse(g.t || '0.1');
        r.tolerans = M.toleransSinavi(s.p, t);
        r.tolerans.t = t;
        cikti.tolerans = { t: t.toString(), kararli: r.tolerans.kararli, koseler: r.tolerans.koseler.map((x) => ({ hukum: x.hukum, sag: x.sag, eksen: x.eksen })) };
        if (k.kip !== 'polinom') {
          const parametre = k.kip === 'kazanc' ? 'K' : (g.parametre || 'Kp');
          const fam = k.kip === 'kazanc' ? { A: k.tg.D, B: k.tg.N } : M.pidAile(k.tg, parametre);
          const a = M.parametreAraligi(fam.A, fam.B);
          r.aralik = Object.assign({ parametre }, a);
          cikti.aralik = { parametre, araliklar: aralikOzet(a, 12), bos: a.bos || null, aday: a.adaylar.length };
        }
        const mk = await M.makbuz(r);
        cikti.makbuz = mk;
        cikti.ms = simdi() - t0;
        return cikti;
      }
      if (g.is === 'harita') { // (Kp, Ki) düzlemi, Kd sabit: her satırda Kp için kesin kararlı aralıklar
        const N = M.cozumle(g.N), Dp = M.cozumle(g.D), Kd = Q.parse(g.Kd);
        const pencere = g.pencere; // {kp: [lo, hi], ki: [lo, hi]} ya da null (otomatik)
        const tg0 = { N, D: Dp, Kd, Kp: Q.parse(g.Kp), Ki: Q.parse(g.Ki) };
        let kp = pencere && pencere.kp, ki = pencere && pencere.ki;
        if (!kp || !ki) { // otomatik pencere: seçili noktadan geçen iki kesin aralıkla
          const aKp = M.parametreAraligi(M.pidAile(tg0, 'Kp').A, M.pidAile(tg0, 'Kp').B, { bit: 24 });
          const aKi = M.parametreAraligi(M.pidAile(tg0, 'Ki').A, M.pidAile(tg0, 'Ki').B, { bit: 24 });
          const sinirlar = (a, merkez) => {
            const v = []; for (const x of a.araliklar) { for (const u of [x.sol, x.sag]) if (u) v.push(u.tam ? u.tam.toNumber() : (u.l.toNumber() + u.r.toNumber()) / 2); }
            return v.filter(Number.isFinite);
          };
          const kpv = tg0.Kp.toNumber(), kiv = tg0.Ki.toNumber();
          const bk = sinirlar(aKp, kpv), bi = sinirlar(aKi, kiv);
          const genis = (v, merkez) => Math.max(Math.abs(merkez), 1) * 3;
          let kpLo = Math.min(0, kpv) - 0.15 * genis(bk, kpv), kpHi = Math.max(kpv, 0) + genis(bk, kpv);
          if (bk.length) { const lo = Math.min(...bk, kpv), hi = Math.max(...bk, kpv); const w = Math.max(hi - lo, Math.abs(kpv), 1); kpLo = Math.min(kpLo, lo - 0.3 * w); kpHi = Math.max(hi + 0.3 * w, kpv * 1.6); if (bk.every((x) => x < kpv)) kpHi = Math.max(kpHi, kpv * 2.5); }
          let kiLo = 0, kiHi = Math.max(kiv, 1) * 3;
          if (bi.length) { const hi = Math.max(...bi, kiv); kiHi = Math.max(hi * 1.3, kiv * 1.5); }
          if (!kp) kp = [kpLo, kpHi];
          if (!ki) ki = [kiLo, kiHi];
        }
        const satir = Math.max(12, Math.min(96, g.satir || 56));
        const kesir = (x) => Q.parse(Number(x).toPrecision(12));
        const satirlar = [];
        for (let j = 0; j < satir; j++) {
          const kiDeger = ki[0] + (ki[1] - ki[0]) * (j + 0.5) / satir;
          const tg = { N, D: Dp, Kd, Ki: kesir(kiDeger), Kp: Q.zero };
          if (tg.Ki.isZero()) tg.Ki = kesir(1e-12);
          const fam = M.pidAile(tg, 'Kp');
          const a = M.parametreAraligi(fam.A, fam.B, { bit: 24 });
          const parca = [];
          for (const x of a.araliklar) {
            const l = x.sol === null ? -Infinity : (x.sol.tam ? x.sol.tam.toNumber() : x.sol.r.toNumber());
            const r = x.sag === null ? Infinity : (x.sag.tam ? x.sag.tam.toNumber() : x.sag.l.toNumber());
            if (r < kp[0] || l > kp[1]) continue;
            parca.push([Math.max(l, kp[0]), Math.min(r, kp[1])]);
          }
          satirlar.push({ ki: kiDeger, parca });
        }
        return { kimlik, is: 'harita', kp, ki, satirlar, ms: simdi() - t0 };
      }
      if (g.is === 'nokta') { // haritada tıklanan nokta: tam karar
        const k = kur(g.girdi);
        const s = M.sinav(k.p, { hizli: true });
        return { kimlik, is: 'nokta', hukum: s.hukum, sag: s.sag, eksen: s.eksen, ms: simdi() - t0 };
      }
      if (g.is === 'denetle') return { kimlik, is: 'denetle', sonuc: await D.denetle(g.makbuz), ms: simdi() - t0 };
      if (g.is === 'muhurle') return { kimlik, is: 'muhurle', sha256: await D.sha256(D.kanonik(g.govde)) };
      return { kimlik, is: g.is, hata: 'bilinmeyen istek' };
    } catch (e) {
      return { kimlik, is: g.is, hata: String((e && e.message) || e) };
    }
  }
  if (isciMi) self.onmessage = async (ev) => self.postMessage(await isle(ev.data || {}));
  else window.KararlilikIsci = { isle };
})();
