/* lab_film_v1.js -- Dogrulanmis Film sayfasi: oynatici, fis, kopya denetimi, sahteci, kendi filmine makbuz.
   (c) 2026 Mehmet Akif Oltulu. PolyForm Noncommercial 1.0.0. */
'use strict';
const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)], F = window.FILM, D = window.DENETCI, C = window.CEKIM;
let dil = 'en'; try { dil = localStorage.getItem('mao-lang') === 'tr' ? 'tr' : 'en'; } catch (_) {}
const L = () => window.METIN[dil], doldur = (s, o) => s.replace(/\{(\w+)\}/g, (a, k) => o[k] === undefined ? a : o[k]);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const an = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0'), anO = t => { t = Math.round(t * 10) / 10; return Math.floor(t / 60) + ':' + String(Math.floor(t % 60 + 1e-9)).padStart(2, '0') + (dil === 'tr' ? ',' : '.') + Math.round(t * 10 - Math.floor(t + 1e-9) * 10); }, ond = (x, n = 1) => x.toLocaleString(dil === 'tr' ? 'tr-TR' : 'en-US', { minimumFractionDigits: n, maximumFractionDigits: n }), binlik = x => x.toLocaleString(dil === 'tr' ? 'tr-TR' : 'en-US'), sin = (a, b, x) => Math.min(b, Math.max(a, x)), yum = x => { x = sin(0, 1, x); return x * x * (3 - 2 * x); };
const us = x => { const [m, e] = x.toExponential(1).split('e'); return m + '·10<sup>−' + String(Math.abs(+e)) + '</sup>'; };
const TUT = '<svg class="mk" viewBox="0 0 15 13" aria-hidden="true"><path d="M1.5 7l4 4L13.5 1.5"/></svg>', DUS = '<svg class="mk" viewBox="0 0 15 13" aria-hidden="true"><path d="M2 1.5l11 10M13 1.5L2 11.5"/></svg>';
const film = $('#film'), DAR = matchMedia('(max-width:900px)');
let MB = null, VERI = null, SONUC = {}, surum = DAR.matches ? '4x5' : '16x9', basladi = false, gosterT = 60.1, isaretli = true, AKTIF = null;

