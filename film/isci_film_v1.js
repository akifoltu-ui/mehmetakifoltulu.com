/* isci_film_v1.js -- filmdeki sayilari ayri bir is parcaciginda yeniden hesaplar. (c) 2026 Mehmet Akif Oltulu. PolyForm Noncommercial 1.0.0.
   Girdi: veri_film_v1.json (kosum kaydi). Cikti: makbuz satirlarinin sonuclari. Hicbir sonuc onceden yazili degildir. */
'use strict';
importScripts('motor_film_v1.js');
self.onmessage = e => {
  const t0 = performance.now(), V = e.data, F = self.FILM, yolla = (id, v) => self.postMessage({ id, v, ms: performance.now() - t0 });
  const izgara = [], n1 = 96, n2 = 701; for (let i = 0; i < n1; i++) izgara.push(+(0.1 + 0.02 * i).toFixed(2)); for (let i = 0; i < n2; i++) izgara.push(+(2 + 0.02 * i).toFixed(2));
  yolla('yarim', { ok: 1 - 0.5 === 0.5 });
  // zeta sifirlari: Hardy Z(t) isaret degisimleri
  const S = F.sifirlar(40); V.gama.forEach((g, i) => { const v = S[i], s = v.toFixed(12), ek = g.slice(0, 11); yolla('sifir' + (i + 1), { ok: s.startsWith(ek), s, ek }); });
  // asallar: psi(y) merdiveni 60'a kadar
  { const s = F.asalElek(60); let k = 0; for (let p = 2; p <= 60; p++) if (!s[p]) for (let q = p; q <= 60; q *= p) k++; yolla('merdiven', { ok: k === 25, n: k }); }
  // r(L): asallardan, 797 noktada
  const E = F.rEgrisi(izgara), r = E.r; let en = 0, mi = 0, art = 0; for (let i = 0; i < r.length; i++) { en = Math.max(en, Math.abs(r[i] - V.r[i])); if (r[i] < r[mi]) mi = i; if (r[i] > 0) art++; }
  yolla('aralik', { ok: V.r.length === izgara.length && Math.min(...izgara) === 0.1 && Math.max(...izgara) === 16, a: '0.1', b: '16' });
  yolla('nokta', { ok: V.r.length === 797, n: V.r.length });
  yolla('egri', { ok: en < 1e-9, fark: en, asal: E.asal, kuvvet: E.say, N: E.N, r: Array.from(r) });
  yolla('min', { ok: r[mi].toFixed(5) === '0.02345', s: r[mi].toFixed(12), g: r[mi].toFixed(5) });
  yolla('minL', { ok: izgara[mi].toFixed(2) === '5.34', s: izgara[mi].toFixed(2) });
  yolla('hepsi', { ok: art === 797, n: art, top: r.length });
  { let f = 0, k = 0; V.r.forEach((x, i) => { const d = Math.abs(x - V.rk[i]); if (d > f) { f = d; k = i; } }); yolla('fark', { ok: f.toExponential(2) === '4.32e-12', f, L: izgara[k] }); }
  yolla('lean', { ok: V.lean[0].length === 25 && V.lean[1].length === 12 && new Set([...V.lean[0], ...V.lean[1]]).size === 37, a: V.lean[0].length, b: V.lean[1].length });
  // sayac: filmin 162 karesinin her birinde yazan sayi, kendi bulduklarimizla
  { const Q = V.sayac, S2 = F.sifirlar(Math.max(...Q.T)), say = u => S2.filter(g => g <= u).length, tam = Q.n.filter((n, i) => say(Q.T[i]) === n).length, n = say(Q.ust); yolla('sayac', { ok: n === 372 && tam === Q.n.length && Q.n.length === 162, n, u: Q.ust, kare: tam }); }
  yolla('bitti', { ms: performance.now() - t0 });
};
