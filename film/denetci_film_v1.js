/* denetci_film_v1.js -- Dogrulanmis Film: tarayicida kopya denetimi (motor_film_v1.js uzerine).
   (c) 2026 Mehmet Akif Oltulu. PolyForm Noncommercial 1.0.0.
   Dosya bu sayfadan cikmaz: video, tarayicinin kendi cozucusuyle okunur; kareler tuvalde olculur. */
(function (kok) { 'use strict';
const F = kok.FILM, D = { surum: 'denetci_film_v1' }, PAD = 3;
const cozB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const resim = b => createImageBitmap(new Blob([b]));
const griAl = (c, w, h) => { const p = c.getImageData(0, 0, w, h).data, g = new Float32Array(w * h); for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = 0.299 * p[j] + 0.587 * p[j + 1] + 0.114 * p[j + 2]; return g; };
const tuval = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
D.tuval = tuval; D.griAl = griAl;

/* makbuzu hazirla: kesitler ve kaliplar bir kez cozulur */
D.hazirla = async (MB, sr) => {
  const S = MB.surum[sr]; if (S.hazir) return S;
  for (const y of S.yazi) { const b = await resim(cozB64(y.im)), [, c] = tuval(y.en, y.boy); c.drawImage(b, 0, 0); y.gri = griAl(c, y.en, y.boy); }
  if (!MB.kalipHazir) { MB.kalipHazir = {}; for (const [k, v] of Object.entries(MB.kalip || {})) { const b = await resim(cozB64(v.png)), [, c] = tuval(v.en, 10 * v.boy); c.drawImage(b, 0, 0); MB.kalipHazir[k] = { en: v.en, boy: v.boy, taban: v.taban, sol: v.sol, im: griAl(c, v.en, 10 * v.boy) }; } }
  if (S.serit) { const q = S.serit, b = await resim(cozB64(q.im)); q.gri = q.t.map((_, i) => { const [, c] = tuval(q.en, q.boy); c.drawImage(b, (i % q.sutun) * q.en, (i / q.sutun | 0) * q.boy, q.en, q.boy, 0, 0, q.en, q.boy); return griAl(c, q.en, q.boy); }); }
  S.hazir = true; return S;
};
/* yazinin t anindaki yeri: kamera itmesi boyunca dogrusal ara deger */
D.kutu = (iz, t) => { if (t <= iz[0][0]) return iz[0].slice(1); for (let i = 1; i < iz.length; i++) if (t <= iz[i][0]) { const a = iz[i - 1], b = iz[i], k = (t - a[0]) / Math.max(1e-9, b[0] - a[0]); return [1, 2, 3, 4].map(j => a[j] + (b[j] - a[j]) * k); } return iz[iz.length - 1].slice(1); };

/* videoyu ac ve belli bir ana git */
D.videoAc = src => new Promise((ol, ret) => {
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; const z = setTimeout(() => ret('ACILMADI'), 30000);
  v.onloadeddata = () => { clearTimeout(z); if (!v.videoWidth) ret('GORUNTUYOK'); else ol(v); }; v.onerror = () => { clearTimeout(z); ret('ACILMADI'); };
  v.src = src; v.load();
});
D.git = (v, t) => new Promise((ol, ret) => { const z = setTimeout(() => { v.removeEventListener('seeked', bit); ret('KARE'); }, 20000), bit = () => { clearTimeout(z); v.removeEventListener('seeked', bit); ol(); }; v.addEventListener('seeked', bit); v.currentTime = Math.min(Math.max(0, t), Math.max(0, v.duration - 0.001)); });

/* denetim anlari: her yazi icin n rastgele kare; bir kare birden cok yaziya hizmet eder */
D.anlar = (yazi, fps, n, rast) => {
  const T = []; for (let tur = 0; tur < n; tur++) { const bu = [], Y = yazi.map((y, i) => [i, y]).filter(([, y]) => tur < 2 || y.t[1] - y.t[0] >= 1.5 * tur); for (const [i, y] of Y.sort((a, b) => a[1].t[1] - b[1].t[1])) { const a = Math.ceil(y.t[0] * fps - 1e-6), b = Math.floor(y.t[1] * fps + 1e-6); let q = bu.find(z => z.k >= a && z.k <= b); if (!q) { q = { k: a + Math.floor(rast() * (b - a + 1)), yazi: [] }; bu.push(q); } q.yazi.push(i); } T.push(...bu); }
  return T.sort((a, b) => a.k - b.k);
};
/* kopyanin bir kesit pikseline dusen pikseli: yazinin kopyadaki boyu buradan */
D.olcek = (y, t, VW) => D.kutu(y.iz, t)[2] * VW / (y.en - 2 * (y.mx || 6));
/* bir yazinin kopyadaki kesiti; boz: istege bagli, tuvale mudahale (sahteci oyunu) */
const kesT = tuval(8, 8);
D.kesit = (v, y, t, boz) => {
  const [x0, y0, w, h] = D.kutu(y.iz, t), VW = v.videoWidth || v.width, VH = v.videoHeight || v.height, mx = y.mx || 6, my = 5, ux = w * VW / (y.en - 2 * mx), uy = h * VH / (y.boy - 2 * my), W = y.en + 2 * PAD, H = y.boy + 2 * PAD, [c, k] = kesT;
  if (c.width < W || c.height < H) { c.width = Math.max(c.width, W); c.height = Math.max(c.height, H); }
  k.imageSmoothingEnabled = true; k.imageSmoothingQuality = 'high'; k.fillStyle = '#000'; k.fillRect(0, 0, W, H);
  k.drawImage(v, x0 * VW - (mx + PAD) * ux, y0 * VH - (my + PAD) * uy, W * ux, H * uy, 0, 0, W, H); if (boz) boz(k, y, PAD);
  return griAl(k, W, H);
};
/* olcum: oturtma + en kotu pencere + haneler */
D.olc = (y, gri, KH) => {
  const o = F.oturt(y.gri, gri, y.en, y.boy, PAD), p = F.pencereArtigi(o, y.en, 13), h = [], taze = [], tb = z => y.taban + 26 * (z[4] !== undefined ? z[4] : z[3].endsWith('16') ? -0.42 : 0), an = z => z[3] + '|' + tb(z);
  for (const a of [...new Set(y.hane.map(an))]) {
    const g = y.hane.filter(z => an(z) === a), K = KH[g[0][3]], ek = (r, i) => ({ ...r, x0: g[i][0], x1: g[i][1], boy: 26 * (g[i][3].endsWith('16') ? 0.62 : 1), yig: g[i][4] !== undefined });
    F.rakamlar(o, y.en, y.boy, g.map(z => [z[0], z[1], z[2]]), K, tb(g[0])).forEach((r, i) => h.push(ek(r, i)));
    F.oku(gri, y.en + 2 * PAD, y.boy + 2 * PAD, PAD, g.map(z => [z[0], z[1], z[2]]), K, tb(g[0])).forEach((r, i) => taze.push(ek(r, i)));
  }
  h.sort((a, b) => a.x0 - b.x0); taze.sort((a, b) => a.x0 - b.x0);
  return { o, en: p.en, yer: p.yer, orta: p.orta, sig: o.sig, r2: o.r2, a: o.a, hane: h, taze, leke: F.leke(o, y.en, y.boy) };
};
/* ---------- hukum ---------- */
/* Iki okuyucu: 'taze' haneyi beklenene bakmadan okur (F.oku), 'hane' yazinin butununden giderek "baska rakam olsaydi" sorusunu sorar (F.rakamlar).
   Harfler icin olcu artiktir: en kotu 13 piksellik pencerenin artigi / ortalama hane murekkebi. Eksi ve nokta gibi ince isaretler icin olcu lekedir (F.leke).
   Rakam hukmu tek karede verilir; artik ve leke hukmu ancak ayni yerde birden cok karede gorulunce (iz).
   Esikler ayar kumesinde secildi (OLCUM_KAYDI_film_v1.txt). Boylar: harfin kopyadaki yuksekligi, piksel. */
D.ESIK = { tut: 0.12, deg: 0.24, pay: 0.12, uyum: 0.55, boy: 8, fark: 0.10, farkKucuk: 0.40, saglam: 0.02, puan: 0.50, puanDeg: 0.60, bos: 0.40, sayacPuan: 0.70, kuyruk: 0.5, leke: [0.40, 0.36, 0.30], lekeBoy: 10, lekeDeg: 0.55, inceBoy: 12, lekeDegEksen: 0.58, lekeUyum: 0.65 };
const metin = (m, H) => { const T = H.filter(h => !h.yig); let k = 0; return [...m].filter(c => c >= '0' && c <= '9').length !== T.length ? null : [...m].map(c => c >= '0' && c <= '9' ? T[k++].okunan : c).join(''); };
D.hukum = (m, y, px) => {
  const E = D.ESIK, B0 = 26 * px, degisen = m.taze.filter(h => h.okunan !== h.beklenen && h.puan >= E.puanDeg && h.fark >= (h.boy * px >= E.boy ? E.fark : E.farkKucuk));
  if (degisen.length) return { d: 'deg', okunan: degisen.some(h => h.yig) ? null : metin(y.m, m.taze), hane: degisen };
  const temiz = m.leke.d < E.leke[B0 >= E.inceBoy ? 0 : B0 >= E.lekeBoy ? 1 : 2], ince = B0 >= E.inceBoy || !/[\u2212.]/.test(y.m);                 // ince: eksi ya da nokta tasiyan yaziya ancak bu boyda kefil olunur
  const saglam = m.taze.every(h => h.okunan === h.beklenen && h.pay >= E.saglam && h.puan >= E.puan && h.boy * px >= E.boy) && temiz && ince, hane = m.taze.filter(h => h.okunan !== h.beklenen || h.pay < E.saglam);
  if (y.eksen) {                                                      // kucuk ve soluk isaretler: karari rakam verir
    const yokMu = m.taze.some(h => h.puan < E.bos), iz = B0 < E.inceBoy ? null : yokMu ? [0, 0, y.en, 0] : m.leke.d >= E.lekeDegEksen && m.r2 >= E.lekeUyum ? m.leke.yer : null;
    return { d: saglam && m.en < E.deg && B0 >= E.boy ? 'tut' : 'bul', iz, okunan: null, hane };
  }
  if (m.en >= E.deg) return { d: 'bul', iz: B0 < E.lekeBoy ? null : m.r2 < E.uyum ? [0, 0, y.en, 0] : [m.yer, 0, 13, 0], okunan: null, hane: [] };
  const eski = m.r2 >= E.uyum && m.hane.some(h => h.okunan !== h.beklenen && h.pay >= E.pay);
  return { d: saglam && !eski && m.en < E.tut ? 'tut' : 'bul', iz: B0 >= E.lekeBoy && m.leke.d >= E.lekeDeg ? m.leke.yer : null, okunan: null, hane };
};
/* akan sayac: deger neredeyse her karede degisir. Makbuz her karenin degerini tasir; kopyanin kare hizi bir kare kaydirabilir: komsu iki karenin degeri de kabul.
   "zeros" kelimesinin artigi ayrica olculur (kuyruk). Tek kare karar vermez: D.sayacKarar */
D.hukumAkan = (m, y, t, fps, px) => {
  const E = D.ESIK, f = Math.floor(t * fps + 1e-6), deger = k => String(y.akan.n[k - y.akan.f0]), oku = m.taze.map(h => h.okunan).join(''), yaz = s => s + y.m.slice(m.taze.length), b = yaz(deger(f)), x1 = Math.ceil(y.hane[y.hane.length - 1][1]) + 3, kom = [f - 1, f, f + 1];
  let e = 0, u = 1e-9; for (let x = x1; x < y.en; x++) { e += m.o.sut[x]; u += m.o.mur[x]; } const kuyruk = e / u;
  if (kom.some(k => deger(k) === oku) && kuyruk < E.kuyruk) return { d: 'tut', okunan: yaz(oku), beklenen: b, hane: [], kuyruk };
  const baska = m.taze.some((h, i) => h.pay >= E.fark && h.puan >= E.sayacPuan && !kom.some(k => deger(k)[i] === h.okunan));
  if (26 * px >= E.boy && m.taze.every(h => h.puan >= E.sayacPuan) && (baska || kuyruk >= 2 * E.kuyruk)) return { d: 'deg', okunan: yaz(oku), beklenen: b, hane: m.taze.filter((h, i) => h.okunan !== deger(f)[i]), kuyruk };
  return { d: 'bul', okunan: null, beklenen: b, hane: [], kuyruk };
};
D.sayacKarar = L => { const T = L.filter(x => x.d === 'tut'), G = L.filter(x => x.d === 'deg'); return G.length >= 2 && G.length >= T.length ? G[0] : T.length >= 3 && T.length > 2 * G.length ? T[0] : { ...L[0], d: 'bul', okunan: null }; };

/* ---------- bir kopyanin tam denetimi ---------- */
const yakin = (a, b, e) => Math.abs(a / b - 1) <= e;
D.surumBul = (MB, w, h) => Object.keys(MB.surum).find(k => yakin(w / h, MB.surum[k].en / MB.surum[k].boy, 0.012));
const kucukT = tuval(8, 8);
D.kucukKare = (v, q) => { const [c, k] = kucukT, r = 2; c.width = q.en; c.height = q.boy; const VW = v.videoWidth || v.width, VH = v.videoHeight || v.height; const [c2, k2] = tuval(q.en * r, q.boy * r); k2.imageSmoothingQuality = 'high'; const G = v.kirp || { x: 0, y: 0, w: VW, h: VH }; k2.drawImage(v, G.x, G.y, G.w, G.h, 0, 0, q.en * r, q.boy * r); k.imageSmoothingQuality = 'high'; k.drawImage(c2, 0, 0, q.en, q.boy); return griAl(k, q.en, q.boy); };
D.kareFark = (S, i, g, haz, mas) => { const q = S.serit, f = haz ? F.kareFarki(haz.B, g.B, q.en, q.boy, 8, true, mas) : F.kareFarki(q.gri[i], g, q.en, q.boy, 8, false, mas); if (f.zit >= 2.5 && f.a < 0.4) { f.en = Math.max(f.en, 3 * Math.max(6, f.zit)); f.kok = Math.max(f.kok, f.zit); } f.bag = f.zit > 1e-6 ? Math.max(0, 1 - f.kok * f.kok / Math.max(1e-9, f.vk)) : 1; return f; };       // bos ya da cok soluk kopya karesi uyuyor sayilmaz
D.kareKiyas = (v, S, i) => D.kareFark(S, i, D.kucukKare(v, S.serit));
/* ---------- zamani hizala ---------- */
/* Kopya basindan kirpilmis, bir parcasi alinmis, ortasindan kesilmis ya da basina bir sey eklenmis olabilir.
   Cikti: parcalar [{a, b, k}]: filmin [a, b] sn arasi kopyada k sn kayik durur. null: baska film.
   Yol: (0) kayma her yerde 0 mi; (1) kopya bastan sona taranir; (2) ornek karelere sirayla kayma dagitilir (devingen programlama): kayma degistirmenin bedeli vardir, uymayan kare atlanir;
        (3) kaymalar en hizli karelerde kare kare olculur, kareler bu kaymalara yeniden dagitilir, uymayan kareler icin yeni kayma aranir; (4) iki parcanin siniri aranir. */
D.hizala = async (v, S, ilerle = () => {}) => {
  const q = S.serit, fps = S.fps, dur = v.duration, H0 = q.haz || (q.haz = q.gri.map(g => F.kareHaz(g, q.en, q.boy, 8))), t0 = i => q.t[i] + 0.5 / fps, hiz = i => q.hiz ? q.hiz[i] : 1, dolu = H0.map((_, i) => i).filter(i => !H0[i].bos), ic = (i, k) => t0(i) + k >= 0 && t0(i) + k <= dur;
  if (dolu.length < 2) return [{ a: 0, b: 1e9, k: 0 }];
  /* kopyanin z anindaki kucuk karesi; bir kez cozulen kare saklanir. kesin: ayni ana iki kez gidilir (tarayici bazen onceki kareyi gosterir) */
  const SK = new Map(), kareAl = async (z, kesin) => { const a = Math.round(z * 90), x = SK.get(a); if (x && (x.kesin || !kesin)) return x.g; await D.git(v, z); if (kesin) await D.git(v, z); const g = D.kucukKare(v, q); SK.set(a, { g, kesin }); return g; };
  let mas = null; const bak = async (i, k, kesin) => ic(i, k) ? D.kareFark(S, i, await kareAl(t0(i) + k, kesin), null, mas) : null, puan = f => f.en + 3 * f.kok, oran = f => f.en / Math.max(6, f.zit);        // puan: en kotu bolge + butun kare; bir karelik kaymayi bile gosterir
  const sira_ = i => hiz(i) > 4 ? 0.7 : hiz(i), hizli = (I, n) => I.slice().sort((x, y) => sira_(y) - sira_(x)).slice(0, n), ortala = (T, n) => { T.sort((x, y) => x - y); if (T.length > 2) T.pop(); return T.length >= Math.min(2, n) ? T.reduce((x, y) => x + y, 0) / T.length : 1e9; };     // en kotusu sayilmaz: kesigin ustune dusen tek kare kaymayi bozmasin
  const maliyet = async (H, k, kesin) => { const T = []; for (const i of H) { const f = await bak(i, k, kesin); if (f) T.push(puan(f)); } return ortala(T, H.length); };
  const benzer = (i, g) => { const { b, u } = F.kareBenzer(H0[i], F.kareHaz(g, q.en, q.boy, 8)); return Math.min(b, u); };                                                                              // logoya dayanikli benzerlik
  /* (0) filme yayilmis en hizli karelerin her biri kayma 0'da hem uyuyor hem en iyi yerinde mi duruyor */
  { const N = Math.min(8, dolu.length); let kac = 0; for (let j = 0; j < N; j++) { const i = hizli(dolu.slice(Math.floor(j * dolu.length / N), Math.floor((j + 1) * dolu.length / N)), 1)[0]; let f = await bak(i, 0); if (f && oran(f) > 1) f = await bak(i, 0, true); if (!f || oran(f) > 1) break;
      const en = puan(f); let iyi = true; for (const o of [-0.6, -0.3, -0.1, 0.1, 0.3, 0.6]) { const g = await bak(i, o); if (g && puan(g) < 0.8 * en - 0.5 && puan(await bak(i, o, true)) < 0.8 * en - 0.5 && puan(await bak(i, 0, true)) > 1.25 * puan(await bak(i, o, true))) { iyi = false; break; } } if (!iyi) break; kac++; }
    if (kac === N) return [{ a: 0, b: 1e9, k: 0 }]; }
  /* (1) tarama: kopyanin her ani, butun ornek karelerle */
  const adim = Math.max(0.25, dur / 260), G = [], TK = []; for (let t = 0.02; t < dur; t += adim) G.push(t); const M = q.t.map(() => new Float32Array(G.length).fill(-1));
  for (let j = 0; j < G.length; j++) { ilerle(0.6 * j / G.length); const g = await kareAl(G[j]), K = F.kareHaz(g, q.en, q.boy, 8); TK.push(K); for (const i of dolu) { const { b, u } = F.kareBenzer(H0[i], K); M[i][j] = Math.max(-1, Math.min(1, (Math.min(b, u) - 0.75) / 0.2)); } }
  /* (2) kayma dagitimi. odul: uyan kare +agirlik, uymayan kare 0 (atlanir). Kayma degisince bedel; kopyada zaman geriye gitmez */
  const h = 0.1, kAlt = -q.t[dolu[dolu.length - 1]] - 0.5, KS = Math.ceil((dur - q.t[dolu[0]] + 0.5 - kAlt) / h), agir = i => 0.5 + 0.5 * Math.min(1, hiz(i)), BEDEL = 2.2;
  const odul = (i, z) => { const c = t0(i) + kAlt + z * h; if (c < 0 || c > dur) return null; const a = Math.min(G.length - 1, Math.max(0, Math.floor((c - 0.02) / adim))), b = Math.min(G.length - 1, a + 1); return agir(i) * Math.max(M[i][a], M[i][b]); };
  const W = new Float64Array(KS).fill(-1e9), son = new Int32Array(KS).fill(-1), iz = []; let enIyi = [0, -1, -1];
  dolu.forEach((i, n) => {
    const V = new Float64Array(KS).fill(-1e9), on = new Array(KS); let top = []; for (let z = 0; z < KS; z++) if (W[z] > 0) top.push(z); top.sort((x, y) => W[y] - W[x]); top = top.slice(0, 400);
    for (let z = 0; z < KS; z++) { const o = odul(i, z); if (o === null || o <= 0) continue; let e = 0, k = null; if (W[z] > e) { e = W[z]; k = [son[z], z]; } for (const y of top) { if (W[y] - BEDEL <= e) break; if (y !== z && t0(i) + z * h > t0(dolu[son[y]]) + y * h + 0.05) { e = W[y] - BEDEL; k = [son[y], y]; } } V[z] = e + o; on[z] = k; if (V[z] > enIyi[0]) enIyi = [V[z], n, z]; }
    iz.push(on); for (let z = 0; z < KS; z++) if (V[z] > W[z]) { W[z] = V[z]; son[z] = n; }
  });
  if (enIyi[1] < 0) return null; const P = []; for (let n = enIyi[1], z = enIyi[2]; ;) { if (P.length && P[0].z === z) P[0].I.unshift(dolu[n]); else P.unshift({ z, I: [dolu[n]] }); const k = iz[n][z]; if (!k) break; [n, z] = k; }
  if (Math.max(...P.map(p => p.I.reduce((a, i) => a + odul(i, p.z), 0))) < 1.2 || P.reduce((a, p) => a + p.I.length, 0) < 3) return null;
  /* logo, filigran, altyazi seridi: ornek karelerin cogunda ayni bolge uymuyorsa o bolge hizalamada kullanilmaz (denetimin kendisinde kullanilir) */
  { const nx = Math.floor(q.en / 8), ny = Math.floor(q.boy / 8), say = new Float64Array(nx * ny); let top = 0; for (const i of dolu) { let en = [0.4, -1]; for (let j = 0; j < G.length; j++) if (M[i][j] > en[0]) en = [M[i][j], j]; if (en[1] < 0) continue; const { hata } = F.kareBenzer(H0[i], TK[en[1]], true); if (!hata) continue; top++; hata.forEach((e, j) => { if (e > 6) say[j]++; }); }
    const K0 = []; if (top >= 4) say.forEach((x, j) => { if (x >= 0.6 * top) K0.push(j); }); const K1 = new Set(); for (const j of K0) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = j % nx + dx, y = Math.floor(j / nx) + dy; if (x >= 0 && x < nx && y >= 0 && y < ny) K1.add(y * nx + x); }
    if (K1.size && K1.size <= 0.45 * nx * ny) { mas = new Uint8Array(q.en * q.boy); for (const j of K1) for (let y = 0; y < 8; y++) mas.fill(1, (Math.floor(j / nx) * 8 + y) * q.en + (j % nx) * 8, (Math.floor(j / nx) * 8 + y) * q.en + (j % nx) * 8 + 8); } }
  /* (3) bir kare kumesinin kaymasi: once taranan karelerle [a, b] araligi boyunca kac karenin uydugu sayilir (kesikte kalan kareler hicbir kaymaya uymaz, sayiyi bozmaz); en iyi dort aday once onda bir saniye, sonra kare kare, sonra kare icinde olculur */
  const uyum = async (I, k) => { let p = 0; for (const i of I) { const f = await bak(i, k); if (f && oran(f) < 1) p += agir(i) * (1 - oran(f)); } return p; };
  const bul = async (I, a, b) => {
    const J = hizli(I, 10), L = []; for (let k = a; k <= b + 1e-9; k += adim / 2) { let p = 0; const u = []; for (const i of J) if (ic(i, k)) { const r = oran(D.kareFark(S, i, TK[Math.min(TK.length - 1, Math.max(0, Math.round((t0(i) + k - 0.02) / adim)))], H0[i], mas)); if (r < 1) { p += agir(i) * (1 - r); u.push(i); } } if (u.length) L.push([p, k, u]); }
    if (!L.some(x => x[0] >= 0.5)) { L.length = 0; for (let k = a; k <= b + 1e-9; k += adim / 2) { let p = 0; const u = []; for (const i of J) if (ic(i, k)) { const m = M[i][Math.min(G.length - 1, Math.max(0, Math.round((t0(i) + k - 0.02) / adim)))]; if (m > 0) { p += agir(i) * m; u.push(i); } } if (u.length) L.push([p, k, u]); } }       // filigranli kopyada hicbir kare tam uymaz: logoya dayanikli benzerlige bakilir
    L.sort((x, y) => y[0] - x[0]); const U = []; for (const x of L) { if (U.length >= 4 || x[0] < 0.4 * L[0][0]) break; if (U.every(y => Math.abs(y[1] - x[1]) > 2 * adim)) U.push(x); }
    let en = null; for (const [, k, u] of U) { const H = hizli(u, 3); let e = [1e9, k]; for (const o of [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3]) { const m = await maliyet(H, k + o); if (m < e[0]) e = [m, k + o]; } let k1 = await ince(H, e[1]); const H2 = []; for (const i of hizli(J, 7)) { let r = 9; for (let o = -4; o <= 4; o++) { const f = await bak(i, k1 + o / fps); if (f) r = Math.min(r, oran(f)); } if (r <= 0.8 && H2.push(i) >= 4) break; } if (H2.length > 1) k1 = await ince(H2, k1); const p = await uyum(J, k1); if (!en || p > en[0] + 0.02) en = [p, k1]; }
    return en;
  };
  const ince = async (H, k0) => {
    let c = 0, en; for (let tur = 0; tur < 5; tur++) { en = [1e9, 0]; for (let j = c - 3; j <= c + 3; j++) { const m = await maliyet(H, k0 + j / fps); if (m < en[0] - 1e-9) en = [m, j]; } if (Math.abs(en[1] - c) < 3) break; c = en[1]; }
    const k1 = k0 + en[1] / fps, U = []; for (let j = -3; j <= 3; j++) U.push([k1 + j / (3 * fps), await maliyet(H, k1 + j / (3 * fps), true)]);
    const m = Math.min(...U.map(x => x[1])), o = U.findIndex(x => x[1] === m); let a = o, b = o; while (a > 0 && U[a - 1][1] <= m * 1.03) a--; while (b < 6 && U[b + 1][1] <= m * 1.03) b++; return (U[a][0] + U[b][0]) / 2;
  };
  /* film makbuzu: hizli kesmeli filmde seyrek tarama hizli kareleri kacirir. Kumenin en hizli bes karesi, tablonun verdigi yerin 0,4 sn iki yaninda dogrudan olculur; ortanca, tek tuk baska yerden gelen kareyi saymaz */
  const yerel = async (I, k0) => { const J = hizli(I, 10), H = J.slice(0, 5); let en = [1e9, k0]; for (let j = -6; j <= 6; j++) { const T = []; for (const i of H) { const f = await bak(i, k0 + j / 15); if (f) T.push(puan(f)); } if (T.length < 2) continue; T.sort((x, y) => x - y); const m = T[(T.length - 1) >> 1]; if (m < en[0]) en = [m, k0 + j / 15]; } const U = []; for (const i of H) { const f = await bak(i, en[1]); if (f && puan(f) <= 1.6 * en[0] + 4) U.push(i); } const k = await ince(U.length > 1 ? U : H, en[1]); return [await uyum(J, k), k]; };
  const C = [], ekle = k => { if (C.some(x => Math.abs(x - k) < 0.15)) return false; C.push(k); return true; };
  for (const p of P) { const top = z => p.I.reduce((a, i) => { const o = odul(i, z); return a + (o === null ? -0.5 : o); }, 0), e = top(p.z) - 0.8; let a = p.z, b = p.z; while (a > 0 && p.z - a < 60 && top(a - 1) >= e) a--; while (b < KS - 1 && b - p.z < 60 && top(b + 1) >= e) b++; let e1 = q.cekim ? await yerel(p.I, kAlt + p.z * h) : null; if (!e1 || e1[0] < 0.35 * Math.min(10, p.I.length)) { const e2 = await bul(p.I, kAlt + (a - 6) * h, kAlt + (b + 6) * h); if (e2 && (!e1 || e2[0] > e1[0])) e1 = e2; } if (e1) ekle(e1[1]); }     // tablonun ayni derecede uygun buldugu butun aralik; film makbuzunda (q.cekim) once tablonun kendi yeri
  for (const [k, uc] of q.cekim || []) { const U = dolu.filter(i => ic(i, k)), I = uc ? U.slice(-8) : U.slice(0, 8), e = I.length >= 4 ? await yerel(I, k) : null; if (e && e[0] >= 0.45 * I.length) ekle(e[1]); }     // film makbuzunda: kopyanin basi filmin basina, sonu filmin sonuna denk geliyor mu
  if (!C.length) return null; ilerle(0.7);
  /* her ornek kareye bulunan her kaymayla yakindan bakilir, kareler kaymalara yeniden dagitilir. Uymayan yan yana kareler baska bir kaymada cok daha iyi uyuyorsa o kayma da listeye girer: tarama bir saniyelik kucuk kesigi yavas sahnede gormez */
  const ILK = P[0].I[0], SON = P[P.length - 1].I[P[P.length - 1].I.length - 1], O = dolu, TT = []; let R;
  const tabloEkle = async () => { while (TT.length < C.length) { const k = C[TT.length], m = new Map(); for (const i of O) { let f = await bak(i, k); if (!f) continue; if (oran(f) > 0.8) { const g = await bak(i, k, true); if (puan(g) < puan(f)) f = g; } m.set(i, [oran(f), puan(f)]); } TT.push(m); } };
  const dagit = () => {                                                // en ucuz dagitim. Ikisi de iyi uyan durgun kare taraf tutmaz (dortte bir agirlik); hicbir kaymaya uymayan kare bedelsiz atlanir (kesikte kalmistir); uyan bir kareyi atlamak, kayma degistirmekten (1) ucuzdur: tek kare icin ayri parca acilmaz
    const x = O.map(i => TT.map(m => m.get(i))), e = x.map(L => Math.min(...L.map(y => y ? y[1] : 1e9))), var_ = x.map(L => L.some(y => y && y[0] <= D.ESIK_KARE) ? 0.8 : 0), bed = x.map((L, n) => L.map(y => y ? Math.min(1.5, (y[1] - e[n]) / 5) * (y[0] > 0.9 ? 1 : 0.25) : var_[n])), V = [], on = [];
    for (let n = 0; n < O.length; n++) { V.push([]); on.push([]); for (let c = 0; c < C.length; c++) { let b = var_.slice(0, n).reduce((a, z) => a + z, 0), w = null; if (n && V[n - 1][c] <= b) { b = V[n - 1][c]; w = [n - 1, c]; } for (let c0 = 0; c0 < C.length; c0++) if (c0 !== c) { let atla = 0; for (let m = n - 1; m >= 0; m--) { if (q.t[O[n]] + C[c] > q.t[O[m]] + C[c0] && V[m][c0] + 1 + atla < b - 1e-9) { b = V[m][c0] + 1 + atla; w = [m, c0]; } atla += var_[m]; } } V[n].push(b + bed[n][c]); on[n].push(w); } }
    let en = [1e9, 0, 0], kuy = 0; for (let n = O.length - 1; n >= 0; n--) { V[n].forEach((z, c) => { if (z + kuy < en[0] - 1e-9) en = [z + kuy, n, c]; }); kuy += var_[n]; }
    R = []; for (let z = [en[1], en[2]]; z; z = on[z[0]][z[1]]) { if (R.length && R[0].c === z[1]) R[0].I.unshift(O[z[0]]); else R.unshift({ c: z[1], I: [O[z[0]]] }); }
  };
  const dene = new Set(); await tabloEkle(); dagit();
  for (let tur = 0; tur < 4; tur++) {
    let yeni = false; for (const p of R) {
      const kotu = p.I.filter(i => { const x = TT[p.c].get(i); return x && x[0] > D.ESIK_KARE; }), G2 = []; if (!kotu.length || kotu.length > 0.7 * O.length) continue;
      for (const i of kotu) { const n = O.indexOf(i), s0 = G2[G2.length - 1]; if (s0 && n - O.indexOf(s0[s0.length - 1]) <= 2) s0.push(i); else G2.push([i]); }
      for (const g of G2) { const ad = p.c + ':' + g.join(); if (dene.has(ad)) continue; dene.add(ad); const e1 = await bul(g, -t0(g[g.length - 1]), dur - t0(g[0])); if (e1 && e1[0] - await uyum(hizli(g, 10), C[p.c]) >= 0.5 && ekle(e1[1])) { yeni = true; break; } }
      if (yeni) break;
    }
    if (!yeni) break; await tabloEkle(); dagit();
  }
  ilerle(0.85);
  R = R.map(p => ({ a: q.t[p.I[0]], b: q.t[p.I[p.I.length - 1]], k: C[p.c], I: p.I }));
  { const bas = R[0], uc = R[R.length - 1]; let y0 = -1, y1 = 1e9;      // uclar: kopyada duran ama benzemeyen kareler filmin disidir (basa ya da sona eklenmis baska bir sey)
    for (const i of bas.I) if (i < ILK && ic(i, bas.k) && benzer(i, await kareAl(t0(i) + bas.k, true)) < 0.7) y0 = i; for (const i of uc.I.slice().reverse()) if (i > SON && ic(i, uc.k) && benzer(i, await kareAl(t0(i) + uc.k, true)) < 0.7) y1 = i;
    bas.a = y0 < 0 ? 0 : q.t[bas.I.find(i => i > y0) ?? bas.I[bas.I.length - 1]]; uc.b = y1 > 1e8 ? 1e9 : q.t[uc.I.filter(i => i < y1).pop() ?? uc.I[0]]; }
  for (const [n, p] of R.entries()) {
    const H = hizli(p.I.filter(i => ic(i, p.k)), 4); if (R.length > 1 && H.length > 1) { const k = await ince(H, p.k); if (Math.abs(k - p.k) < 0.5 && await maliyet(H, k, true) < 0.95 * await maliyet(H, p.k, true)) p.k = k; }                     // kaymayi parcanin kendi kareleri bir daha olcer
    const H1 = H.filter(i => ic(i, 0)); if (n === 0 && p.k !== 0 && Math.abs(p.k) < 0.35 && H1.length && await maliyet(H1, 0, true) <= 1.25 * await maliyet(H1, p.k, true) + 0.5) p.k = 0; delete p.I;                                           // kayma 0 da ayni derecede uyuyorsa 0'dir: sikistirma, yavas sahnede bir kareyi kaydirabilir
  }
  /* (4) parcalarin siniri: solda kalan her ornek kare sol kaymayla, sagda kalan her kare sag kaymayla makbuza uymali; filmden f sn cikarildiysa iki sinir arasinda en az f sn vardir. Uymayan kareler kesik bolumdedir. */
  for (let j = 1; j < R.length; j++) {
    const L = R[j - 1], S2 = R[j], f = L.k - S2.k, g = Math.abs(f) + 4.5, ara = q.t.map((_, i) => i).filter(i => q.t[i] >= Math.max(L.a, L.b - g) && q.t[i] <= Math.min(S2.b, S2.a + g)), X = [], Y = [], iyi_ = e => e <= D.ESIK_KARE, uy = async (i, k) => { const r = await bak(i, k, true); return r ? oran(r) : 9; };
    for (const i of ara) { X.push(await uy(i, L.k)); Y.push(await uy(i, S2.k)); }
    let en = [0, 0, 0, 0]; for (let x = -1, tx = 0; x < ara.length; x++) { if (x >= 0) { if (!iyi_(X[x])) break; tx += X[x]; } for (let y = ara.length, ty = 0; y > x; y--) { if (y < ara.length) { if (!iyi_(Y[y])) break; ty += Y[y]; } if (f > 0 && x >= 0 && y < ara.length && q.t[ara[y]] - q.t[ara[x]] < f - 0.2) break; const n = x + 1 + ara.length - y; if (n > en[0] || (n === en[0] && tx + ty < en[3])) en = [n, x, y, tx + ty]; } }
    if (!en[0]) continue; if (en[1] >= 0) L.b = q.t[ara[en[1]]]; if (en[2] < ara.length) S2.a = q.t[ara[en[2]]]; if (f <= 0 || en[1] < 0 || en[2] >= ara.length) continue;
    /* kesigin tam yeri: sol kaymanin tuttugu son ornek kareden, sag kaymanin kesin tuttugu ilk kareye kadar kopya kare kare izlenir; kesik, resmin bir anda sicradigi yerdir. Tek bir belirgin sicrama yoksa yalniz kesin bolumler alinir. */
    let xf = en[1] + 1; while (xf < ara.length && iyi_(X[xf])) xf++; let yl = en[2] - 1; while (yl >= 0 && iyi_(Y[yl])) yl--;                          // kesik, sag kaymanin son tutmadigi kare ile sol kaymanin ilk tutmadigi kare arasindadir
    const sn = q.t[ara[Math.min(xf, ara.length - 1)]] + f, y1 = ara.findIndex((i, z) => z >= en[2] && iyi_(Y[z]) && q.t[i] >= sn - 1e-6), x1 = yl < 0 ? en[1] : ara.reduce((a, i, z) => z <= en[1] && iyi_(X[z]) && q.t[i] <= q.t[ara[yl]] - f + 1e-6 ? z : a, -1); if (y1 < 0 || x1 < 0) continue;
    const s1 = t0(ara[y1]) + S2.k, A = []; let on = null; for (let z = t0(ara[x1]) + L.k; z <= s1 + 1e-6 && A.length < 600; z += 1 / fps) { const w = await kareAl(z); if (on) A.push([z, F.kareFarki(on, w, q.en, q.boy, 8, false, mas).en]); on = w; }
    const J = A.reduce((a, x) => x[1] > a[1] ? x : a, [0, 0]), iki = Math.max(0, ...A.filter(x => Math.abs(x[0] - J[0]) > 2.5 / fps).map(x => x[1]));
    if (J[1] >= 2 * iki && J[1] > 2) { L.son = J[0] - L.k; S2.bas = J[0] - S2.k; L.b = L.son - 3 / fps; S2.a = S2.bas + 2 / fps; } else { L.b = q.t[ara[x1]]; S2.a = q.t[ara[y1]]; }
  }
  ilerle(1); return R;
};
/* Kirpilmis kopyada akan sayac saattir: okunan sayi, ekranda filmin hangi karesinin durdugunu soyler. Kayma ona gore en cok 6 kare duzeltilir.
   Kirpilmamis kopyada (kayma 0) kullanilmaz: orada sayacin kendisi sinanir. */
D.saat = async (v, MB, S, PR) => {
  for (const y of S.yazi) {
    if (!y.akan) continue; const p = PR.find(p => y.t[0] >= p.a - 0.05 && y.t[1] <= p.b + 0.05); if (!p || Math.abs(p.k) < 1e-6) continue; const F0 = [];
    for (const o of [0.15, 0.35, 0.5, 0.7, 0.88]) {
      const f = Math.round((y.t[0] + (y.t[1] - y.t[0]) * o) * S.fps), t = (f + 0.5) / S.fps; if (t + p.k < 0 || t + p.k > v.duration) continue; await D.git(v, t + p.k); await D.git(v, t + p.k);
      const m = D.olc(y, D.kesit(v, y, t), MB.kalipHazir); if (m.taze.some(h => h.puan < D.ESIK.sayacPuan || h.pay < 0.05)) continue; const n = +m.taze.map(h => h.okunan).join(''); let en = null;
      for (let j = -6; j <= 6; j++) if (y.akan.n[f + j - y.akan.f0] === n && (en === null || Math.abs(j) < Math.abs(en))) en = j; if (en !== null) F0.push(en);
    }
    F0.sort((a, b) => a - b); const o = F0[F0.length >> 1]; if (F0.length >= 3 && F0.filter(x => Math.abs(x - o) <= 1).length >= 3) p.k -= o / S.fps;
  }
  return PR;
};
D.denetle = async (v, MB, sr, sec = {}) => {
  const S = await D.hazirla(MB, sr), n = sec.n || 3, PR = sec.parca || [{ a: 0, b: 1e9, k: sec.kay || 0 }], yeri = t => { const p = PR.find(p => t >= p.a - 1e-6 && t <= p.b + 1 / S.fps); return p && t + p.k >= 0 && t + p.k <= v.duration ? t + p.k : -1; }, rast = sec.rast || Math.random, ilerle = sec.ilerle || (() => {});
  await D.saat(v, MB, S, PR);
  const YP = S.yazi.map(y => {                                       // yazinin kopyada duran bolumu (filmin zamaniyla); hic yoksa null
    let en = null; for (const p of PR) { const a = Math.max(y.t[0], p.a, -p.k <= y.t[0] ? -1e9 : -p.k + 0.1), b = Math.min(y.t[1], p.b + 0.5 / S.fps, v.duration - p.k >= y.t[1] ? 1e9 : v.duration - p.k - 0.1); if (b - a >= Math.min(y.t[1] - y.t[0], 2 / S.fps) && (!en || b - a > en[1] - en[0])) en = [a, b]; }
    return en && Math.floor(en[1] * S.fps + 1e-6) >= Math.ceil(en[0] * S.fps - 1e-6) ? { t: en, akan: y.akan } : null; }), VAR = YP.map((y, i) => i).filter(i => YP[i]);
  const T = D.anlar(VAR.map(i => YP[i]), S.fps, n, rast).map(q => ({ t: (q.k + 0.5) / S.fps, yazi: q.yazi.map(j => VAR[j]) })), Y = S.yazi.map(() => []), K = [];
  YP.forEach((y, i) => { if (y && y.akan) for (let j = 0; j < 4; j++) T.push({ t: (Math.ceil(y.t[0] * S.fps - 1e-6) + Math.floor(rast() * (Math.floor(y.t[1] * S.fps + 1e-6) - Math.ceil(y.t[0] * S.fps - 1e-6) + 1)) + 0.5) / S.fps, yazi: [i] }); });   // akan sayac: ek anlar
  if (S.serit && sec.serit !== false) S.serit.t.forEach((t, i) => T.push({ t: t + 0.5 / S.fps, serit: i })); T.sort((a, b) => a.t - b.t);
  const bak = (i, q) => { const y = S.yazi[i], m = D.olc(y, D.kesit(v, y, q.t), MB.kalipHazir), px = D.olcek(y, q.t, v.videoWidth || v.width), h = y.akan ? D.hukumAkan(m, y, q.t, S.fps, px) : D.hukum(m, y, px); return { i, t: q.t, px, en: m.en, yer: m.yer, r2: m.r2, sig: m.sig, hn: m.hane, tz: m.taze, lk: m.leke.d, lh: m.leke.ham, ly: m.leke.yer, ...h, im: D.gorsel(v, y, q.t) }; };
  for (let j = 0; j < T.length; j++) {
    const q = T[j], t = yeri(q.t); ilerle(j + 1, T.length); if (t < 0) { if (q.serit !== undefined) K.push({ i: q.serit, t: q.t, d: 'yok' }); continue; }
    await D.git(v, t);
    if (q.serit !== undefined) {
      const bir = () => { const f = D.kareKiyas(v, S, q.serit); return { i: q.serit, t: q.t, d: f.zit < 2.5 ? 'bos' : f.en / Math.max(6, f.zit) > D.ESIK_KARE ? 'deg' : 'tut', en: f.en, zit: f.zit, bag: f.bag, yer: f.yer }; }; let x = bir(); const ilk = x.en;
      for (let z = 1; x.d === 'deg' && z <= (K.filter(k => k.d === 'deg').length < 3 ? 3 : 1); z++) { await D.git(v, t > 1 ? t - 0.7 : t + 0.7); await D.git(v, t); const y = bir(); x = { ...(y.d !== 'deg' || y.en < x.en ? y : x), bakis: z + 1, ilk }; }                // farkli gorunen kareye yeniden gidilir: tarayici bazen onceki kareyi gosterir
      if (x.d === 'deg' && Math.abs(t - q.t) > 1e-6 && K.filter(k => k.d === 'deg').length < 6) for (const o of [1, -1, 2, -2, 3, -3]) { const z = t + o / S.fps; if (z < 0 || z > v.duration) continue; await D.git(v, z); await D.git(v, z); const y = bir(); if (y.d !== 'deg') { x = { ...y, kaydir: o }; break; } }                      // kayik kopyada kayma 0.1 sn'ye kadar belirsizdir (yavas sahne): uc kare icinde uyan resim aynidir
      K.push(x); continue;
    }
    let R = q.yazi.map(i => bak(i, q));
    if (R.some(x => x.d !== 'tut')) {                                  // tutmayan kareye ikinci kez gidilir: ayni kare, yeni cozum (tarayici bazen onceki kareyi gosterir)
      await D.git(v, t > 1 ? t - 0.7 : t + 0.7); await D.git(v, t); const R2 = q.yazi.map(i => bak(i, q));
      R = R.map((x, k) => x.d !== 'tut' && (R2[k].d === 'tut' || (!S.yazi[x.i].akan && x.en > R2[k].en * 1.05)) ? R2[k] : x);
    }
    for (const x of R) Y[x.i].push(x);
  }
  // iki karede ne 'tut' ne 'deg' cikan yazi icin en cok iki kare daha: gecen toz tanesi ya da bozuk bir kare tek basina karar vermesin
  for (let tur = 0; tur < 2; tur++) { const E = S.yazi.map((y, i) => i).filter(i => !S.yazi[i].akan && Y[i].length && !Y[i].some(x => x.d !== 'bul')); if (!E.length) break;
    for (const q of D.anlar(E.map(i => YP[i]), S.fps, 1, rast)) { const t0 = (q.k + 0.5) / S.fps, t = yeri(t0); if (t < 0) continue; await D.git(v, t); await D.git(v, t); for (const j of q.yazi) Y[E[j]].push(bak(E[j], { t: t0 })); } }
  const ayniYer = (p, q) => Math.abs(p[0] - q[0]) < 6 && Math.abs(p[1] - q[1]) < 4;
  const yazi = Y.map((L, i) => {
    const bul = d => L.find(x => x.d === d); if (!L.length) return { i, d: 'yok' };
    let d; if (S.yazi[i].akan) d = D.sayacKarar(L);
    else { d = bul('deg') || bul('tut'); if (!d) { const Z = L.filter(x => x.iz), az = S.yazi[i].eksen ? Math.max(3, L.length) : 2, c = Z.find(p => Z.filter(q => ayniYer(p.iz, q.iz)).length >= az);                    // soluk eksen isaretinde sikistirma lekesi de kalici olabilir ama kareden kareye oynar: olculen her karede gorulmesi aranir
      d = c ? { ...c, d: 'deg', okunan: null, hane: [{ x0: c.iz[0], x1: c.iz[0] + c.iz[2] }], leke: true } : L[0]; } }
    return { ...d, kac: L.length };
  });
  /* kesilmis kopyada: "degismis" cikan yazinin yanindaki ornek kare de makbuza uymuyorsa orasi filmin baska bir ani olabilir. O yaziya degismis denmez, kefil de olunmaz. */
  if (PR.length > 1) for (const y of yazi) if (y.d === 'deg') { const p = PR.find(p => y.t >= p.a - 0.1 && y.t <= p.b + 0.1), z = p && K.filter(k => k.d !== 'yok' && k.t >= p.a - 0.1 && k.t <= p.b + 0.1).sort((a, b) => Math.abs(a.t - y.t) - Math.abs(b.t - y.t))[0]; if (z && z.d === 'deg' && Math.abs(z.t - y.t) < 2.2) { y.d = 'bul'; y.okunan = null; } }
  return { sr, kay: PR[0].k, parca: PR, yazi, ham: Y, kare: K.sort((a, b) => a.i - b.i), hane: S.yazi.reduce((a, y) => a + y.hane.length, 0) };
};
D.ESIK_KARE = 1.2;
D.gorsel = (v, y, t) => { const [x0, y0, w, h] = D.kutu(y.iz, t), VW = v.videoWidth || v.width, VH = v.videoHeight || v.height, mx = y.mx || 6, my = 5, ux = w * VW / (y.en - 2 * mx), uy = h * VH / (y.boy - 2 * my), r = 1.5, [c, k] = tuval(Math.round(y.en * r), Math.round(y.boy * r)); k.imageSmoothingQuality = 'high'; k.drawImage(v, x0 * VW - mx * ux, y0 * VH - my * uy, y.en * ux, y.boy * uy, 0, 0, c.width, c.height); return c; };
kok.DENETCI = D;
})(typeof self !== 'undefined' ? self : this);