/* ---------- oynatici ---------- */
const KAYNAK = { '16x9': ['kriter_16x9.mp4', 'poster_16x9.jpg'], '4x5': ['kriter_4x5.mp4', 'poster_4x5.jpg'] };
function filmKur() { $('#ekran').classList.toggle('dik', surum === '4x5'); film.poster = KAYNAK[surum][1]; film.src = KAYNAK[surum][0]; }
const simdi = () => basladi ? film.currentTime : gosterT;
function oynat() { if (!basladi) { basladi = true; fisTemizle(); film.currentTime = 0; } else if (film.ended || film.currentTime >= film.duration - 0.05) film.currentTime = 0; const p = film.play(); if (p) p.catch(() => {}); }
function git(t, kaydir) { basladi = true; film.pause(); $('#perdeoynat').hidden = true; film.currentTime = t + 0.001; bosCiz(t); if (kaydir && DAR.matches) $('.perde').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
function dugmeler() { const o = !film.paused && !film.ended; $('#oynat').textContent = o ? L().duraklat : film.ended ? L().bastan : L().oynat; $('#perdeoynat').hidden = basladi && !film.ended; $('#perdeoynat b').textContent = film.ended ? L().bastan : L().oynat; }
$('#oynat').onclick = () => film.paused || film.ended ? oynat() : film.pause(); $('#perdeoynat').onclick = oynat; film.onclick = () => basladi && (film.paused ? oynat() : film.pause());
$('#ses').onclick = () => { film.muted = !film.muted; $('#ses').setAttribute('aria-pressed', !film.muted); };
$('#isaret').onclick = () => { isaretli = !isaretli; $('#isaret').setAttribute('aria-pressed', isaretli); bosCiz(simdi()); };
$('#kafa').oninput = e => { const o = !film.paused; basladi = true; $('#perdeoynat').hidden = true; film.currentTime = +e.target.value; bosCiz(+e.target.value); if (!o) film.pause(); };
for (const o of ['play', 'pause', 'ended']) film.addEventListener(o, () => { dugmeler(); if (o === 'play') dongu(); });
film.addEventListener('seeked', () => { bosCiz(film.currentTime); yakindakiler(film.currentTime); });
let donuyor = false; function dongu() { if (donuyor) return; donuyor = true; const k = () => { bosCiz(film.currentTime); gecenler(film.currentTime); if (!film.paused && !film.ended) requestAnimationFrame(k); else donuyor = false; }; requestAnimationFrame(k); }
function kafaYaz(t) { const p = sin(0, 100, t / 84 * 100); $('#gecen').style.width = p + '%'; $('#bas').style.left = p + '%'; const s = an(t) + ' / 1:24'; if ($('#zaman').textContent !== s) $('#zaman').textContent = s; if (document.activeElement !== $('#kafa')) $('#kafa').value = t; $('#kafa').setAttribute('aria-valuetext', an(t)); }
function bosCiz(t) { kafaYaz(basladi ? t : 0); isaretCiz(t); }

/* ---------- filmin ustundeki isaretler ---------- */
const ALAN = { '16x9': { merdiven: [300, 288, 1620, 777], egri: [250, 198, 1680, 792] }, '4x5': { merdiven: [160, 205, 990, 1010], egri: [110, 190, 990, 960] } }, GORUN = { merdiven: [21.6, 30.4], egri: [50.2, 58.4] };
function yerler(t) {
  if (!MB) return []; const S = MB.surum[surum], R = [];
  for (const e of MB.sayilar) {
    if (GORUN[e.id]) { const [a, b] = GORUN[e.id]; if (t >= a && t <= b) { const q = ALAN[surum][e.id]; R.push([e, q[0] / S.en, q[1] / S.boy, (q[2] - q[0]) / S.en, (q[3] - q[1]) / S.boy]); } continue; }
    if (e.iz) { const z = e.iz[surum]; if (t >= z[0][0] && t <= z[z.length - 1][0]) R.push([e, ...D.kutu(z, t)]); continue; }
    const y = e.yer[surum]; if (!y) continue; const s = S.yazi[y[0]]; if (t < s.g[0] || t > s.g[1]) continue; const [x, yy, w, h] = D.kutu(s.iz, t); R.push([e, x + y[1] * w, yy, (y[2] - y[1]) * w, h]);
  }
  return R;
}
function isaretCiz(t) {
  const g = $('#isaretler'); if (!isaretli || !MB) { g.innerHTML = ''; return; }
  const K = $('#ekran').getBoundingClientRect(), px = 1000 / Math.max(1, K.width), py = 1000 / Math.max(1, K.height), pay = 4; let d = '';
  for (const [, x, y, w, h] of yerler(t)) { const a = x * 1000 - 2 * px, b = y * 1000 - pay * py, c = (x + w) * 1000 + 2 * px, e = (y + h) * 1000 + pay * py, u = Math.min(11 * px, (c - a) / 3), v = Math.min(11 * py, (e - b) / 3); d += `M${a} ${b + v}V${b}H${a + u}M${c - u} ${b}H${c}V${b + v}M${c} ${e - v}V${e}H${c - u}M${a + u} ${e}H${a}V${e - v}`; }
  g.innerHTML = (d ? `<path class="bak" d="${d}"/>` : '') + (t > 59.5 && t < 62.45 && SONUC.egri ? `<path class="egr" d="${egriYolu(t)}"/>` : '');
}
function egriYolu(t) {                                                 // tarayicinin az once hesapladigi egri, filmin egrisinin ustune
  const S = MB.surum[surum], [x0, y1, x1, y0] = ALAN[surum].egri, k = 1 + 0.02 * yum((t - 49) / 14), son = 2.6 + 13.4 * yum((t - 59.5) / 1.3), r = SONUC.egri.r; let d = '';
  for (let i = 96; i < r.length; i++) { const l = 2 + 0.02 * (i - 96); if (l < 2.6) continue; if (l > son) break; const X = x0 + (l - 2.6) / 13.8 * (x1 - x0), Y = y0 - (r[i] + 0.014) / 0.126 * (y0 - y1); d += (d ? 'L' : 'M') + ((0.5 + (X / S.en - 0.5) * k) * 1000).toFixed(1) + ' ' + ((0.5 + (Y / S.boy - 0.5) * k) * 1000).toFixed(1); }
  return d || 'M0 0';
}

/* ---------- fis ---------- */
const basili = new Set();
function sonucu(e) {
  const s = L().sn, R = SONUC, id = e.id, r = R[id], h = (k, o) => doldur(s[k], o || {});
  if (id === 'yil') return { ok: true, h: h('yil') }; if (id === 'kriter') return { ok: true, h: h('kriter') }; if (id === 'pencere') return { ciz: true, h: h('pencere') };
  if (id === 'doi') return { ok: true, h: R.doi ? (R.doi.t ? doldur(s.doiTuttu, { t: esc(R.doi.t) }) : R.doi.yok ? h('doi') + '<br>' + s.doiYok : esc(s.doiSor)) : h('doi') + `<br><button class="ince" id="doisor">${esc(s.doiBtn)}</button>` };
  if (!r) return { h: '…' };
  if (id === 'yarim') return { ok: r.ok, h: h('yarim') }; if (id.startsWith('sifir')) return { ok: r.ok, h: h('sifir', { v: r.s }) };
  switch (id) {
    case 'sayac': return { ok: r.ok, h: h('sayac', { v: r.n, u: r.u.toFixed(1), k: r.kare }) }; case 'merdiven': return { ok: r.ok, h: h('merdiven', { v: r.n }) }; case 'aralik': return { ok: r.ok, h: h('aralik', r) }; case 'nokta': return { ok: r.ok, h: h('nokta', { v: r.n }) };
    case 'egri': return { ok: r.ok, h: h('egri', { p: binlik(r.asal), f: us(r.fark) }) }; case 'min': case 'minL': return { ok: r.ok, h: h(id, { v: r.s }) }; case 'hepsi': return { ok: r.ok, h: h('hepsi', { v: r.n, n: r.top }) };
    case 'fark': return { ok: r.ok, h: h('fark', { v: r.f.toExponential(2).replace('e-', '·10<sup>−') + '</sup>' }) }; case 'lean': return { ok: r.ok, h: h('lean', r) };
  } return { h: '' };
}
const ekranda = e => e.id === 'fark' ? '4.32·10<sup>−12</sup>' : esc(e.ekran);
function satirIci(e) { const s = sonucu(e), i = s.ciz ? `<span>${esc(L().f_cizimk)}</span>` : s.ok === undefined ? '' : s.ok ? TUT : DUS; return `<button class="git"><span>${an(e.an)}</span><span class="s">${ekranda(e)}</span>${i}</button><p>${esc(e.ne[dil])}</p><p class="so">${s.h}</p>`; }
function satirYaz(e, li) { li.innerHTML = satirIci(e); li.classList.toggle('dus', sonucu(e).ok === false); li.querySelector('.git').onclick = () => git(e.an, true); const b = li.querySelector('#doisor'); if (b) b.onclick = doiSor; }
function bas(e) {
  if (basili.has(e.id)) return; basili.add(e.id); const li = document.createElement('li'); li.dataset.id = e.id; li.dataset.an = e.an; satirYaz(e, li); li.className = (li.className + ' yeni').trim();
  const ol = $('#satirlar'), sira = MB.sayilar.findIndex(x => x.id === e.id), sonra = [...ol.children].find(x => MB.sayilar.findIndex(y => y.id === x.dataset.id) > sira); ol.insertBefore(li, sonra || null);
  if (basili.size === MB.sayilar.length) toplam(); if (!sonra) $('#rulo').scrollTop = 1e6;
}
function fisTemizle() { basili.clear(); $('#satirlar').innerHTML = ''; $('#toplam').hidden = true; $('#hepsi').hidden = false; }
function gecenler(t) { if (MB) for (const e of MB.sayilar) if (e.an <= t + 0.05 && e.an > t - 1.2) bas(e); }
function yakindakiler(t) { if (MB && basladi) for (const [e] of yerler(t)) if (Math.abs(e.an - t) < 1.2) bas(e); }
function toplam() {
  const S = MB.sayilar, s = k => S.filter(e => k.includes(e.tur)).length, dus = S.filter(e => sonucu(e).ok === false).length, k = MB.surum[surum].kopya.find(x => x.tur === 'web') || MB.surum[surum].kopya[0];
  $('#toplam').innerHTML = `<hr><dl><dt>${esc(L().f_say)}</dt><dd>${S.length}</dd><dt>${esc(L().f_hesap)}</dt><dd>${s(['hesap'])}</dd><dt>${esc(L().f_kayit)}</dt><dd>${s(['kayit'])}</dd><dt>${esc(L().f_kaynak)}</dt><dd>${s(['belge', 'teorem'])}</dd><dt>${esc(L().f_cizim)}</dt><dd>${s(['cizim'])}</dd></dl><dl style="margin-top:9px"><dt>${esc(L().f_eksen)}</dt><dd>${MB.surum[surum].yazi.filter(y => y.eksen).length}</dd>${dus ? `<dt class="uy">${esc(L().f_dustu)}</dt><dd class="uy">${dus}</dd>` : ''}</dl>` + (SONUC.bitti ? `<p>${esc(doldur(L().f_kapat, { s: ond(SONUC.bitti.ms / 1000) }))}</p>` : '') + (k ? `<hr><p>${esc(L().f_iz)}</p><p class="iz">${esc(k.v.kok)}</p>` : '');
  $('#toplam').hidden = false; $('#hepsi').hidden = true; $('#rulo').scrollTop = 1e6;
}
function fisYenile() { for (const li of $('#satirlar').children) satirYaz(MB.sayilar.find(e => e.id === li.dataset.id), li); if (!$('#toplam').hidden) toplam(); }
$('#hepsi').onclick = () => { if (MB) MB.sayilar.forEach((e, i) => setTimeout(() => bas(e), matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 45 * i)); };
async function doiSor() {
  SONUC.doi = {}; fisYenile();
  try { const r = await fetch('https://api.datacite.org/dois/10.5281/zenodo.25797181'), j = await r.json(), a = j.data.attributes; SONUC.doi = { t: a.titles[0].title + ', ' + a.creators[0].name + ', ' + a.publicationYear }; } catch (_) { SONUC.doi = { yok: true }; }
  fisYenile();
}
function cubukKur() { $$('.im').forEach(x => x.remove()); const g = {}; for (const e of MB.sayilar) (g[e.an] = g[e.an] || []).push(e); for (const [t, E] of Object.entries(g)) { const b = document.createElement('button'); b.className = 'im'; b.style.left = t / 84 * 100 + '%'; const ad = E.map(e => e.ekran).join(', '); b.title = an(+t) + '  ' + ad; b.setAttribute('aria-label', L().sayiCubugu + ': ' + ad); b.onclick = () => git(+t); $('#cubuk').append(b); } }

/* videoyu olcum icin ac. iPhone ve iPad kareyi ancak bir kez oynatilinca cozer: sessiz oynatilip hemen durdurulur */
const videoAc = src => new Promise((ol, ret) => {
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; const z = setTimeout(() => ret('ACILMADI'), 45000);
  v.onloadeddata = () => { clearTimeout(z); if (v.videoWidth) ol(v); else ret('GORUNTUYOK'); }; v.onerror = () => { clearTimeout(z); ret('ACILMADI'); };
  v.onloadedmetadata = () => setTimeout(() => { if (v.readyState < 2) { const p = v.play(); if (p) p.then(() => v.pause()).catch(() => {}); } }, 1500); v.src = src; v.load();
});

/* ---------- kopya denetimi ---------- */
let IS = 0; const cizgi = x => $('#cizgi').style.width = 100 * sin(0, 1, x) + '%', durum = (k, o) => { $('#durum').hidden = false; $('#durumyazi').textContent = doldur(L()[k], o || {}); };
const hukumAc = (sinif, h, p, ek) => { $('#durum').hidden = true; const q = $('#hukum'); q.className = 'hkm ' + sinif; q.innerHTML = `<h3>${esc(h)}</h3>` + p.filter(Boolean).map(x => `<p>${x}</p>`).join('') + (ek || ''); q.hidden = false; };
const hata = h => { if (h === 'BIRAK') return; const k = 'h_' + h; hukumAc('deg', L()[k] || doldur(L().h_X, { e: String(h && h.message || h).slice(0, 120) }), []); };
const kopyalar = M => M.surum ? Object.entries(M.surum).map(([sr, S]) => [sr, S.kopya || []]) : [['film', M.kopya || []]], bilinen = (M, oz) => { for (const [sr, L_] of kopyalar(M)) for (const k of L_) if (k.v.kok === oz.v.kok) return { sr, k, ses: !!(k.a && oz.a && k.a.kok === oz.a.kok) || (!k.a && !oz.a) }; return null; };
let SONHUKUM = null;
async function denetleDosya(blob, ad) {
  const is = ++IS, M = AKTIF; let url = null; $('#hukum').hidden = true; cizgi(0); durum('a_ozet'); SONHUKUM = null;
  try {
    let oz = null; try { oz = await F.filmOzeti(blob, x => is === IS && cizgi(0.3 * x)); } catch (h) { if (h === 'EKSIK') throw h; }
    if (is !== IS) return;
    if (oz) { const b = bilinen(M, oz); if (b) { SONHUKUM = { tur: 'ayni', b, oz, boy: blob.size, ad }; return hukumYaz(); } }
    durum('a_ac'); url = URL.createObjectURL(blob); const v = await videoAc(url); if (is !== IS) return; if (!M.surum) { await cekimDenetle(v, blob, ad, is, M, oz); return; }
    const sr = D.surumBul(M, v.videoWidth, v.videoHeight);
    if (!sr) { SONHUKUM = { tur: 'oran', w: v.videoWidth, hh: v.videoHeight, ad }; return hukumYaz(); }
    const S = await D.hazirla(M, sr), parca = S.serit ? await D.hizala(v, S, x => { if (is !== IS) return; durum('a_kay'); cizgi(0.3 + 0.2 * x); }) : [{ a: 0, b: 1e9, k: 0 }]; if (is !== IS) return;
    if (!parca) { const en = Math.ceil(4 * (S.serit.t[1] - S.serit.t[0])); SONHUKUM = { tur: v.duration < en ? 'kisa' : 'baska', s: en, ad }; return hukumYaz(); }
    const r = await D.denetle(v, M, sr, { parca, ilerle: (i, n) => { if (is !== IS) return; cizgi(0.35 + 0.65 * i / n); durum('a_kare', { i, n }); } }); if (is !== IS) return;
    SONHUKUM = { tur: 'olcum', r, sure: v.duration, w: v.videoWidth, hh: v.videoHeight, oz: oz && { v: oz.v.kok, a: oz.a && oz.a.kok }, boy: blob.size, ad, sr }; hukumYaz();
  } catch (h) { if (is === IS) hata(typeof h === 'string' ? h : h && h.name === 'NotReadableError' ? 'EKSIK' : h); } finally { if (url) setTimeout(() => URL.revokeObjectURL(url), 1000); }
}
/* film makbuzu (film-makbuzu/2) ile denetim: olcum cekim_film_v1.js icinde, burada yalniz soylenir */
async function cekimDenetle(v, blob, ad, is, M, oz) {
  if (v.duration < 2 && v.duration < 0.6 * M.film.sure) { SONHUKUM = { tur: 'kisa', s: 2, ad }; return hukumYaz(); }
  const adlar = { kay: 'a_kay', kare: 'a_kare', kutu: 'a_kutu', ses: 'a_ses' }, r = await C.olc(v, blob, M, { ilerle: (k, i, n) => { if (is !== IS) throw 'BIRAK'; cizgi(k === 'kay' ? 0.3 + 0.2 * (i || 0) : k === 'kare' ? 0.5 + 0.42 * i / n : 0.95); durum(adlar[k], { i, n }); } }); if (is !== IS) return;
  if (r.tur === 'oran') { SONHUKUM = { tur: 'oran', w: v.videoWidth, hh: v.videoHeight, ad }; return hukumYaz(); }
  if (r.tur === 'baska') { SONHUKUM = { tur: 'baska', film: true, ad }; return hukumYaz(); }
  const B_ = C.bulgular(r, M); { const k = r.yer && r.kare.filter(k => k.f && k.d === 'tut').sort((a, b) => b.f.std - a.f.std)[0]; if (k) for (const b of B_) if (b.k === 'kirpik' || b.k === 'yakin') b.im = { i: k.i, z: k.z, kutu: [r.yer.x, r.yer.y, r.yer.w, r.yer.h] }; }      // kirpilmis kopyada: filmin karesinin neresi kalmis
  for (const b of B_.filter(b => b.im).slice(0, 24)) { await D.git(v, b.im.z); await D.git(v, b.im.z); if (is !== IS) return; const G = (r.yer && r.yer.K) || v.kirp || { x: 0, y: 0, w: v.videoWidth, h: v.videoHeight }, w = 384, [c, k] = D.tuval(w, Math.round(w * M.film.boy / M.film.en)); k.imageSmoothingQuality = 'high'; k.fillStyle = '#1b1a17'; k.fillRect(0, 0, c.width, c.height); k.drawImage(v, G.x, G.y, G.w, G.h, 0, 0, c.width, c.height); b.ck = c; }
  const im = await createImageBitmap(new Blob([C.cozB64(M.kare.im)])); for (const b of B_) if (b.im) { const q = M.kare, [c, k] = D.tuval(3 * q.en, 3 * q.boy); k.imageSmoothingQuality = 'high'; if (r.ayna) { k.translate(c.width, 0); k.scale(-1, 1); } k.drawImage(im, (b.im.i % q.sutun) * q.en, Math.floor(b.im.i / q.sutun) * q.boy, q.en, q.boy, 0, 0, c.width, c.height); b.cm = c; }
  SONHUKUM = { tur: 'cekim', r, B: B_, sure: v.duration, w: v.videoWidth, hh: v.videoHeight, oz: oz && { v: oz.v.kok, a: oz.a && oz.a.kok }, boy: blob.size, ad, M }; hukumYaz();
}
const ciftKare = (sol, sag, kutu, en, boy) => { const e = document.createElement('div'); e.className = 'ikili'; for (const [c, ad] of [[sol, L().r_makbuz], [sag, L().r_kopya]]) { const f = document.createElement('figure'), g = document.createElement('div'); g.className = 'kb'; g.style.aspectRatio = en + '/' + boy; if (c) g.append(c); if (kutu) { const i = document.createElement('i'), y = x => Math.max(0, x) * 100 + '%'; i.style.cssText = `left:${y(kutu[0])};top:${y(kutu[1])};width:${Math.min(1 - Math.max(0, kutu[0]), kutu[2]) * 100}%;height:${Math.min(1 - Math.max(0, kutu[1]), kutu[3]) * 100}%;bottom:auto`; g.append(i); } const a = document.createElement('figcaption'); a.textContent = ad; f.append(g, a); e.append(f); } return e; };
function bulguYazisi(b, H) { const T = L(), M = H.M, y = M.sayilar.find(e => e.kutu === b.i), o = { a: b.a !== undefined ? anO(b.a) : '', b: b.b !== undefined ? anO(b.b) : '', s: b.s !== undefined ? ond(Math.abs(b.s)) : '', p: b.h ? ond(Math.abs(b.h - 1) * 100, Math.abs(b.h - 1) < 0.095 ? 1 : 0) : b.z ? ond((b.z - 1) * 100, 0) : b.y ? ond(b.y * 100, 0) : '', m: y ? y.ekran : '', n: b.n, t: b.m }; return doldur(T['i_' + b.k + (b.zayif ? 'Z' : b.k === 'hiz' && b.h < 1 ? 'Y' : b.k === 'sesKay' && b.s < 0 ? 'O' : '')] || b.k, o); }
function cekimYaz(H, hepsi) {
  const T = L(), { r, B: B_, M } = H, deg = B_.filter(b => b.deg), kesin = deg.filter(b => !b.zayif), bak = deg.length > 0 && !kesin.length, par = B_.some(b => b.k === 'bas' || b.k === 'son'), O = r.kare.filter(k => k.d !== 'yok'), tut = O.filter(k => k.d === 'tut').length, KU = r.kutu.filter(u => u.d !== 'yok'), S = r.ses, sesOk = S && S.R && S.R.some(x => !x.sessiz) && !B_.some(b => b.k.startsWith('ses')), p = [];
  p.push(esc([doldur(T.c_kare, { n: O.length, t: tut, a: ond(r.adim) }), KU.length ? doldur(T.c_kutu, { n: KU.length, t: KU.filter(u => u.d === 'tut').length }) : '', sesOk ? T.c_ses : !M.ses ? T.c_sesM : ''].filter(Boolean).join(' '))); p.push(esc(bak ? (deg.every(b => b.k.startsWith('ses')) ? T.c_bakS : T.c_bakA) : deg.length ? '' : doldur(T.c_sinir, { a: ond(r.adim) })));
  hukumAc(kesin.length ? 'deg' : bak ? 'bak' : '', kesin.length ? T.c_deg : bak ? (par ? T.c_bakP : T.c_bak) : par ? T.c_parca : T.c_ayni, p, `<ul class="bulgu"></ul>` + (KU.length ? `<div class="cift" id="ckutu"><div class="bs">&nbsp;</div><div class="bs">${esc(T.r_makbuz)}</div><div class="bs">${esc(T.r_kopya)}</div><div class="bs">&nbsp;</div></div>` : '') + `<p class="altbilgi" style="margin-top:28px">${esc(T.r_kareler)}</p><div class="film35 ${M.film.boy > M.film.en ? 'dik' : ''}${bak ? ' bak' : ''}" id="cserit" style="margin-top:8px"></div><div class="sira"><button class="dug" id="rindir">${esc(T.r_fis)}</button></div>`);
  const u = $('#hukum .bulgu'), sira = B_.slice().sort((a, b) => b.deg - a.deg || !!a.zayif - !!b.zayif || (a.t ?? -1) - (b.t ?? -1)), gos = hepsi ? sira : sira.slice(0, 12); u.hidden = !sira.length;
  for (const b of gos) { const li = document.createElement('li'); li.className = b.deg ? (b.zayif ? 'bak' : 'deg') : ''; const y = document.createElement('p'); y.textContent = bulguYazisi(b, H); li.append(y); if (b.im && b.cm) li.append(ciftKare(b.cm, b.ck, b.im.kutu, M.film.en, M.film.boy)); u.append(li); }
  if (sira.length > gos.length) { const li = document.createElement('li'), d = document.createElement('button'); d.className = 'dug'; d.textContent = doldur(T.c_hepsi, { n: sira.length }); d.onclick = () => cekimYaz(H, true); li.append(d); u.append(li); }
  if (KU.length) { const g = $('#ckutu'); for (const x of KU) { const k = M.kutu[x.i], y = M.sayilar.find(e => e.kutu === x.i), ek = (sn, ic) => { const e = document.createElement('div'); e.className = sn; if (ic instanceof Node) e.append(ic); else e.textContent = ic; g.append(e); return e; }, kb = c => { const a = document.createElement('div'); a.className = 'kb'; a.style.cssText = `width:${Math.round(k.en * 1.25)}px;aspect-ratio:${k.en}/${k.boy}`; a.append(c); return a; }, z = x.x, [c1, k1] = D.tuval(k.en, k.boy), [c2, k2] = D.tuval(k.en, k.boy), g1 = k1.createImageData(k.en, k.boy); k.gri[z.z].forEach((v, i) => { g1.data[4 * i] = g1.data[4 * i + 1] = g1.data[4 * i + 2] = v; g1.data[4 * i + 3] = 255; }); k1.putImageData(g1, 0, 0); k2.filter = 'grayscale(1)'; k2.drawImage(z.c, 3, 3, k.en, k.boy, 0, 0, k.en, k.boy); ek('z', an(z.an)); ek('kes', kb(c1)); const s = kb(c2); if (x.d === 'deg') { const i = document.createElement('i'); i.style.cssText = `left:${100 * z.m.x0 / k.en}%;width:${100 * (z.m.x1 - z.m.x0) / k.en}%`; s.append(i); } ek('kes', s); const zy = B_.some(b => b.k === 'kutu' && b.i === x.i && b.zayif); ek('d' + (zy ? ' bak' : x.d === 'deg' ? ' deg' : ''), (y ? '“' + y.ekran + '” ' : '') + (zy ? T.r_bakK : T['r_' + x.d])); } }
  { const q = M.kare, W = 96, h = $('#cserit'), yk = M.film.boy > M.film.en, w = yk ? 58 : W, b = Math.round(w * M.film.boy / M.film.en); if (H.serit) URL.revokeObjectURL(H.serit); H.serit = URL.createObjectURL(new Blob([C.cozB64(q.im)], { type: 'image/jpeg' })); for (const k of r.kare) { const e = document.createElement('span'); e.className = k.d === 'renk' ? 'deg' : k.d; e.title = anO(k.t); e.style.cssText = `width:${w}px;height:${b}px;background-image:url(${H.serit});background-size:${q.sutun * 100}% ${Math.ceil(q.t.length / q.sutun) * 100}%;background-position:${100 * (k.i % q.sutun) / Math.max(1, q.sutun - 1)}% ${100 * Math.floor(k.i / q.sutun) / Math.max(1, Math.ceil(q.t.length / q.sutun) - 1)}%`; h.append(e); } const ilk = h.querySelector('.deg'); if (ilk) h.scrollLeft = ilk.offsetLeft - h.offsetLeft - 60; }
  $('#rindir').onclick = () => indir('film_check.json', JSON.stringify({ bicim: 'film-denetimi/2', film: M.film, makbuz: M.muhur && M.muhur.ozet, tarih: new Date().toISOString(), dosya: { ad: H.ad, bayt: H.boy, en: H.w, boy: H.hh, goruntu: H.oz && H.oz.v, ses: H.oz && H.oz.a }, sonuc: kesin.length ? 'degisik' : bak ? 'bak' : par ? 'parca' : 'ayni', bulgu: B_.map(({ im, ck, cm, ...b }) => ({ ...b, yazi: bulguYazisi(b, H) })), kare: r.kare.map(k => ({ an: k.t, durum: k.d, fark: k.f && +k.f.en.toFixed(1) })) }, null, 1));
}
const sade = z => { z = z.replace(/[,;:…]$/, ''); const s = c => z.split(c).length, a = s('('), b = s(')'); return a > b && z[0] === '(' ? z.slice(1) : b > a && z.endsWith(')') ? z.slice(0, -1) : z; };          // "5.34)" -> "5.34", "cosh(u/2)," -> "cosh(u/2)"
const ayrilan = (a, b) => { const A = a.split(/\s+/), B = b.split(/\s+/); return A.length === B.length ? A.map((x, i) => [x, B[i]]).filter(([x, y]) => x !== y).map(([x, y]) => [x, y].map(sade)) : [[a, b]]; };
const usl = x => esc(x).replace(/^10−(\d+)$/, '10<sup>−$1</sup>');
function yaziSatiri(S, y) {
  const s = S.yazi[y.i], T = L(), kb = ic => `<div class="kes"><div class="kb" style="width:${Math.round(s.en * 1.25)}px;aspect-ratio:${s.en}/${s.boy}"${ic}</div></div>`, sol = s.akan && y.beklenen ? kb(`><span class="yz">${esc(y.beklenen)}</span>`) : kb(`><img alt="${esc(s.m)}" src="data:image/jpeg;base64,${s.im.replace(/[^A-Za-z0-9+/=]/g, '')}">`);
  const kir = y.d !== 'deg' ? '' : (y.hane.length ? y.hane.map(h => [h.x0, h.x1]) : y.r2 < 0.55 ? [[4, s.en - 4]] : [[y.yer, y.yer + 13]]).map(([a, b]) => `<i style="left:${100 * (a - 1) / s.en}%;width:${100 * (b - a + 2) / s.en}%"></i>`).join('');
  const d = y.d === 'tut' ? esc(T.r_tut) : y.d === 'bul' ? esc(T.r_bul) : y.okunan ? ayrilan(y.beklenen || s.m, y.okunan).map(([a, b]) => doldur(esc(T.r_oku), { a: usl(a), b: usl(b) })).join('<br>') : esc(T.r_deg);
  return `<div class="z">${an(y.t || s.t[0])}</div>${sol}${kb(` data-g="${y.i}">${kir}`)}<div class="d ${y.d === 'deg' ? 'deg' : ''}">${d}</div>`;
}
const disi_ = H => H.r.yazi.some(y => y.d === 'yok');
function hukumYaz(hepsi) {
  const H = SONHUKUM, T = L(); if (!H) return; const M = AKTIF; if (H.tur === 'cekim') return cekimYaz(H, hepsi);
  if (H.tur === 'ayni') {
    const { k, ses } = H.b, f = H.boy - k.bayt; if (k.tur === 'onceki') return hukumAc('deg', doldur(T.v_suru, { k: k.ad[dil] || k.ad }), []);
    return hukumAc('', T.v_ayni, [esc(doldur(T.v_ayniA, { v: binlik(H.oz.v.n), a: ses && H.oz.a ? doldur(T.v_ayniSes, { n: binlik(H.oz.a.n) }) : '', k: typeof k.ad === 'string' ? k.ad : k.ad[dil] })), !ses ? esc(T.v_sesF) : f ? esc(doldur(T.v_ayniKap, { b: binlik(Math.abs(f)), y: f > 0 ? T.v_fazla : T.v_eksik })) : esc(T.v_ayniKapYok)]);
  }
  if (H.tur === 'oran') return hukumAc('', T.v_oran, [esc(doldur(M.surum ? T.v_oranA : T.c_oranA, { ...H, l: M.surum ? Object.values(M.surum).map(S => S.en + ' × ' + S.boy).join(T.ve) : M.film.en + ' × ' + M.film.boy }))]); if (H.tur === 'baska') return hukumAc('deg', T.v_baska, [esc(H.film ? T.c_baskaA : T.v_baskaA)]); if (H.tur === 'kisa') return hukumAc('', T.v_kisa, [esc(doldur(T.v_kisaA, H))]);
  const S = M.surum[H.sr], Y = H.r.yazi.filter(y => y.d !== 'yok'), deg = Y.filter(y => y.d === 'deg'), bul = Y.filter(y => y.d === 'bul'), tut = Y.filter(y => y.d === 'tut'), kd = H.r.kare.filter(k => k.d === 'deg'), p = [];
  const bulE = bul.filter(y => S.yazi[y.i].eksen); let h, sinif = ''; if (deg.length) { h = T.v_deg; sinif = 'deg'; p.push(esc(doldur(T.v_degA, { n: deg.length, y: Y.length }))); } else if (bul.length > bulE.length) { h = T.v_bul; p.push(esc(doldur(T.v_bulA, { t: tut.length, y: Y.length, b: bul.length, w: H.w, hh: H.hh }))); } else { h = kd.length ? T.v_kare : disi_(H) ? T.v_parca : T.v_tut; const hn = tut.reduce((a, y) => a + S.yazi[y.i].hane.length, 0); p.push(esc(doldur(bulE.length ? T.v_tutE : hn ? T.v_tutA : T.v_tutK, { y: Y.length, t: tut.length, b: bulE.length, h: binlik(hn), w: H.w, hh: H.hh }))); }
  if (kd.length) p.push(esc(doldur(T.v_kareA, { n: kd.length, m: H.r.kare.length })));
  const PR = H.r.parca, k0 = PR[0].k, sonu = H.sure - PR[PR.length - 1].k, tam = M.film.sure, disi = H.r.yazi.length - Y.length;
  if (k0 > 0.15) p.push(esc(doldur(T.v_gecB, { s: ond(k0) }))); else if (k0 < -0.15) p.push(esc(doldur(T.v_eksikB, { s: ond(-k0) })));       // duragan bir bolumde kayma 0.1 sn'ye kadar belirsizdir (OLCUM_KAYDI): kucugu soylenmez
  for (let j = 1; j < PR.length; j++) { const f = PR[j].k - PR[j - 1].k; const u = PR[j - 1], w = PR[j]; p.push(esc(doldur(f < 0 ? (u.son ? T.v_kesikY : T.v_kesik) : T.v_ekli, { a: an((u.son || u.b) + 0.05), b: an((w.bas || w.a) + 0.05), s: ond(Math.abs(f)) }))); }
  if (disi) p.push(esc(doldur(sonu < tam - 1 || k0 < -1 ? T.v_disi : T.v_disiK, { a: an(Math.max(0, -k0)), b: an(Math.min(tam, sonu)), n: disi })));
  const once = [...deg, ...bul], gos = hepsi || !once.length ? [...once, ...tut].sort((a, b) => hepsi || !once.length ? a.t - b.t : 0) : once, ilk = !hepsi && !once.length ? sayiYazilari(M, H.sr, gos) : gos, q = S.serit;
  let ek = `<div class="cift"><div class="bs">&nbsp;</div><div class="bs">${esc(T.r_makbuz)}</div><div class="bs">${esc(T.r_kopya)}</div><div class="bs">&nbsp;</div>${ilk.map(y => yaziSatiri(S, y)).join('')}</div>` + (ilk.length < Y.length ? `<div class="sira"><button class="dug" id="rhepsi">${esc(doldur(T.r_hepsi, { n: Y.length }))}</button></div>` : '');
  if (q && H.r.kare.length) ek += `<p class="altbilgi" style="margin-top:28px">${esc(T.r_kareler)}</p><div class="film35 ${S.boy > S.en ? 'dik' : ''}" style="margin-top:8px">${H.r.kare.map(k => `<span class="${k.d}" title="${an(k.t)}" style="background-image:url(data:image/jpeg;base64,${q.im.replace(/[^A-Za-z0-9+/=]/g, '')});background-size:${q.sutun * 100}% ${Math.ceil(q.t.length / q.sutun) * 100}%;background-position:${100 * (k.i % q.sutun) / Math.max(1, q.sutun - 1)}% ${100 * Math.floor(k.i / q.sutun) / Math.max(1, Math.ceil(q.t.length / q.sutun) - 1)}%"></span>`).join('')}</div>`;
  ek += `<div class="sira"><button class="dug" id="rindir">${esc(T.r_fis)}</button></div>`; hukumAc(sinif, h, p, ek);
  for (const e of $$('#hukum [data-g]')) { const y = Y.find(z => z.i === +e.dataset.g); if (y && y.im) e.prepend(y.im); }
  if ($('#rhepsi')) $('#rhepsi').onclick = () => hukumYaz(true); $('#rindir').onclick = denetimIndir;
}
const sayiYazilari = (M, sr, G) => { const s = new Set(M.sayilar.map(e => e.yer && e.yer[sr] && e.yer[sr][0]).filter(x => x !== undefined && x !== null)); const g = G.filter(y => s.has(y.i)); return g.length ? g : G; };
const indir = (ad, metin) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([metin], { type: 'application/json' })); a.download = ad; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
function denetimIndir() { const H = SONHUKUM, S = AKTIF.surum[H.sr]; indir('film_check.json', JSON.stringify({ bicim: 'film-denetimi/1', film: AKTIF.film, makbuz: AKTIF.muhur && AKTIF.muhur.ozet, tarih: new Date().toISOString(), dosya: { ad: H.ad, bayt: H.boy, en: H.w, boy: H.hh, goruntu: H.oz && H.oz.v, ses: H.oz && H.oz.a }, parca: H.r.parca, yazi: H.r.yazi.map(y => ({ yazi: y.beklenen || S.yazi[y.i].m, an: y.t, durum: y.d, okunan: y.okunan, artik: y.en && +y.en.toFixed(4) })), kare: H.r.kare.map(k => ({ an: k.t, durum: k.d })) }, null, 1)); }
async function dosyaGeldi(f) { if (!f) return; if (/\.json$/i.test(f.name) || f.type === 'application/json') return makbuzYukle(f); return denetleDosya(f, f.name); }
$('#dosya').onchange = e => { dosyaGeldi(e.target.files[0]); e.target.value = ''; };
const B = $('#birak'); for (const o of ['dragenter', 'dragover']) addEventListener(o, e => { e.preventDefault(); B.classList.add('ust'); }); addEventListener('dragleave', e => { if (!e.relatedTarget) B.classList.remove('ust'); }); addEventListener('drop', e => { e.preventDefault(); B.classList.remove('ust'); const f = e.dataTransfer && e.dataTransfer.files[0]; if (f) { $('#denetle').scrollIntoView({ behavior: 'smooth' }); dosyaGeldi(f); } });
$('#ornek').onclick = async () => { bizimMakbuz(); $('#hukum').hidden = true; durum('a_ac'); cizgi(0.02); try { const r = await fetch('kriter_4x5_480.mp4'); if (!r.ok) throw 'ACILMADI'; denetleDosya(await r.blob(), 'kriter_4x5_480.mp4'); } catch (h) { hata('ACILMADI'); } };

