/* motor_film_v1.js -- Dogrulanmis Film: denetci cekirdegi (tarayici, isci ve Node ayni dosyayi kullanir).
   (c) 2026 Mehmet Akif Oltulu. PolyForm Noncommercial 1.0.0.
   1 akis ozeti   : MP4'un kabina bakmadan goruntu ve ses paketlerinin SHA-256 agaci (kap degisse de film aynidir)
   2 yazi kiyasi  : yeniden sikistirilmis bir kopyada, makbuzdaki yazi kesitiyle ayni yeri karsilastirir
   3 rakam okuma  : her hane icin 0-9 kaliplarindan en iyi uyani secer
   4 kare kiyasi  : kucuk karelerde bolge bolge fark
   5 yeniden hesap: asallardan r(L), zeta sifirlari, sifir sayisi */
(function (kok, yap) { const M = yap(); if (typeof module !== 'undefined' && module.exports) module.exports = M; else kok.FILM = M; })(typeof self !== 'undefined' ? self : this, function () {
'use strict';
const M = { surum: 'motor_film_v1' };
const onalti = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
const sha = async b => new Uint8Array(await crypto.subtle.digest('SHA-256', b));
M.sha256 = async b => onalti(await sha(typeof b === 'string' ? new TextEncoder().encode(b) : b));

/* ---------- 1. MP4: kutular, paket tablosu, akis ozeti ---------- */
const dv = async (blob, o, n) => new DataView(await blob.slice(o, o + n).arrayBuffer());
const ad4 = (d, o) => String.fromCharCode(d.getUint8(o), d.getUint8(o + 1), d.getUint8(o + 2), d.getUint8(o + 3));
const u64 = (d, o) => d.getUint32(o) * 4294967296 + d.getUint32(o + 4);
M.ustKutular = async blob => {
  const K = []; let o = 0;
  while (o + 8 <= blob.size) {
    const d = await dv(blob, o, 16); if (d.byteLength < 8) break;
    let n = d.getUint32(0), b = 8; const ad = ad4(d, 4);
    if (!/^[ -~\u00a9]{4}$/.test(ad)) { if (!K.length) throw 'MP4DEGIL'; break; }
    if (n === 1) { n = u64(d, 8); b = 16; } else if (n === 0) n = blob.size - o;
    if (n < b) break;
    K.push({ ad, o, n, b }); o += n;
  }
  if (!K.some(k => k.ad === 'moov')) throw 'MP4DEGIL';
  return K;
};
const altlar = (d, a, z) => { const K = {}; while (a + 8 <= z) { let n = d.getUint32(a), b = 8; const ad = ad4(d, a + 4); if (n === 1) { n = u64(d, a + 8); b = 16; } else if (n === 0) n = z - a; if (n < b || a + n > z) break; (K[ad] = K[ad] || []).push([a + b, a + n]); a += n; } return K; };
M.paketler = async blob => {
  const U = await M.ustKutular(blob), mv = U.find(k => k.ad === 'moov'), d = await dv(blob, mv.o, mv.n), kok = altlar(d, mv.b, mv.n);
  if (kok.mvex) throw 'PARCALI';
  const izler = [];
  for (const [a, z] of kok.trak || []) {
    const T = altlar(d, a, z), md = altlar(d, ...T.mdia[0]), tur = ad4(d, md.hdlr[0][0] + 8); if (tur !== 'vide' && tur !== 'soun') continue;
    const st = altlar(d, ...altlar(d, ...md.minf[0]).stbl[0]), p = k => st[k] && st[k][0][0];
    const kod = ad4(d, p('stsd') + 12), z0 = p('stsz'), tek = d.getUint32(z0 + 4), N = d.getUint32(z0 + 8);
    const c = st.co64 ? p('co64') : p('stco'), nc = d.getUint32(c + 4), co = i => st.co64 ? u64(d, c + 8 + 8 * i) : d.getUint32(c + 8 + 4 * i);
    const s = p('stsc'), ns = d.getUint32(s + 4), P = []; let i = 0;
    for (let q = 0; q < ns; q++) {
      const ilk = d.getUint32(s + 8 + 12 * q), say = d.getUint32(s + 12 + 12 * q), son = q + 1 < ns ? d.getUint32(s + 8 + 12 * (q + 1)) : nc + 1;
      for (let k = ilk; k < son; k++) { let o = co(k - 1); for (let j = 0; j < say && i < N; j++, i++) { const n = tek || d.getUint32(z0 + 12 + 4 * i); P.push([o, n]); o += n; } }
    }
    const mh = md.mdhd[0][0], v1 = d.getUint8(mh) === 1, olcek = d.getUint32(mh + (v1 ? 20 : 12)), sure = (v1 ? u64(d, mh + 24) : d.getUint32(mh + 16)) / olcek;
    izler.push({ tur: tur === 'vide' ? 'v' : 'a', kod, P, sure });
  }
  return { ust: U.map(k => [k.ad, k.n]), izler };
};
M.akisOzeti = async (blob, iz, ilerle) => {
  const N = iz.P.length, D = new Uint8Array(32 * N), PEN = 1 << 24; let w0 = 0, w1 = 0, W = null, bayt = 0;
  for (let i = 0; i < N; i += 64) {
    const is = [];
    for (let j = i; j < Math.min(N, i + 64); j++) {
      const [o, n] = iz.P[j]; if (o + n > blob.size) throw 'EKSIK';
      if (!W || o < w0 || o + n > w1) { w0 = o; w1 = Math.min(blob.size, o + Math.max(n, PEN)); W = new Uint8Array(await blob.slice(w0, w1).arrayBuffer()); }
      is.push(sha(W.slice(o - w0, o - w0 + n)).then(h => D.set(h, 32 * j))); bayt += n;
    }
    await Promise.all(is); if (ilerle) ilerle(Math.min(N, i + 64) / N);
  }
  return { n: N, bayt, kok: onalti(await sha(D)) };
};
M.filmOzeti = async (blob, ilerle) => {
  const p = await M.paketler(blob), v = p.izler.find(z => z.tur === 'v'), a = p.izler.find(z => z.tur === 'a'); if (!v) throw 'GORUNTUYOK';
  const top = v.P.length + (a ? a.P.length : 0), pv = v.P.length / top;
  const o = { bayt: blob.size, ust: p.ust, sure: v.sure, kod: v.kod, v: await M.akisOzeti(blob, v, x => ilerle && ilerle(x * pv)) };
  if (a) o.a = await M.akisOzeti(blob, a, x => ilerle && ilerle(pv + x * (1 - pv))); return o;
};

/* ---------- 2. yazi kiyasi ---------- */
const bulanik = (g, w, h, s) => {                                    // ayrilabilir Gauss, kenar tekrarli
  if (s < 0.05) return Float32Array.from(g);
  const r = Math.max(1, Math.ceil(3 * s)), k = []; let t = 0; for (let i = -r; i <= r; i++) { const v = Math.exp(-i * i / (2 * s * s)); k.push(v); t += v; }
  const a = new Float32Array(w * h), b = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let q = 0; for (let i = -r; i <= r; i++) q += k[i + r] * g[y * w + Math.min(w - 1, Math.max(0, x + i))]; a[y * w + x] = q / t; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let q = 0; for (let i = -r; i <= r; i++) q += k[i + r] * a[Math.min(h - 1, Math.max(0, y + i)) * w + x]; b[y * w + x] = q / t; }
  return b;
};
M.bulanik = bulanik;
const coz = (A, b, n) => {                                           // kucuk simetrik sistem: secmeli Gauss
  const S = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < n; i++) { let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(S[j][i]) > Math.abs(S[p][i])) p = j; [S[i], S[p]] = [S[p], S[i]]; const q = S[i][i] || 1e-12; for (let j = 0; j < n; j++) if (j !== i) { const f = S[j][i] / q; if (f) for (let k = i; k <= n; k++) S[j][k] -= f * S[i][k]; } }
  return S.map((r, i) => r[n] / (r[i] || 1e-12));
};
const SIG = [0, 0.6, 0.9, 1.3, 1.8, 2.4, 3.1, 4.0];
/* r: makbuz kesiti (w x h). k: kopyadan ayni yer, her yandan p piksel genis ((w+2p) x (h+2p)).
   Kopya = a * bulanik(r) + b + (yarim piksel kayma, minik olcek, ince bulaniklik) + artik. Artik, sutun sutun olculur. */
