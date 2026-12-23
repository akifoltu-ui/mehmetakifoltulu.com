/* denetci_kok_v1.js — Kök Sertifikası makbuz denetçisi · Root-certificate receipt checker
 * Mehmet Akif Oltulu, 2026. Tüm hakları saklıdır.
 *
 * Motordan ayrı yazıldı; motorun hiçbir işlevini çağırmaz. Bir makbuzu (gövde + SHA-256) şu yollarla sınar:
 *   1) mühür:     kanonik gövdenin SHA-256'sı
 *   2) polinom:   katsayılar, sıfır kök sayısı, kullanılan ilkel tamsayı polinom ve açılım yönü
 *   3) momentler: 1/q(x) kuvvet serisi, sonra q'(x) ile çarpım (motor: Newton tipi doğrudan yineleme)
 *   4) sayım:     kendi Sturm zinciri (tamsayı sözde kalan) → negatif, pozitif ve farklı kök sayısı
 *   5) atalet:    Hermite teoremi gereği H ve H1 imzaları sayımla uyumlu mu
 *   6) hüküm:     sayımdan çıkan hüküm
 *   7) tanık:     wᵀMw kendi momentleriyle; değer birebir ve işareti negatif
 * Bütün aritmetik tamsayıdır (BigInt); yuvarlama yoktur.
 */