/* ---------- baska bir filmin makbuzu ---------- */
const muhurle = async M => { const { muhur, ...G } = M; return F.sha256(JSON.stringify(G)); };
/* Yuklenen makbuz baskasinin dosyasidir: sayfaya giren her alanin turu ve boyu once denetlenir, metinler esc() ile yazilir */
const gecerliMakbuz = M => {
  const S = x => typeof x === 'number' && Number.isFinite(x), A = (x, n) => Array.isArray(x) && x.length <= n, SA = (x, n) => A(x, n) && x.every(S), T = x => x === undefined || x === null || typeof x === 'string' || (typeof x === 'object' && Object.values(x).every(z => z === null || typeof z === 'string' || S(z))), ic = (x, a, b) => S(x) && x >= a && x <= b;
  if (M && M.bicim === 'film-makbuzu/2') return gecerliCekim(M, { S, A, SA, T, ic }); if (!M || M.bicim !== 'film-makbuzu/1' || !M.film || !T(M.film.ad) || !T(M.film.yapan) || !ic(M.film.sure, 0, 1e6) || !M.surum || typeof M.surum !== 'object' || !A(M.sayilar, 5000)) return false;
  for (const V of Object.values(M.surum)) {
    if (!V || !ic(V.en, 2, 16384) || !ic(V.boy, 2, 16384) || !ic(V.fps, 1, 240) || !A(V.yazi, 5000)) return false;
    for (const y of V.yazi) if (!y || typeof y.m !== 'string' || typeof y.im !== 'string' || !ic(y.en, 13, 4000) || !ic(y.boy, 11, 1000) || !S(y.taban) || !(y.mx === undefined || ic(y.mx, 0, 64)) || !SA(y.t, 2) || !SA(y.g, 2) || !A(y.iz, 5000) || !y.iz.length || !y.iz.every(z => SA(z, 5) && z.length === 5) || !A(y.hane, 500) || !y.hane.every(h => Array.isArray(h) && S(h[0]) && S(h[1]) && typeof h[2] === 'string' && typeof h[3] === 'string' && M.kalip && M.kalip[h[3]] && (h[4] === undefined || S(h[4]))) || !(y.akan === undefined || (y.akan && S(y.akan.f0) && SA(y.akan.n, 1e5)))) return false;
    const q = V.serit; if (q && !(SA(q.t, 2000) && q.t.length && ic(q.en, 8, 1024) && ic(q.boy, 8, 1024) && ic(q.sutun, 1, 200) && typeof q.im === 'string' && (q.hiz === undefined || SA(q.hiz, 2000)))) return false;
    if (V.kopya !== undefined && !(A(V.kopya, 100) && V.kopya.every(k => k && S(k.bayt) && T(k.ad) && k.v && typeof k.v.kok === 'string'))) return false;
  }
  return M.sayilar.every(e => e && S(e.an) && typeof e.ekran === 'string' && T(e.ne) && T(e.kaynak));
};
const gecerliCekim = (M, { S, A, SA, T, ic }) => {
  const f = M.film, q = M.kare, s = M.ses, B64 = (x, n) => typeof x === 'string' && x.length <= n && /^[A-Za-z0-9+/]*={0,2}$/.test(x); if (!f || !T(f.ad) || !T(f.yapan) || !ic(f.sure, 0.1, 1e6) || !ic(f.en, 16, 16384) || !ic(f.boy, 16, 16384) || !q || !A(M.sayilar, 500) || !A(M.kutu, 500) || !A(M.kopya, 100)) return false;
  if (!SA(q.t, 2000) || q.t.length < 4 || !q.t.every((t, i) => t >= 0 && t <= f.sure + 1 && (!i || t > q.t[i - 1])) || !ic(q.en, 16, 256) || !ic(q.boy, 16, 512) || !ic(q.sutun, 1, 100) || !SA(q.hiz, 2000) || q.hiz.length !== q.t.length || !B64(q.im, 2e7)) return false;
  if (q.ek !== undefined && !(q.ek && SA(q.ek.i, 2000) && q.ek.i.length && q.ek.i.every((i, j) => Number.isInteger(i) && i >= 0 && i < q.t.length && (!j || i > q.ek.i[j - 1] || (i === q.ek.i[j - 1] && q.ek.d[j] > q.ek.d[j - 1]))) && SA(q.ek.d, 2000) && q.ek.d.length === q.ek.i.length && q.ek.d.every(x => x > 0 && x < 0.2) && B64(q.ek.im, 2e7))) return false;
  if (!M.kutu.every(k => k && SA(k.k, 4) && k.k.length === 4 && k.k.every(x => x >= 0 && x <= 1.0001) && ic(k.en, 13, 1500) && ic(k.boy, 11, 120) && SA(k.t, 24) && k.t.length && B64(k.im, 4e6) && (k.h === undefined || B64(k.h, 4e6)))) return false;
  if (!(s === null || s === undefined || s.buyuk === true || (ic(s.hop, 0.01, 1) && s.bant === 14 && ic(s.n, 1, 1e6) && B64(s.oz, 2e7) && Math.floor(s.oz.replace(/=+$/, '').length * 3 / 4) === s.n * 14))) return false;
  return M.kopya.every(k => k && S(k.bayt) && T(k.ad) && k.v && typeof k.v.kok === 'string') && M.sayilar.every(e => e && S(e.an) && typeof e.ekran === 'string' && T(e.ne) && T(e.kaynak) && ic(e.kutu, 0, M.kutu.length - 1));
};
async function makbuzYukle(f) {
  $('#durum').hidden = true; $('#hukum').hidden = true;
  try {
    const M = JSON.parse(await f.text()); if (!gecerliMakbuz(M)) throw 0; if (!M.muhur || M.muhur.ozet !== await muhurle(M)) return hata('MUHUR');
    AKTIF = M; makbuzAdi();
  } catch (_) { hata('MAKBUZ'); }
}
function makbuzAdi() { const p = $('#makbuzadi'), o = AKTIF && AKTIF !== MB; p.hidden = !o; if (o) { const a = AKTIF.film.ad; p.innerHTML = `<span style="margin-right:14px">${esc(doldur(L().baskaAd, { a: (typeof a === 'string' ? a : a[dil] || a.en) + (AKTIF.film.yapan ? ', ' + AKTIF.film.yapan : '') }))}</span>` + `<button class="dug" id="bizim">${esc(L().bizim)}</button><ul class="liste">` + AKTIF.sayilar.map(e => `<li><span>${an(e.an)}</span><span>${esc(e.ekran)}</span><small>${esc([typeof e.ne === 'string' ? e.ne : e.ne && e.ne[dil], typeof e.kaynak === 'string' ? e.kaynak : e.kaynak && e.kaynak.metin].filter(Boolean).join('. '))}</small></li>`).join('') + '</ul>'; $('#bizim').onclick = bizimMakbuz; } }
function bizimMakbuz() { AKTIF = MB; makbuzAdi(); $('#hukum').hidden = true; }
$('#baska').onclick = () => $('#baskaD').click(); $('#baskaD').onchange = e => { if (e.target.files[0]) makbuzYukle(e.target.files[0]); e.target.value = ''; };