M.oturt = (r, k, w, h, p) => {
  const W = w + 2 * p, n = w * h; let en = null; const B = SIG.map(s => bulanik(r, w, h, s));
  const dene = (si, dx, dy) => {
    const g = B[si]; let sg = 0, sk = 0, gg = 0, kk = 0, gk = 0;
    for (let y = 0; y < h; y++) { let a = y * w, c = (y + p + dy) * W + p + dx; for (let x = 0; x < w; x++, a++, c++) { const u = g[a], v = k[c]; sg += u; sk += v; gg += u * u; kk += v * v; gk += u * v; } }
    const vg = gg - sg * sg / n, vk = kk - sk * sk / n, c = gk - sg * sk / n, e = vk - (vg > 1e-6 ? c * c / vg : 0); if (!en || e < en.e) en = { e, si, dx, dy, vk, isaret: c };
  };
  for (const si of [2, 5]) for (let dy = -p; dy <= p; dy++) for (let dx = -p; dx <= p; dx++) dene(si, dx, dy);
  const { dx: X, dy: Y } = en; for (let si = 0; si < SIG.length; si++) for (let dy = Math.max(-p, Y - 1); dy <= Math.min(p, Y + 1); dy++) for (let dx = Math.max(-p, X - 1); dx <= Math.min(p, X + 1); dx++) dene(si, dx, dy);
  const g = B[en.si], T = new Float32Array(n); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) T[y * w + x] = k[(y + p + en.dy) * W + p + en.dx + x];
  const G = i => { const y = i / w | 0, x = i - y * w, l = x ? i - 1 : i, s = x < w - 1 ? i + 1 : i, u = y ? i - w : i, a = y < h - 1 ? i + w : i, gx = (g[s] - g[l]) / 2, gy = (g[a] - g[u]) / 2; return [g[i], 1, gx, gy, gx * (x - w / 2) / w * 2, g[s] + g[l] + g[u] + g[a] - 4 * g[i]]; };
  const F = []; for (let i = 0; i < n; i++) F.push(G(i));
  let ag = new Float32Array(w).fill(1), bt, E = new Float32Array(n), sut = new Float32Array(w);
  const zg0 = Float32Array.from(g).sort()[n * 0.3 | 0], mk = new Float32Array(w); for (let i = 0; i < n; i++) mk[i % w] += (g[i] - zg0) ** 2; const enb = Math.max(...mk), dolu = mk.map(v => v > 0.02 * enb ? 1 : 0);   // murekkepli sutunlar: aykiri sutun olcusu yalniz bunlardan alinir, bos kenarlar ortancayi asagi cekmesin
  for (let tur = 0; tur < 3; tur++) {
    const A = Array.from({ length: 6 }, () => new Float64Array(6)), c = new Float64Array(6);
    for (let i = 0; i < n; i++) { const q = ag[i % w]; if (!q) continue; const f = F[i], v = T[i]; for (let a = 0; a < 6; a++) { c[a] += q * f[a] * v; for (let b = a; b < 6; b++) A[a][b] += q * f[a] * f[b]; } }
    for (let a = 0; a < 6; a++) { for (let b = 0; b < a; b++) A[a][b] = A[b][a]; A[a][a] *= 1 + 1e-6; }
    bt = coz(A.map(x => Array.from(x)), Array.from(c), 6);
    sut.fill(0); for (let i = 0; i < n; i++) { const f = F[i]; let m = 0; for (let a = 0; a < 6; a++) m += bt[a] * f[a]; E[i] = T[i] - m; sut[i % w] += E[i] * E[i]; }
    const sir = sut.filter((_, x) => dolu[x]).sort(), or = sir[sir.length >> 1]; ag = sut.map(v => v > 9 * or + 1e-9 ? 0 : 1); if (ag.reduce((a, b) => a + b, 0) < w * 0.4) ag.fill(1);
  }
  let zg = Infinity; { const s = Float32Array.from(g).sort(); zg = s[s.length * 0.3 | 0]; }
  const mur = new Float32Array(w); for (let i = 0; i < n; i++) { const q = bt[0] * (g[i] - zg); mur[i % w] += q * q; }
  return { a: bt[0], b: bt[1], bt, sig: SIG[en.si], si: en.si, dx: en.dx, dy: en.dy, E, T, g, sut, mur, zg, r2: 1 - en.e / Math.max(en.vk, 1e-9) };
};
/* pencere: bir hane genisligi. deger = pencere artigi / ortalama hane murekkebi */
M.pencereArtigi = (o, w, gen) => {
  const N = w - gen + 1, dol = Array.from(o.mur).filter(v => v > 0.02 * Math.max(...o.mur)); const S = dol.reduce((a, b) => a + b, 0) / Math.max(1, dol.length) * gen; let e = 0, en = -1, yer = 0; const L = [];
  for (let x = 0; x < w; x++) { e += o.sut[x]; if (x >= gen) e -= o.sut[x - gen]; if (x >= gen - 1) { const v = e / S; L.push(v); if (v > en) { en = v; yer = x - gen + 1; } } }
  const s = Float32Array.from(L).sort(); return { en, yer, orta: s[s.length >> 1], N };
};