(function (kok) {
'use strict';
const SURUM = 'denetci_kok_v1.0';
const mutlak = (a) => (a < 0n ? -a : a);
function ebob(a, b) { a = mutlak(a); b = mutlak(b); while (b) { const t = a % b; a = b; b = t; } return a; }
const isaret = (a) => (a > 0n ? 1 : a < 0n ? -1 : 0);

// "a" ya da "a/b" (makbuzdaki kanonik kesirler) → [pay, payda], payda > 0
function kesir(s) {
  const m = String(s).match(/^(-?\d+)(?:\/(\d+))?$/);
  if (!m) throw new Error('kesir okunamadi: ' + String(s).slice(0, 40));
  const d = m[2] === undefined ? 1n : BigInt(m[2]);
  if (d === 0n) throw new Error('payda sifir');
  return [BigInt(m[1]), d];
}
function tam(s) { const m = String(s).match(/^-?\d+$/); if (!m) throw new Error('tamsayi okunamadi'); return BigInt(s); }

// kanonik JSON: anahtarlar sıralı, diziler sırasıyla
function kanonik(x) {
  if (Array.isArray(x)) return '[' + x.map(kanonik).join(',') + ']';
  if (x !== null && typeof x === 'object') return '{' + Object.keys(x).sort().map((k) => JSON.stringify(k) + ':' + kanonik(x[k])).join(',') + '}';
  return JSON.stringify(x);
}
async function sha256(metin) {
  const b = new TextEncoder().encode(metin);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', b));
    let s = ''; for (const x of h) s += x.toString(16).padStart(2, '0'); return s;
  }
  return require('crypto').createHash('sha256').update(Buffer.from(b)).digest('hex');
}

// ------------------------------------------------------------------ tamsayı polinom (artan kuvvet)
function kirpT(p) { let k = p.length; while (k > 0 && p[k - 1] === 0n) k--; return p.slice(0, k); }
function icerik(p) { let g = 0n; for (const c of p) g = ebob(g, c); return g; }
function ilkelT(p) { const g = icerik(p); return g <= 1n ? p.slice() : p.map((c) => c / g); }
function turevT(p) { const r = []; for (let i = 1; i < p.length; i++) r.push(BigInt(i) * p[i]); return kirpT(r); }
// sözde kalan: lc(b)^(da−db+1)·a = Q·b + R ; R döner
function sozdeKalan(a, b) {
  let r = a.slice(); const db = b.length - 1, lb = b[db];
  if (r.length - 1 < db) return r;
  let adim = r.length - 1 - db + 1;
  while (r.length - 1 >= db && r.length) {
    const k = r.length - 1 - db, c = r[r.length - 1];
    for (let i = 0; i < r.length; i++) r[i] *= lb;
    for (let i = 0; i <= db; i++) r[k + i] -= c * b[i];
    r = kirpT(r); adim--;
  }
  for (; adim > 0; adim--) r = r.map((x) => x * lb);
  return r;
}
// Sturm zinciri: p0 = q, p1 = q', p_{i+1} = −kalan(p_{i−1}, p_i) (pozitif katsayıyla ölçekli)
function sturmSay(q) {
  const z = [ilkelT(q), ilkelT(turevT(q))];
  while (z[z.length - 1].length > 1) {
    const a = z[z.length - 2], b = z[z.length - 1];
    let r = sozdeKalan(a, b);
    if (!r.length) break;
    const lb = b[b.length - 1], us = (a.length - 1) - (b.length - 1) + 1;
    if (lb < 0n && us % 2 === 1) r = r.map((x) => -x); // sözde kalanın işaretini gerçek kalana çevir
    r = ilkelT(r).map((x) => -x);
    z.push(r);
  }
  const degisim = (s) => { let v = 0, o = 0; for (const x of s) { if (!x) continue; if (o && x !== o) v++; o = x; } return v; };
  const ust = (p, arti) => { const d = p.length - 1, l = isaret(p[d]); return arti || d % 2 === 0 ? l : -l; };
  const Vm = degisim(z.map((p) => ust(p, false))), V0 = degisim(z.map((p) => isaret(p[0]))), Vp = degisim(z.map((p) => ust(p, true)));
  const e = q.length - 1, ebobDer = z[z.length - 1].length - 1;
  return { N: Vm - V0, P: V0 - Vp, farkli: e - ebobDer, zincir: z.length };
}

// ------------------------------------------------------------------ momentler: seri bölmesi
// 1/q(x) = Σ d_k x^k / q0^(k+1),  d_0 = 1,  d_k = −Σ_{j=1..k} q_j q0^(j−1) d_{k−j}
// S = q'/q = Σ s_k x^k,  s_k = T_k / q0^(k+1),  T_k = Σ_{i=0..k} (i+1) q_{i+1} q0^i d_{k−i};   m_k = (−1)^k s_k
function momentSeri(qi, adet) {
  const e = qi.length - 1, q0 = qi[0], us = [1n];
  for (let k = 1; k <= adet + 1; k++) us.push(us[k - 1] * q0);
  const d = [1n];
  for (let k = 1; k < adet; k++) { let v = 0n; for (let j = 1; j <= Math.min(k, e); j++) v -= qi[j] * us[j - 1] * d[k - j]; d.push(v); }
  const T = [];
  for (let k = 0; k < adet; k++) { let v = 0n; for (let i = 0; i <= Math.min(k, e - 1); i++) v += BigInt(i + 1) * qi[i + 1] * us[i] * d[k - i]; T.push(v); }
  return { T, q0, us }; // m_k = (−1)^k T_k / q0^(k+1)
}

// ------------------------------------------------------------------ ana denetim
async function denetle(makbuz) {
  const sonuc = [], ekle = (ad, ok, ayrinti) => { sonuc.push({ ad, ok: !!ok, ayrinti: ayrinti || {} }); return !!ok; };
  let g;
  try { g = makbuz.govde; if (!g || typeof g !== 'object') throw new Error('govde yok'); }
  catch (e) { ekle('bicim', false, { hata: String(e.message || e) }); return { surum: SURUM, ok: false, sonuc }; }
  // 1) mühür
  const ozet = await sha256(kanonik(g));
  ekle('muhur', ozet === makbuz.sha256, { hesap: ozet, makbuz: String(makbuz.sha256 || '') });
  try {
    if (g.tur !== 'kok_sertifikasi') throw new Error('tur');
    // 2) polinom
    const p = g.katsayi.map(kesir);
    if (!p.length || p[p.length - 1][0] === 0n) throw new Error('bas katsayi sifir');
    let z0 = 0; while (z0 < p.length && p[z0][0] === 0n) z0++;
    const q = p.slice(z0), e = q.length - 1;
    let L = 1n; for (const [, b] of q) L = L / ebob(L, b) * b;
    let qi = ilkelT(q.map(([a, b]) => a * (L / b)));
    const kural = mutlak(qi[e]) < mutlak(qi[0]) ? 'sonsuz' : 'sifir';
    if (g.yon === 'sonsuz') qi = qi.slice().reverse();
    if (qi[0] < 0n) qi = qi.map((c) => -c);
    const kulOk = Array.isArray(g.kullanilan) && g.kullanilan.length === qi.length && g.kullanilan.every((s, i) => tam(s) === qi[i]);
    ekle('polinom', z0 === g.sifirKok && (g.yon === 'sifir' || g.yon === 'sonsuz') && kulOk, { derece: p.length - 1, sifirKok: z0, e, yon: g.yon, kural });
    if (e === 0) {
      ekle('hukum', g.hukum === 'YALNIZ_SIFIR', { hukum: 'YALNIZ_SIFIR' });
      return { surum: SURUM, ok: sonuc.every((x) => x.ok), sonuc };
    }
    // 3) momentler
    const { T, q0, us } = momentSeri(qi, 2 * e);
    let mOk = Array.isArray(g.m) && g.m.length === 2 * e, ilkHata = -1;
    if (mOk) for (let k = 0; k < 2 * e; k++) {
      const [a, b] = kesir(g.m[k]);
      if (a * us[k + 1] !== (k % 2 ? -T[k] : T[k]) * b) { mOk = false; ilkHata = k; break; }
    }
    ekle('moment', mOk, { adet: 2 * e, ilkHata });
    // 4) sayım (kullanıcının polinomunda, yönden bağımsız)
    const st = sturmSay(q.map(([a, b]) => a * (L / b)));
    const C = (st.farkli - st.N - st.P) / 2;
    const s = g.sayim || {};
    ekle('sayim', s.N === st.N && s.P === st.P && s.C === C && s.farkli === st.farkli, { N: st.N, P: st.P, C, farkli: st.farkli });
    // 5) atalet (Hermite): imza(H) = (C+N, C+P, e−farkli), imza(H1) = (C+N+P, C, e−farkli)
    const at = g.atalet || {}, sif = e - st.farkli;
    const bekH = [C + st.N, C + st.P, sif], bekH1 = [C + st.N + st.P, C, sif];
    const esit = (x, y) => Array.isArray(x) && x.length === 3 && x.every((v, i) => v === y[i]);
    ekle('atalet', esit(at.H, bekH) && esit(at.H1, bekH1), { H: bekH, H1: bekH1 });
    // 6) hüküm
    const hukum = C > 0 ? 'EKSEN_DISI' : (st.P === 0 && z0 === 0 ? 'HEPSI_NEGATIF' : 'HEPSI_GERCEL');
    ekle('hukum', g.hukum === hukum, { hukum });
    // 7) tanık
    const gerekli = C > 0 ? 'H1' : (st.P > 0 ? 'H' : null);
    if (!gerekli) ekle('tanik', g.tanik === null || g.tanik === undefined, { gerekli: null });
    else {
      const tk = g.tanik;
      if (!tk || tk.matris !== gerekli) ekle('tanik', false, { gerekli, eksik: true });
      else {
        const kay = gerekli === 'H1' ? 1 : 0, w = tk.w.map(tam), n = w.length;
        if (n !== e) ekle('tanik', false, { gerekli, boy: n });
        else {
          const c = new Array(2 * n - 1).fill(0n);
          for (let i = 0; i < n; i++) { if (w[i] === 0n) continue; for (let j = 0; j < n; j++) if (w[j] !== 0n) c[i + j] += w[i] * w[j]; }
          const Ls = 2 * n - 1 + kay; let pay = 0n;
          for (let s2 = 0; s2 < c.length; s2++) { if (c[s2] === 0n) continue; const t = s2 + kay; pay += (t % 2 ? -T[t] : T[t]) * c[s2] * us[Ls - t - 1]; }
          const payda = us[Ls]; // değer = pay / q0^Ls
          const [a, b] = kesir(tk.deger);
          const esitDeger = pay * b === a * payda;
          ekle('tanik', esitDeger && pay < 0n, { gerekli, negatif: pay < 0n, esit: esitDeger, hane: mutlak(pay).toString().length });
        }
      }
    }
  } catch (err) {
    ekle('bicim', false, { hata: String(err.message || err) });
  }
  return { surum: SURUM, ok: sonuc.every((x) => x.ok), sonuc };
}

Object.assign(kok, { SURUM, denetle, kanonik, sha256, sturmSay, momentSeri, kesir });
})(typeof module !== 'undefined' && module.exports ? module.exports : (self.KokDenetci = self.KokDenetci || {}));