/* ---------- sahteci ---------- */
const SID = ['min', 'minL', 'nokta', 'fark', 'lean', 'sifir1', 'pencere', 'yil', 'doi']; let sv = null, sKare = null, sId = 'min', sSec = null, sDeg = {}, sBoy = 0, sSr = null, sIs = 0;
const sYazi = () => { const e = MB.sayilar.find(x => x.id === sId), q = e.yer[sSr]; return { e, y: MB.surum[sSr].yazi[q[0]], q }; };
function sHaneler() { const { y, q } = sYazi(), m = y.mx || 6, g = y.en - 2 * m, a = m + q[1] * g - 1.5, b = m + q[2] * g + 1.5; return y.hane.map((h, i) => ({ h, i })).filter(({ h }) => h[0] >= a && h[1] <= b); }
async function sahteAc() {
  if (!MB) return; const is = ++sIs; if (!sv || sSr !== surum) { sSr = surum; sv = null; await D.hazirla(MB, sSr); const v = await videoAc(KAYNAK[sSr][0]); if (is !== sIs) return; sv = v; }
  const { e } = sYazi(); await D.git(sv, e.an + 1 / 60); if (is !== sIs) return; const [c, k] = D.tuval(sv.videoWidth, sv.videoHeight); k.drawImage(sv, 0, 0); sKare = c; sSec = null; sDeg = {}; sahteCiz();
}
function yer(y, t, W, H) { const [x, yy, w, h] = D.kutu(y.iz, t), m = y.mx || 6, ux = w * W / (y.en - 2 * m), uy = h * H / (y.boy - 10); return { X: v => x * W + (v - m) * ux, Y: v => yy * H + (v - 5) * uy, ux, uy, x: x * W, y: yy * H, w: w * W, h: h * H }; }
function sahteKare() {                                                // asil kare + kullanicinin yapistirdigi haneler
  const [c, k] = D.tuval(sKare.width, sKare.height); k.drawImage(sKare, 0, 0); const { e, y } = sYazi(), P = yer(y, e.an, c.width, c.height);
  for (const [i, d] of Object.entries(sDeg)) {
    const [x0, x1, , st] = y.hane[i], kucuk = st.endsWith('16'), px = 26 * (kucuk ? 0.62 : 1) * P.ux, tb = P.Y(y.taban - (kucuk ? 0.42 * 26 : 0)), X0 = P.X(x0), X1 = P.X(x1), ust = tb - px * 0.72, alt = tb + px * 0.06, q = k.getImageData(Math.floor(X0), Math.floor(ust), Math.max(1, Math.ceil(X1 - X0)), Math.max(1, Math.ceil(alt - ust))).data;
    const R = []; for (let j = 0; j < q.length; j += 4) R.push([q[j] * 0.299 + q[j + 1] * 0.587 + q[j + 2] * 0.114, j]); R.sort((a, b) => a[0] - b[0]); const ort = L_ => [0, 1, 2].map(z => Math.round(L_.reduce((a, r) => a + q[r[1] + z], 0) / L_.length)), zem = ort(R.slice(0, Math.max(1, R.length * 0.3 | 0))), yaz = ort(R.slice(-Math.max(1, R.length * 0.04 | 0)));
    k.fillStyle = `rgb(${zem})`; k.fillRect(X0 - 0.02 * px, ust - 0.03 * px, X1 - X0 + 0.04 * px, alt - ust + 0.05 * px); k.fillStyle = `rgb(${yaz})`; k.font = `${px}px "${st[0] === 'R' ? 'Film Baslik' : 'Film Roman'}"`; k.textBaseline = 'alphabetic'; k.fillText(d, X0, tb);
  }
  return c;
}
function sahteCiz() {
  const { e, y } = sYazi(), c = sahteKare(), P = yer(y, e.an, c.width, c.height), pay = 26 * P.ux * 0.95, R = { x: P.x - pay, y: P.y - pay, w: P.w + 2 * pay, h: P.h + 2 * pay }, t = $('#stuval'), W = Math.min(1600, Math.max(700, Math.round(R.w * 1.5))); t.width = W; t.height = Math.round(W * R.h / R.w); const k = t.getContext('2d'); k.imageSmoothingQuality = 'high'; k.fillStyle = '#000'; k.fillRect(0, 0, t.width, t.height); k.drawImage(c, R.x, R.y, R.w, R.h, 0, 0, t.width, t.height);
  $$('.hn').forEach(x => x.remove()); for (const { h, i } of sHaneler()) { const kucuk = h[3].endsWith('16'), px = 26 * (kucuk ? 0.62 : 1), tb = y.taban - (kucuk ? 0.42 * 26 : 0), b = document.createElement('button'); b.className = 'hn'; b.dataset.i = i; b.setAttribute('aria-pressed', sSec === i); b.setAttribute('aria-label', sDeg[i] || h[2]); const X = (P.X(h[0]) - R.x) / R.w, X1 = (P.X(h[1]) - R.x) / R.w, U = (P.Y(tb - px * 0.82) - R.y) / R.h, A = (P.Y(tb + px * 0.16) - R.y) / R.h; b.style.cssText = `left:${100 * X}%;width:${100 * (X1 - X)}%;top:${100 * U}%;height:${100 * (A - U)}%`; b.onclick = () => { sSec = i; sahteCiz(); $('#ssonuc').textContent = ''; }; $('#sahnecik').append(b); }
  sahteYazi();
}
function sahteYazi() {
  $('#ssayi').innerHTML = ''; for (const id of SID) { const e = MB.sayilar.find(x => x.id === id); if (!e || !e.yer[sSr || surum]) continue; const b = document.createElement('button'); b.innerHTML = '<span class="sayi">' + ekranda(e) + '</span>'; b.setAttribute('aria-pressed', id === sId); b.onclick = () => { sId = id; $('#ssonuc').textContent = ''; $('#ssonuc').className = 'sonuc'; sahteAc(); }; $('#ssayi').append(b); }
  const y = MB.surum[sSr || surum].yazi[MB.sayilar.find(x => x.id === sId).yer[sSr || surum][0]], esk = sSec === null ? null : y.hane[sSec][2]; $('#syeni').textContent = esk === null ? L().s_bos : doldur(L().s_yeni, { d: esk });
  $('#srakam').innerHTML = ''; for (let d = 0; d < 10; d++) { const b = document.createElement('button'); b.textContent = d; b.disabled = esk === null; b.setAttribute('aria-pressed', sSec !== null && (sDeg[sSec] || esk) === String(d)); b.onclick = () => { if (String(d) === esk) delete sDeg[sSec]; else sDeg[sSec] = String(d); $('#ssonuc').textContent = ''; sahteCiz(); }; $('#srakam').append(b); }
  $('#sboy').innerHTML = ''; const W = sKare ? sKare.width : MB.surum[sSr || surum].en; for (const b0 of [0, 2 / 3, 4 / 9, 1 / 3]) { const b = document.createElement('button'); b.textContent = doldur(L().s_sikA, { w: binlik(Math.round(W * (b0 || 1))) }); b.setAttribute('aria-pressed', sBoy === b0); b.onclick = () => { sBoy = b0; $('#ssonuc').textContent = ''; sahteYazi(); }; $('#sboy').append(b); }
  $('#sgeri').disabled = !Object.keys(sDeg).length;
}
async function sahteSor() {
  if (!sKare) return null; let c = sahteKare(); if (sBoy) { $('#ssonuc').className = 'sonuc'; $('#ssonuc').textContent = '…'; const [k, x] = D.tuval(Math.round(c.width * sBoy / 2) * 2, Math.round(c.height * sBoy / 2) * 2); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, k.width, k.height); const b = await new Promise(z => k.toBlob(z, 'image/jpeg', 0.7)); const im = await createImageBitmap(b); const [k2, x2] = D.tuval(k.width, k.height); x2.drawImage(im, 0, 0); c = k2; }
  const { e, y } = sYazi(), m = D.olc(y, D.kesit(c, y, e.an), MB.kalipHazir), h = D.hukum(m, y, D.olcek(y, e.an, c.width)), var_ = Object.keys(sDeg).length > 0, S = $('#ssonuc'); $$('.hn.yak').forEach(x => x.classList.remove('yak'));
  if (h.d === 'deg') { S.className = 'sonuc yak'; const f = h.okunan ? ayrilan(y.m, h.okunan) : []; S.textContent = f.length ? doldur(L().s_yakala, { a: f.map(x => x[0]).join(', '), b: f.map(x => x[1]).join(', ') }) : doldur(L().s_yakala, { a: e.ekran, b: '?' }); for (const q of h.hane) { const i = y.hane.findIndex(z => Math.abs(z[0] - q.x0) < 0.01), b = $(`.hn[data-i="${i}"]`); if (b) b.classList.add('yak'); } }
  else { S.className = 'sonuc' + (var_ ? ' yak' : ''); S.textContent = h.d === 'bul' ? doldur(L().v_bul, {}) : var_ ? L().s_kacti : doldur(L().s_temiz, { o: e.ekran }); }
  return { h, m };
}
$('#ssor').onclick = sahteSor; $('#sgeri').onclick = () => { sDeg = {}; sSec = null; $('#ssonuc').textContent = ''; sahteCiz(); };