/* leke: ince isaretler (eksi, nokta) az murekkep tasir, 13 piksellik pencerede kaybolur. Artik, eksi (9x3) ve nokta (4x4) boyunda kutularda ortalanir;
   deger = en buyuk |ortalama artik| / yazinin kendi cizgilerinin ayni kutudaki parlakligi. Silinen ya da eklenen bir isaret burada tek basina gorunur. */
M.leke = (o, w, h) => {
  const topla = f => { const I = new Float64Array((w + 1) * (h + 1)); for (let y = 0; y < h; y++) { let s = 0; for (let x = 0; x < w; x++) { s += f(y * w + x); I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + s; } } return I; };
  const IE = topla(i => o.E[i]), z = o.a * o.zg, IM = topla(i => Math.max(0, o.a * o.g[i] - z)), al = (I, x, y, a, b) => I[(y + b) * (w + 1) + x + a] - I[y * (w + 1) + x + a] - I[(y + b) * (w + 1) + x] + I[y * (w + 1) + x]; let en = { d: 0, ham: 0 };
  for (const [a, b] of [[9, 3], [4, 4]]) { const L = []; let m = 0, yer = null; for (let y = 0; y + b <= h; y++) for (let x = 0; x + a <= w; x++) { L.push(al(IM, x, y, a, b)); const e = Math.abs(al(IE, x, y, a, b)); if (e > m) { m = e; yer = [x, y, a, b, al(IE, x, y, a, b) > 0 ? 1 : -1]; } } L.sort((p, q) => q - p); const g = L[Math.floor(L.length * 0.03)] || 1e-9; if (m / g > en.d) en = { d: m / g, ham: m, yer }; }
  return en;
};

/* ---------- 3. rakam okuma ---------- */
/* hucre: [x0, x1, beklenen]. kalip: {en, boy, taban, sol, im: Float32Array(10*en*boy)} ayni olcekte; taban: kesitte taban cizgisinin y'si.
   Kesit, beklenen haneyi zaten tasir: "d yazilsaydi artik ne olurdu" sorusu E - alfa (K_d - K_beklenen) ile cevaplanir. En kucuk artik okunan hanedir. */
M.rakamlar = (o, w, h, hucre, kalip, taban) => {
  const KB = kalip.onbellek || (kalip.onbellek = {}), kw = kalip.en, kh = kalip.boy, y0 = Math.round(taban - kalip.taban);
  if (!KB[o.si]) KB[o.si] = Array.from({ length: 10 }, (_, d) => bulanik(kalip.im.subarray(d * kw * kh, (d + 1) * kw * kh), kw, kh, o.sig));
  const Kd = KB[o.si], al = (d, x, y) => { const X = Math.floor(x), t = x - X; if (y < 0 || y >= kh) return 0; const g = Kd[d], a = X >= 0 && X < kw ? g[y * kw + X] : 0, b = X + 1 >= 0 && X + 1 < kw ? g[y * kw + X + 1] : 0; return a * (1 - t) + b * t; };
  let uu = 0, uv = 0, su = 0, sv = 0, m = 0; const ya = Math.max(0, y0), yb = Math.min(h, y0 + kh);
  for (const [x0, x1, c] of hucre) for (let y = ya; y < yb; y++) for (let x = Math.ceil(x0); x < x1; x++) { const u = al(+c, x - x0 + kalip.sol, y - y0), v = o.g[y * w + x]; uu += u * u; uv += u * v; su += u; sv += v; m++; }
  const alfa = (uv - su * sv / m) / Math.max(1e-9, uu - su * su / m) * o.a;
  return hucre.map(([x0, x1, c]) => {
    const S = [], X0 = Math.ceil(x0), n = (yb - ya) * Math.max(1, Math.ceil(x1) - X0); let mur = 1e-9;
    { let q = 0, r = 0; for (let y = ya; y < yb; y++) for (let x = X0; x < x1; x++) { const u = al(+c, x - x0 + kalip.sol, y - y0); q += u; r += u * u; } mur += alfa * alfa * (r - q * q / n); }
    for (let d = 0; d < 10; d++) {
      let en = Infinity;
      for (const kx of d === +c ? [0] : [-0.5, 0, 0.5]) {
        let e = 0, ee = 0; for (let y = ya; y < yb; y++) for (let x = X0; x < x1; x++) { const f = o.E[y * w + x] - alfa * (al(d, x - x0 + kalip.sol + kx, y - y0) - al(+c, x - x0 + kalip.sol, y - y0)); e += f; ee += f * f; }
        en = Math.min(en, ee - e * e / n);
      }
      S.push(en);
    }
    let en = 0; for (let d = 1; d < 10; d++) if (S[d] < S[en]) en = d; let iki = Infinity; for (let d = 0; d < 10; d++) if (d !== en) iki = Math.min(iki, S[d]);
    return { beklenen: c, okunan: String(en), pay: (iki - S[en]) / mur, fark: (S[+c] - S[en]) / mur, artik: S[en] / mur };
  });
};