/* ---------- kendi filmine makbuz ---------- */
const mf = $('#mfilm'), mk = $('#mkutu'); let mBlob = null, mUrl = null, mv = null, mSec = null, mBas = null, mL = [], mMB = null;
$('#mac').onclick = () => $('#mdosya').click();
$('#mdosya').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; if (mUrl) URL.revokeObjectURL(mUrl); mBlob = f; mUrl = URL.createObjectURL(f); mL = []; mSec = null; mMB = null; $('#mson').innerHTML = ''; mv = null; mf.src = mUrl; $('#makine').hidden = false; $('#mad').value = f.name.replace(/\.[^.]+$/, ''); mListe(); mCiz(); $('#muyari').textContent = ''; try { mv = await videoAc(mUrl); mListe(); } catch (h) { $('#muyari').textContent = L()['h_' + h] || String(h); } };
const mNok = e => { const r = mk.getBoundingClientRect(); return [sin(0, 1, (e.clientX - r.left) / r.width), sin(0, 1, (e.clientY - r.top) / r.height)]; };
mk.onpointerdown = e => { mf.pause(); mBas = mNok(e); mSec = null; mk.setPointerCapture(e.pointerId); }; mk.onpointermove = e => { if (!mBas) return; const p = mNok(e); mSec = [Math.min(p[0], mBas[0]), Math.min(p[1], mBas[1]), Math.abs(p[0] - mBas[0]), Math.abs(p[1] - mBas[1])]; mCiz(); }; mk.onpointerup = () => { mBas = null; if (mSec && (mSec[2] < 0.008 || mSec[3] < 0.008)) { mSec = null; if (mf.paused) mf.play().catch(() => {}); else mf.pause(); } mCiz(); };
function mCiz() { const r = mk.getBoundingClientRect(); mk.width = Math.max(1, r.width); mk.height = Math.max(1, r.height); const k = mk.getContext('2d'); k.clearRect(0, 0, mk.width, mk.height); const c = (b, d) => { k.strokeStyle = d; k.lineWidth = 2; k.strokeRect(b[0] * mk.width, b[1] * mk.height, b[2] * mk.width, b[3] * mk.height); }; for (const s of mL) if (mf.currentTime >= s.kutu.g[0] && mf.currentTime <= s.kutu.g[1]) c(s.kutu.k, '#ffcc78'); if (mSec) c(mSec, '#ffffff'); }
const mDugme = () => { $('#moynat').textContent = mf.paused ? L().m_oynat : L().duraklat; }, mSaat = () => { if (document.activeElement !== $('#mkafa') || !mf.paused) $('#mkafa').value = mf.currentTime; $('#mzaman').textContent = an(mf.currentTime) + ' / ' + an(mf.duration || 0); };
for (const o of ['timeupdate', 'seeked', 'loadeddata']) mf.addEventListener(o, () => { mCiz(); mSaat(); }); for (const o of ['play', 'pause', 'loadeddata']) mf.addEventListener(o, mDugme);
mf.addEventListener('loadedmetadata', () => { $('#mkafa').max = mf.duration; }); $('#mkafa').oninput = e => { mf.pause(); mf.currentTime = +e.target.value; }; $('#moynat').onclick = () => { if (mf.paused) mf.play().catch(() => {}); else mf.pause(); };
F.yuvarlama = (deger, ekran) => { const m = /[-−+]?\d+(?:[.,]\d+)?/.exec(String(ekran).replace(/\s/g, '')); if (!m) return null; const s = m[0].replace('−', '-').replace(',', '.'), v = String(deger).trim().replace('−', '-').replace(',', '.'); if (!/^[-+]?\d+(\.\d+)?([eE][-+]?\d+)?$/.test(v)) return { ok: false, s: m[0], v: deger }; const d = (s.split('.')[1] || '').length, f = +v; if (f.toFixed(d) === (+s).toFixed(d)) return { ok: true, tur: 'yuv', s: m[0], v }; if (v.startsWith(s) && d > 0) return { ok: true, tur: 'kes', s: m[0], v }; return { ok: false, s: m[0], v }; };
$('#mform').onsubmit = async e => {
  e.preventDefault(); const u = $('#muyari'), T = L(), say = $('#msayi').value.trim(), kay = $('#mkaynak').value.trim(), deg = $('#mdeger').value.trim(); u.className = 'altbilgi'; if (!mSec) { u.textContent = T.m_kutu; return; } if (!say) { u.textContent = T.m_eksik; return; }
  let yv = null; if (deg) { yv = F.yuvarlama(deg, say); if (!yv || !yv.ok) { u.className = 'altbilgi uy'; u.textContent = doldur(T.m_yuvD, { v: deg, s: say }); return; } }
  if (!mv) return; const kutu = mSec.map(x => +x.toFixed(5)), t0 = mf.currentTime, VW = mv.videoWidth, VH = mv.videoHeight; if (kutu[3] * VH < 8 || kutu[2] * VW < 6) { u.textContent = T.m_kucuk; return; }
  $('#mekle').disabled = true; u.textContent = T.m_ara; const olc = mv, nere = document.createElement('span'); nere.setAttribute('aria-hidden', 'true'); u.append(nere); const sayac = setInterval(() => { nere.textContent = ' ' + an(olc.currentTime); }, 200);      /* okunan an yazilir: film boyunca duran bir kutu yirmi saniye surer */
  try { const k = await C.kutuEkle(mv, kutu, t0); mL.push({ kutu: k, m: say, ne: $('#mne').value.trim(), kaynak: kay, deger: deg, yv, an: t0 }); mL.sort((p, q) => p.an - q.an); mSec = null; for (const q of ['#msayi', '#mne', '#mdeger']) $(q).value = ''; u.textContent = ''; mListe(); mCiz(); }
  catch (h) { u.className = 'altbilgi uy'; u.textContent = L()['h_' + h] || String(h); } finally { clearInterval(sayac); $('#mekle').disabled = false; }
};
function mListe() { const u = $('#mliste'); u.innerHTML = ''; if (!mL.length) u.innerHTML = `<li style="display:block">${esc(L().m_bos)}</li>`; mL.forEach((s, i) => { const li = document.createElement('li'); li.innerHTML = `<span>${an(s.an)}</span><span>${esc(s.m)}</span><button class="ince">${esc(L().m_sil)}</button><small>${esc([s.ne, s.kaynak, s.kutu.t.length === 1 ? L().m_tek : ''].filter(Boolean).join('. '))}${s.yv ? '<br>' + esc(doldur(s.yv.tur === 'yuv' ? L().m_yuv : L().m_yuvK, s.yv)) : ''}</small>`; li.querySelector('button').onclick = () => { mL.splice(i, 1); mListe(); mCiz(); }; const c = s.kutu.kes.cloneNode(); c.getContext('2d').drawImage(s.kutu.kes, 0, 0); li.append(c); u.append(li); }); $('#mkes').disabled = !mv; }
$('#mkes').onclick = async () => {
  if (!mv) return; const b = $('#mkes'), e = $('#mekle'), mv0 = mv, u = $('#mson'), yaz = m => { u.innerHTML = `<p class="altbilgi">${esc(m)}</p>`; }; b.disabled = e.disabled = true; yaz(L().a_ozet);
  try {
    const M = await C.kes(mv0, mBlob, mL, { ad: $('#mad').value.trim() || mBlob.name, yapan: $('#myapan').value.trim(), tarih: new Date().toISOString().slice(0, 10), dosya: mBlob.name }, (k, i, n) => yaz((k === 'kare' ? doldur(L().a_kare, { i: Math.ceil(i), n }) : k === 'ses' ? L().a_ses : L().a_ozet) + ' ' + L().a_sekme)); if (mv !== mv0) return;
    M.muhur = { alg: 'SHA-256', ozet: await muhurle(M) }; mMB = M; const q = M.kare.t; u.innerHTML = `<div class="hkm" style="margin-top:20px"><h3>${esc(L().m_hazir)}</h3><p>${esc(doldur(L().m_hazirA, { f: q.length, a: ond(q[1] - q[0]), n: mL.length, s: M.ses && M.ses.oz ? L().m_sesV : L().m_sesY }))}</p><div class="sira"><button class="dug dolu" id="mindir">${esc(L().m_indir)}</button><button class="dug" id="mdene">${esc(L().m_dene)}</button></div></div>`;
    $('#mindir').onclick = () => indir((M.film.ad.replace(/[^\p{L}\p{N}._ -]+/gu, '_').slice(0, 80) || 'film') + '_makbuz.json', JSON.stringify(M)); $('#mdene').onclick = () => { AKTIF = JSON.parse(JSON.stringify(M)); makbuzAdi(); $('#hukum').hidden = true; $('#denetle').scrollIntoView({ behavior: 'smooth' }); };
  } catch (h) { u.innerHTML = `<p class="altbilgi uy">${esc(L()['h_' + h] || h)}</p>`; } finally { b.disabled = !mv; e.disabled = false; }
};