/* Dogrudan okuma: hucre, beklenen haneye hic bakilmadan on kalipla karsilastirilir. Tek haneli kisa yazilarda (eksen isareti) ve akan sayacta kullanilir;
   orada kazanci sabitleyecek baska harf yoktur, ustteki yol yanlis haneyi dogru sanabilir. Puan: kalibin acikladigi degisim orani (0..1); bulaniklik ve en cok 1.5 piksel kayma serbest. */
const SIGO = [0, 0.6, 0.9, 1.3, 1.8, 2.4, 3.1];
M.oku = (k, W, H, p, hucre, kalip, taban) => {
  const kw = kalip.en, kh = kalip.boy, KB = kalip.taze || (kalip.taze = SIGO.map(s => Array.from({ length: 10 }, (_, d) => bulanik(kalip.im.subarray(d * kw * kh, (d + 1) * kw * kh), kw, kh, s))));
  return hucre.map(([x0, x1, c]) => {
    const X0 = Math.ceil(x0 + p), X1 = Math.floor(x1 + p), Y0 = Math.max(0, Math.round(taban - kalip.taban) + p), Y1 = Math.min(H, Y0 + kh), n = (X1 - X0) * (Y1 - Y0), T = new Float64Array(n); let i = 0, st = 0, tt = 0;
    for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) { const v = k[y * W + x]; T[i++] = v; st += v; tt += v * v; } const vt = tt - st * st / n, S = new Array(10).fill(0);
    if (vt > 1e-6) for (let si = 0; si < SIGO.length; si++) for (let d = 0; d < 10; d++) { const g = KB[si][d];
      for (let sx = -1.5; sx <= 1.5; sx += 0.5) for (let sy = -1; sy <= 1; sy += 0.5) {
        let sg = 0, gg = 0, gt = 0; i = 0; const ox = kalip.sol - (x0 + p) + sx, oy = kalip.taban - (taban + p) + sy;
        for (let y = Y0; y < Y1; y++) { const v = y + oy, b = Math.floor(v), r = v - b; for (let x = X0; x < X1; x++) { const u = x + ox, a = Math.floor(u), q = u - a, al = (xx, yy) => xx < 0 || yy < 0 || xx >= kw || yy >= kh ? 0 : g[yy * kw + xx]; const z = (al(a, b) * (1 - q) + al(a + 1, b) * q) * (1 - r) + (al(a, b + 1) * (1 - q) + al(a + 1, b + 1) * q) * r; sg += z; gg += z * z; gt += z * T[i++]; } }
        const vg = gg - sg * sg / n, cv = gt - sg * st / n; if (vg > 1e-6 && cv > 0) { const o = cv * cv / (vg * vt); if (o > S[d]) S[d] = o; }
      } }
    let en = 0; for (let d = 1; d < 10; d++) if (S[d] > S[en]) en = d; let iki = 0; for (let d = 0; d < 10; d++) if (d !== en) iki = Math.max(iki, S[d]);
    return { beklenen: c, okunan: String(en), puan: S[en], pay: S[en] - iki, fark: S[en] - S[+c] };
  });
};

/* ---------- 4. kare kiyasi (kucuk kareler) ---------- */
M.kareFarki = (r, k, w, h, d, hazir, mas) => {                                   // d: bolge kenari
  let n = 0, sr = 0, sk = 0, rr = 0, kk = 0, rk = 0; const N = w * h; const R = hazir ? r : bulanik(r, w, h, 0.8), K = hazir ? k : bulanik(k, w, h, 0.8);      /* hazir: ikisi de onceden bulaniklastirildi */
  for (let i = 0; i < N; i++) { if (mas && mas[i]) continue; n++; sr += R[i]; sk += K[i]; rr += R[i] * R[i]; kk += K[i] * K[i]; rk += R[i] * K[i]; }
  const vr = rr - sr * sr / n, a = vr > 1e-6 ? (rk - sr * sk / n) / vr : 0, b = (sk - a * sr) / n; let en = 0, yer = [0, 0], top = 0;
  for (let y = 0; y + d <= h; y += d / 2) for (let x = 0; x + d <= w; x += d / 2) { if (mas && (mas[y * w + x] || mas[y * w + x + d - 1] || mas[(y + d - 1) * w + x] || mas[(y + d - 1) * w + x + d - 1])) continue; let e = 0; for (let j = 0; j < d; j++) for (let i = 0; i < d; i++) { const q = (y + j) * w + x + i, f = K[q] - a * R[q] - b; e += f * f; } e = Math.sqrt(e / (d * d)); if (e > en) { en = e; yer = [x, y]; } }
  for (let i = 0; i < N; i++) { if (mas && mas[i]) continue; const f = K[i] - a * R[i] - b; top += f * f; }
  return { en, yer, kok: Math.sqrt(top / n), a, b, zit: Math.sqrt(vr / n), vk: kk / n - (sk / n) * (sk / n) };
};

/* ayni kare mi. b: asil karedeki desenin ne kadari kopyada aciklaniyor (0..1); desen tasimayan bolgeler sayilmaz. u: en iyi bolgelerdeki uyum (kare kare hizalama icin).
   Ustune basilmis bir logo dogrusal uyumu bozmasin diye en kotu bolgeler uyumdan cikarilir. Bos (duz) karede ikisi de 0. */