/* ---------- dil ---------- */
function metinler() {
  document.documentElement.lang = dil; document.title = L().baslik + ' | Mehmet Akif Oltulu'; const p = SONUC.egri ? binlik(SONUC.egri.asal) : binlik(595341);
  for (const e of $$('[data-i]')) { const m = L()[e.dataset.i]; if (m !== undefined) e.innerHTML = doldur(m, { p }); } for (const e of $$('[data-iy]')) e.placeholder = L()[e.dataset.iy];
  $('#langBtn').textContent = dil === 'tr' ? 'English' : 'Türkçe'; $('#kafa').setAttribute('aria-label', L().yer); $('#ssayi').setAttribute('aria-label', L().s_sayi); $('#mkafa').setAttribute('aria-label', L().yer); dugmeler(); mDugme();
  if (MB) { fisYenile(); cubukKur(); makbuzAdi(); sahteYazi(); $('#ssonuc').textContent = ''; if (SONHUKUM && !$('#hukum').hidden) hukumYaz(); } mListe();
}
window.setLang = d => { dil = d === 'tr' ? 'tr' : 'en'; try { localStorage.setItem('mao-lang', dil); } catch (_) {} metinler(); };
$('#langBtn').onclick = () => window.setLang(dil === 'tr' ? 'en' : 'tr');