M.kareHaz = (g, w, h, d) => {
  const B = bulanik(g, w, h, 0.8), nx = Math.floor(w / d), ny = Math.floor(h / d), T = []; let m = 0, top = 0; for (let i = 0; i < w * h; i++) m += B[i]; m /= w * h;
  for (let j = 0; j < nx * ny; j++) { const x0 = (j % nx) * d, y0 = Math.floor(j / nx) * d; let s = 0, q = 0, c = 0; for (let y = y0; y < y0 + d; y++) for (let x = x0; x < x0 + d; x++) { const a = B[y * w + x]; s += a; q += a * a; c += (a - m) * (a - m); } top += c; T.push([x0, y0, s, q, c]); }
  return { B, T, w, h, d, top, bos: top / (w * h) < 6.25 };
};
M.kareBenzer = (R, K, bol) => {                                      // bol: istenirse her bolgenin hatasi da dondurulur
  if (R.bos) return { b: 0, u: 0 }; const { T, w, d } = R, N = T.length, n = d * d, X = new Float64Array(N);
  for (let j = 0; j < N; j++) { const [x0, y0] = T[j]; let q = 0; for (let y = y0; y < y0 + d; y++) for (let i = y * w + x0, z = i + d; i < z; i++) q += R.B[i] * K.B[i]; X[j] = q; }
  let sec = T.map((_, j) => j), a = 0, b = 0; const art = j => K.T[j][3] - 2 * a * X[j] - 2 * b * K.T[j][2] + a * a * T[j][3] + 2 * a * b * T[j][2] + n * b * b;
  for (let tur = 0; tur < 4; tur++) { let qn = 0, sr = 0, sk = 0, rr = 0, rk = 0; for (const j of sec) { qn += n; sr += T[j][2]; sk += K.T[j][2]; rr += T[j][3]; rk += X[j]; } const v = rr - sr * sr / qn; a = v > 1e-6 ? (rk - sr * sk / qn) / v : 0; b = (sk - a * sr) / qn; const E = Float64Array.from(T, (_, j) => art(j)), z = E.slice().sort(), e = Math.max(z[Math.floor(N * 0.8)], n * 4); sec = sec.length ? T.map((_, j) => j).filter(j => E[j] <= e * 2.5) : sec; }
  if (a < 0.2) return { b: 0, u: 0 }; let iyi = 0; for (let j = 0; j < N; j++) if (art(j) <= 0.35 * a * a * T[j][4] + n * 9) iyi += T[j][4];
  const S = T.map((t, j) => [t[4], Math.max(0, art(j)) / (a * a)]).sort((p, q) => q[0] - p[0]).slice(0, Math.ceil(N * 0.35)).sort((p, q) => p[1] - q[1]).slice(0, Math.ceil(N * 0.28)); let c = 1e-9, e = 0; for (const [x, y] of S) { c += x; e += y; } return { b: iyi / R.top, u: 1 - e / c, hata: bol ? T.map((_, j) => Math.sqrt(Math.max(0, art(j)) / n)) : null };
};

/* ---------- 5. yeniden hesap ---------- */
const EG = 0.57721566490153286061, CM = 2 - EG - Math.log(4 * Math.PI);
M.asalElek = N => { const s = new Uint8Array(N + 1); for (let i = 2; i * i <= N; i++) if (!s[i]) for (let j = i * i; j <= N; j += i) s[j] = 1; return s; };
/* c(L): notun Teorem 1'indeki tam sabit (denklem cL), integralleri kapali bicimde */
M.cTam = L => {
  const h = L / 2, n2 = Math.sinh(h) + h, eh = Math.exp(-h); let D = Math.PI * Math.PI / 6;           // D = int_0^L t/(e^t - 1) dt
  for (let k = 1; k < 4000; k++) { const e = Math.exp(-k * L); D -= e * (L / k + 1 / (k * k)); if (e < 1e-18) break; }
  const J = (eh - h) / 2 * (L - Math.LN2 + Math.log1p(Math.exp(-L))) + (L * L / 2 + D) / 4;
  return CM + (h * h - h - 0.5 - 2 * h * eh + 0.5 * eh * eh) / n2 + 2 * J / n2 - Math.log(Math.tanh(L / 2));
};
/* r(L) = c(L) - (Sum Lambda(n) w_L(log n) - int_0^L e^x w_L(x) dx) / n2(L); w_L acilinca dort birikimli toplam yeter */
M.rEgrisi = (Ls, ilerle) => {
  const LM = Math.max(...Ls), N = Math.floor(Math.exp(LM) + 1e-6), s = M.asalElek(N), us = [];
  for (let p = 2; p * p <= N; p++) if (!s[p]) { let q = p * p; while (q <= N) { us.push([q, p]); q *= p; } }
  us.sort((a, b) => a[0] - b[0]);
  const T = [0, 0, 0, 0], C = [0, 0, 0, 0], ekle = (i, v) => { const y = v - C[i], t = T[i] + y; C[i] = (t - T[i]) - y; T[i] = t; };   // Kahan
  const sir = Ls.map((L, i) => [L, i]).sort((a, b) => a[0] - b[0]), r = new Float64Array(Ls.length); let n = 2, u = 0, say = 0, asal = 0;
  const al = (m, lam) => { const x = Math.log(m); ekle(0, lam); ekle(1, lam / m); ekle(2, lam * x); ekle(3, lam * x / m); say++; };
  for (const [L, i] of sir) {
    while (n <= N && Math.log(n) <= L + 1e-15) { if (!s[n]) { al(n, Math.log(n)); asal++; } else if (u < us.length && us[u][0] === n) { al(n, Math.log(us[u][1])); u++; } n++; }
    const h = L / 2, e = Math.exp(h), S = T[0] * (h - 1 / e) + T[1] * (e + h) - (T[2] + T[3]) / 2, I = L * e - e + 1 / e + 0.5 * Math.exp(L) - h - 0.5 + L * L / 4;
    r[i] = M.cTam(L) - (S - I) / (Math.sinh(h) + h); if (ilerle) ilerle(n / N);
  }
  return { r, say, asal, N };
};
/* Hardy Z(t): Euler-Maclaurin ile zeta(1/2+it), Stirling ile theta(t) */
const BER = [1 / 12, -1 / 720, 1 / 30240, -1 / 1209600, 1 / 47900160, -691 / 1307674368000, 1 / 74724249600, -3617 / 10670622842880000];
M.zeta = t => {
  const N = Math.max(12, Math.ceil(0.55 * Math.abs(t)) + 8); let a = 0, b = 0;
  for (let n = 1; n < N; n++) { const m = 1 / Math.sqrt(n), f = t * Math.log(n); a += m * Math.cos(f); b -= m * Math.sin(f); }
  const l = Math.log(N), m = 1 / Math.sqrt(N), c = Math.cos(t * l), s = -Math.sin(t * l);           // N^{-s} = m (c + i s)
  const pc = (x, y, u, v) => [x * u - y * v, x * v + y * u];
  const d = 0.25 + t * t, q = pc(m * N * c, m * N * s, -0.5 / d, -t / d); a += q[0] + 0.5 * m * c; b += q[1] + 0.5 * m * s;   // N^{1-s}/(s-1) + N^{-s}/2
  let P = [m * c / N, m * s / N], F = pc(P[0], P[1], 0.5, t);                                       // s N^{-s-1}
  for (let k = 0; k < BER.length; k++) { a += BER[k] * F[0]; b += BER[k] * F[1]; F = pc(F[0], F[1], 0.5 + 2 * k + 1, t); F = pc(F[0], F[1], 0.5 + 2 * k + 2, t); F = [F[0] / (N * N), F[1] / (N * N)]; }
  return [a, b];
};
M.theta = t => t / 2 * Math.log(t / (2 * Math.PI)) - t / 2 - Math.PI / 8 + 1 / (48 * t) + 7 / (5760 * t ** 3) + 31 / (80640 * t ** 5);
M.Z = t => { const [a, b] = M.zeta(t), h = M.theta(t); return a * Math.cos(h) - b * Math.sin(h); };
M.sifirlar = (T, adim = 0.05) => {
  const S = []; let a = 6, fa = M.Z(a); while (a < T) { const b = Math.min(T, a + adim), fb = M.Z(b); if (fa * fb < 0) { let x = a, y = b, fx = fa; for (let i = 0; i < 60; i++) { const c = (x + y) / 2, f = M.Z(c); if (f === 0) { x = y = c; break; } if (fx * f < 0) y = c; else { x = c; fx = f; } } S.push((x + y) / 2); } a = b; fa = fb; }
  return S;
};
M.sifirSayisi = T => M.theta(T) / Math.PI + 1;                        // Riemann-von Mangoldt'un duzgun parcasi
return M;
});