/* ---------- acilis ---------- */
filmKur(); metinler(); bosCiz(gosterT);
DAR.addEventListener('change', () => { const s = DAR.matches ? '4x5' : '16x9'; if (s !== surum && !basladi) { surum = s; filmKur(); bosCiz(simdi()); } }); addEventListener('resize', () => { bosCiz(simdi()); if (!$('#makine').hidden) mCiz(); });
(async () => {
  try { [MB, VERI] = await Promise.all(['veri/makbuz_film_v1.json', 'veri/veri_film_v1.json'].map(u => fetch(u).then(r => { if (!r.ok) throw Error(u + ' ' + r.status); return r.json(); }))); } catch (h) { $('#bekle').textContent = String(h.message || h); return; }
  AKTIF = MB; cubukKur(); bosCiz(simdi());
  try {
    const w = new Worker('isci_film_v1.js'); w.onmessage = ({ data }) => {
      SONUC[data.id] = data.v; const li = $(`#satirlar li[data-id="${data.id}"]`); if (li) satirYaz(MB.sayilar.find(e => e.id === data.id), li);
      if (data.id === 'min' && !basladi) bas(MB.sayilar.find(e => e.id === 'min')); if (data.id === 'egri') for (const e of $$('[data-i="n1a"]')) e.innerHTML = doldur(L().n1a, { p: binlik(data.v.asal) });
      if (data.id === 'bitti') { $('#bekle').hidden = true; w.terminate(); if (!$('#toplam').hidden) toplam(); }
    }; w.onerror = e => { $('#bekle').textContent = e.message || 'worker'; }; w.postMessage(VERI);
  } catch (h) { $('#bekle').textContent = String(h.message || h); }
  sahteYazi(); if ('IntersectionObserver' in window) { const g = new IntersectionObserver(x => { if (x.some(q => q.isIntersecting)) { g.disconnect(); $('#ssonuc').textContent = ''; sahteAc().catch(() => {}); } }, { rootMargin: '500px' }); g.observe($('#sahte')); } else sahteAc().catch(() => {});
})();
