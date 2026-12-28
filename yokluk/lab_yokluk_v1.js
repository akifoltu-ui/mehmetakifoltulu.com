/* lab_yokluk_v1.js — Yokluk İspatı Motoru laboratuvarı · Impossibility engine lab
 * Mehmet Akif Oltulu, 2026. Tüm hakları saklıdır. PolyForm Noncommercial 1.0.0
 * Sayfadaki her sayı ya veri/kesin_v1.json'dan ya da motorun tam ölçümünden gelir.
 * Canlı gösterge 64 bitliktir ve açıkça TAHMİN diye etiketlenir; makbuza asla girmez. */
'use strict';
(function () {
const $ = (s) => document.querySelector(s);
const MOT = globalThis.YoklukMotor, DEN = globalThis.YoklukDenetci, MET = globalThis.YoklukMetin;
const SURUM = 'lab_yokluk_v1.0';

let dil = (navigator.language || 'en').toLowerCase().startsWith('tr') ? 'tr' : 'en';
let veri = null, n = 12, nokta = [], tutulan = -1, sonMakbuz = null, isci = null, botKosuyor = false;
let deneme = 0, enYakin = Infinity;
const OLCEK = 1000000000n;           // noktalar 1e-9 ızgarasına oturur (tam kesir)

// ------------------------------------------------------------------ dil
function metin() { return MET.al(dil); }
function dilUygula() {
  const m = metin();
  document.documentElement.lang = dil;
  document.querySelectorAll('[data-m]').forEach((e) => { const k = e.getAttribute('data-m'); if (m[k] !== undefined) e.innerHTML = m[k]; });
  document.querySelectorAll('[data-tr]').forEach((e) => { e.textContent = dil === 'tr' ? e.getAttribute('data-tr') : e.getAttribute('data-en'); });
  $('#dil').textContent = dil === 'tr' ? 'EN' : 'TR';
  $('#surum-yazi').textContent = SURUM + ' · ' + MOT.SURUM + ' · ' + DEN.SURUM;
  yaz();
}

// ------------------------------------------------------------------ nokta <-> kesir
function izgara(v) { return BigInt(Math.round(v * Number(OLCEK))); }
/** noktayı 1e-9 ızgarasına oturtur ve |z|^2 >= 1'i TAM olarak sağlatır */
function kesreDonustur(p, sabitBir) {
  if (sabitBir) return { a: '1', b: '0' };
  let x = p.x, y = p.y;
  for (let tur = 0; tur < 40; tur++) {
    const A = izgara(x), B = izgara(y);
    if (A * A + B * B >= OLCEK * OLCEK) return { a: A + '/' + OLCEK, b: B + '/' + OLCEK };
    const r = Math.hypot(x, y) || 1e-12;
    const olc = (1 + 2e-9 * (tur + 1)) / r;
    x *= olc; y *= olc;
  }
  return { a: String(OLCEK) + '/' + OLCEK, b: '0' };     // son çare: z = 1
}
function dizilisKesir() { return nokta.map((p, j) => kesreDonustur(p, j === 0)); }

// ------------------------------------------------------------------ duvar kaydı
function duvarKaydi() {
  const d = veri.degerler.find((x) => x.n === n);
  return d ? { n, L: d.L, genislik_us: veri.aralik.genislik_us, kaynak: 'doi:' + veri.kaynak.makale_surum_doi } : null;
}
function duvarSayi() { const d = duvarKaydi(); return d ? parseFloat(d.L) : NaN; }

// ------------------------------------------------------------------ kurulum
function dizilisKur() {
  nokta = [{ x: 1, y: 0 }];
  for (let j = 1; j < n; j++) { const t = 2 * Math.PI * j / n; nokta.push({ x: Math.cos(t), y: Math.sin(t) }); }
  deneme = 0; enYakin = Infinity; sonMakbuz = null;
  $('#makbuz-alan').hidden = true;
  const di = $('#d-indir'), db = $('#d-boz');
  if (di) di.disabled = true; if (db) db.disabled = true;
  ciz(); yaz();
}

// ------------------------------------------------------------------ çizim
const T = () => $('#tuval');
let ORAN = 2.1;                               // görüntü yarıçapı (birim) — çember kareyi doldursun
function ekranaX(x) { const c = T(); return c.width / 2 + x * (c.width / 2) / ORAN; }
function ekranaY(y) { const c = T(); return c.height / 2 - y * (c.height / 2) / ORAN; }
function duzlemeX(px) { const c = T(); return (px - c.width / 2) * ORAN / (c.width / 2); }
function duzlemeY(py) { const c = T(); return (c.height / 2 - py) * ORAN / (c.height / 2); }

function ciz() {
  const c = T(), g = c.getContext('2d'), W = c.width, H = c.height;
  g.clearRect(0, 0, W, H);
  g.fillStyle = '#0b0e14'; g.fillRect(0, 0, W, H);

  // ızgara
  g.strokeStyle = 'rgba(240,179,90,.055)'; g.lineWidth = 1;
  for (let v = -2; v <= 2; v++) {
    g.beginPath(); g.moveTo(ekranaX(v), 0); g.lineTo(ekranaX(v), H); g.stroke();
    g.beginPath(); g.moveTo(0, ekranaY(v)); g.lineTo(W, ekranaY(v)); g.stroke();
  }
  // eksen
  g.strokeStyle = 'rgba(240,179,90,.14)';
  g.beginPath(); g.moveTo(0, ekranaY(0)); g.lineTo(W, ekranaY(0)); g.stroke();
  g.beginPath(); g.moveTo(ekranaX(0), 0); g.lineTo(ekranaX(0), H); g.stroke();

  // yasak bölge: birim çemberin İÇİ
  const r1 = (W / 2) / ORAN;
  g.save();
  g.beginPath(); g.arc(W / 2, H / 2, r1, 0, 2 * Math.PI);
  g.fillStyle = 'rgba(220,60,61,.10)'; g.fill();
  g.restore();
  g.beginPath(); g.arc(W / 2, H / 2, r1, 0, 2 * Math.PI);
  g.strokeStyle = 'rgba(220,60,61,.55)'; g.lineWidth = 2; g.stroke();

  // noktalar
  nokta.forEach((p, j) => {
    const px = ekranaX(p.x), py = ekranaY(p.y);
    const sabit = j === 0;
    g.beginPath(); g.arc(px, py, sabit ? 11 : 9, 0, 2 * Math.PI);
    g.fillStyle = sabit ? '#2ec4b6' : (j === tutulan ? '#ffd08a' : '#f0b35a');
    g.fill();
    if (sabit) { g.strokeStyle = 'rgba(46,196,182,.5)'; g.lineWidth = 3; g.beginPath(); g.arc(px, py, 17, 0, 2 * Math.PI); g.stroke(); }
  });
  // z_1 etiketi
  g.fillStyle = '#7f8fa1'; g.font = '300 20px JetBrains Mono, monospace';
  g.fillText('z₁ = 1', ekranaX(1) + 22, ekranaY(0) - 14);
}

// ------------------------------------------------------------------ canlı gösterge
function yaz() {
  const m = metin(), h = MOT.hizliF(nokta), D = duvarSayi();
  $('#k-duvar').textContent = isFinite(D) ? parseFloat(D).toFixed(12) : '—';
  $('#k-duvar-alt').textContent = 'n = ' + n;
  const oran = h.F / D;
  $('#k-oran').textContent = isFinite(oran) ? oran.toFixed(2) + '×' : '—';
  $('#k-oran-alt').textContent = 'n = ' + n;
  $('#y-F').textContent = h.F.toFixed(9);
  $('#y-k').textContent = 'k = ' + h.k;
  $('#y-deneme').textContent = deneme.toLocaleString(dil === 'tr' ? 'tr-TR' : 'en-US');
  $('#y-yakin').textContent = isFinite(enYakin) ? (enYakin / D).toFixed(3) + '×' : '—';
  // ölçek: log tabanlı, 1× solda 30× sağda
  const t = Math.max(0, Math.min(1, Math.log(Math.max(oran, 1)) / Math.log(30)));
  $('#olcek-i').style.width = (t * 100).toFixed(1) + '%';
  $('#ust-sag').textContent = 'n = ' + n + '   F ≈ ' + h.F.toFixed(6);
  // gorsel katmana haber ver (gorsel_yokluk_v1.js dinler; olcume etkisi yok)
  window.dispatchEvent(new CustomEvent('yokluk:guncelle', { detail: {
    n: n, F: h.F, k: h.k, duvar: D, oran: oran, deneme: deneme,
    enYakin: enYakin, enYakinOran: isFinite(enYakin) ? enYakin / D : NaN
  } }));
}

// ------------------------------------------------------------------ ölçüm + makbuz
let olcuyor = false;
async function olcVeMuhurle() {
  const m = metin(), dk = duvarKaydi();
  if (!dk || olcuyor) return;
  olcuyor = true;
  $('#d-olc').disabled = true;
  const d = dizilisKesir();
  const mk = await MOT.makbuzKur(d, dk);
  sonMakbuz = mk;
  const g = mk.govde;
  const F2 = g.olcum.F_kare;
  $('#m-F2').textContent = F2.length > 46 ? F2.slice(0, 46) + '…' : F2;
  $('#m-k').textContent = 'k = ' + g.olcum.en_buyuk_k;
  // oran: F/duvar — yalnız gösterim için kesirden ondalığa
  const par = F2.split('/');
  const f2 = Number(par[0]) / Number(par[1] || '1');
  $('#m-oran').textContent = isFinite(f2) ? (Math.sqrt(f2) / duvarSayi()).toFixed(4) + '×' : '—';
  const kutu = $('#m-karar');
  if (g.hukum.duvar_kirildi) { kutu.className = 'karar red'; kutu.textContent = m.duvar_kirildi; }
  else if (g.hukum.duvarin_ustunde_kesin) { kutu.className = 'karar ok'; kutu.textContent = m.duvarin_ustunde; }
  else { kutu.className = 'karar'; kutu.textContent = m.belirsiz; }
  $('#m-muhur').textContent = 'SHA-256 · ' + mk.muhur;
  $('#ihlal').hidden = g.hukum.kisit_saglandi;
  $('#makbuz-alan').hidden = false;
  $('#d-indir').disabled = false; $('#d-boz').disabled = false;
  $('#y-not').textContent = m.gosterge_olcum;
  deneme++;
  const h = MOT.hizliF(nokta);
  if (h.F < enYakin) enYakin = h.F;
  yaz();
  olcuyor = false; $('#d-olc').disabled = false;
}

function indir() {
  if (!sonMakbuz) return;
  const s = JSON.stringify(sonMakbuz, null, 1);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([s], { type: 'application/json' }));
  a.download = 'yokluk_makbuz_n' + sonMakbuz.govde.n + '_' + sonMakbuz.muhur.slice(0, 12) + '.json';
  a.click(); URL.revokeObjectURL(a.href);
}

/** NEGATİF KONTROL: makbuzun tek bir hanesini bozar ve denetçiye verir */
async function bozVeSina() {
  if (!sonMakbuz) return;
  const x = JSON.parse(JSON.stringify(sonMakbuz));
  const eski = x.govde.olcum.F_kare;
  const par = eski.split('/');
  par[0] = (BigInt(par[0]) + 1n).toString();           // F² değerini 1 artır
  x.govde.olcum.F_kare = par.join('/');
  await denetleGoster(x, true);
  document.getElementById('denetci').scrollIntoView({ behavior: 'smooth' });
}

// ------------------------------------------------------------------ denetçi
async function denetleGoster(makbuz, bozuk) {
  const m = metin(), r = await DEN.denetle(makbuz);
  $('#sonuc').hidden = false;
  const k = $('#s-karar');
  k.className = 'karar ' + (r.karar === 'GECERLI' ? 'ok' : 'red');
  k.textContent = (r.karar === 'GECERLI' ? m.karar_gecerli : m.karar_red) + (bozuk ? (dil === 'tr' ? '  · bozulmuş makbuz' : '  · corrupted receipt') : '');
  // GUVENLIK: kapi notlari KULLANICININ biraktigi dosyadan gelebilir (muhur alani,
  // cozumleme hata mesaji...). innerHTML ile basmak HTML enjeksiyonudur — kanitlandi
  // ve kapatildi. Kartlar DOM arayuzuyle kurulur; her metin textContent ile girer.
  const kap = $('#s-kapilar');
  while (kap.firstChild) kap.removeChild(kap.firstChild);
  r.kapilar.forEach((g) => {
    const ad = dil === 'tr' ? (g.ad_tr || g.ad) : (g.ad_en || g.ad);
    const nt = dil === 'tr' ? (g.not || '') : (g.not_en !== undefined ? g.not_en : (g.not || ''));
    const d = document.createElement('div');
    d.className = 'kapi ' + (g.sonuc ? 'ok' : 'red');
    const i = document.createElement('i'); i.textContent = g.sonuc ? 'OK' : 'RED';
    const b = document.createElement('b'); b.textContent = String(ad == null ? '' : ad).slice(0, 80);
    const e = document.createElement('em'); e.textContent = String(nt == null ? '' : nt).slice(0, 300);
    d.appendChild(i); d.appendChild(b); d.appendChild(e);
    kap.appendChild(d);
  });
}

function dosyaOku(f) {
  const r = new FileReader();
  r.onload = () => { try { denetleGoster(JSON.parse(r.result), false); } catch (e) { alert('JSON okunamadi: ' + e.message); } };
  r.readAsText(f);
}

// ------------------------------------------------------------------ bot
function botBaslat() {
  if (botKosuyor) return;
  try { isci = new Worker('isci_yokluk_v1.js'); } catch (e) { alert('Worker baslatilamadi: ' + e.message); return; }
  botKosuyor = true;
  $('#d-bot').hidden = true; $('#d-dur').hidden = false;
  const th = [], r = [];
  for (let j = 1; j < n; j++) { th.push(Math.atan2(nokta[j].y, nokta[j].x)); r.push(Math.max(1, Math.hypot(nokta[j].x, nokta[j].y))); }
  isci.onmessage = (e) => {
    const d = e.data;
    if (d.deneme) deneme = d.deneme;
    if (d.th && d.r) {
      nokta = [{ x: 1, y: 0 }];
      for (let j = 0; j < d.th.length; j++) nokta.push({ x: d.r[j] * Math.cos(d.th[j]), y: d.r[j] * Math.sin(d.th[j]) });
      if (d.F < enYakin) enYakin = d.F;
      ciz();
    }
    yaz();
    if (d.tur === 'bitti') botDurdur();
  };
  isci.postMessage({ komut: 'kos', n, th, r, baslangic: 30, adim: 50000 });
}
function botDurdur() {
  if (isci) { try { isci.postMessage({ komut: 'dur' }); } catch (e) {} setTimeout(() => { try { isci.terminate(); } catch (e) {} isci = null; }, 50); }
  botKosuyor = false;
  $('#d-bot').hidden = false; $('#d-dur').hidden = true;
}

// ------------------------------------------------------------------ fare / dokunma
function konum(ev) {
  const c = T(), b = c.getBoundingClientRect();
  const t = ev.touches ? ev.touches[0] : ev;
  return { px: (t.clientX - b.left) * c.width / b.width, py: (t.clientY - b.top) * c.height / b.height };
}
function bas(ev) {
  if (botKosuyor) return;
  const { px, py } = konum(ev);
  let en = -1, ed = 1e9;
  nokta.forEach((p, j) => { if (j === 0) return; const d = Math.hypot(ekranaX(p.x) - px, ekranaY(p.y) - py); if (d < ed) { ed = d; en = j; } });
  if (ed < 36) { tutulan = en; T().classList.add('tutuyor'); ev.preventDefault(); ciz(); }
}
function hareket(ev) {
  if (tutulan < 0) return;
  ev.preventDefault();
  const { px, py } = konum(ev);
  let x = duzlemeX(px), y = duzlemeY(py);
  const r = Math.hypot(x, y);
  if (r < 1) { const s = r < 1e-9 ? 1 : 1 / r; x *= s; y *= s; }     // içeri giremez
  const R = Math.hypot(x, y); if (R > ORAN) { x *= ORAN / R; y *= ORAN / R; }
  nokta[tutulan] = { x, y };
  ciz(); yaz();
}
function birak() { if (tutulan >= 0) { tutulan = -1; T().classList.remove('tutuyor'); ciz(); } }

// ------------------------------------------------------------------ kasa
function kasaYaz() {
  // GUVENLIK: veri dosyasindan gelen her sey textContent ile girer, innerHTML ile degil
  const kg = $('#kasa-govde');
  while (kg.firstChild) kg.removeChild(kg.firstChild);
  veri.degerler.forEach((d) => {
    const tr = document.createElement('tr');
    tr.setAttribute('data-n', String(d.n));
    const t1 = document.createElement('td'); t1.textContent = String(d.n);
    const t2 = document.createElement('td'); t2.className = 'deger';
    t2.textContent = String(d.L) + '…';
    tr.appendChild(t1); tr.appendChild(t2); kg.appendChild(tr);
  });
  $('#kasa-govde').querySelectorAll('tr').forEach((tr) => tr.addEventListener('click', () => {
    $('#n-sec').value = tr.getAttribute('data-n'); nDegisti();
    document.getElementById('arena').scrollIntoView({ behavior: 'smooth' });
  }));
  $('#kasa-arsiv').textContent = veri.kayit.arsiv + ' · SHA-256 ' + veri.kayit.sha256;
  $('#kasa-blok').textContent = veri.kayit.bitcoin_blok + ' (OpenTimestamps)';
  $('#kasa-doi').textContent = veri.kaynak.makale_surum_doi + ' · ' + veri.kaynak.makale_kavram_doi;
  vurgula();
}
function vurgula() {
  $('#kasa-govde').querySelectorAll('tr').forEach((tr) => tr.classList.toggle('secili', +tr.getAttribute('data-n') === n));
}
function nDegisti() { n = +$('#n-sec').value; botDurdur(); dizilisKur(); vurgula(); }

// ------------------------------------------------------------------ başlat
async function basla() {
  try {
    const r = await fetch('veri/kesin_v1.json', { cache: 'no-store' });
    veri = await r.json();
  } catch (e) { alert('veri/kesin_v1.json okunamadi'); return; }

  const ns = $('#n-sec');
  while (ns.firstChild) ns.removeChild(ns.firstChild);
  veri.degerler.forEach((d) => {
    const o = document.createElement('option');
    o.value = String(d.n); o.textContent = 'n = ' + String(d.n);
    ns.appendChild(o);
  });
  $('#n-sec').value = String(n);
  if (!veri.degerler.some((d) => d.n === n)) { n = veri.degerler[0].n; $('#n-sec').value = String(n); }

  kasaYaz(); dizilisKur(); dilUygula();

  $('#dil').addEventListener('click', () => { dil = dil === 'tr' ? 'en' : 'tr'; dilUygula(); });
  // TEK KAYNAK: <html lang> dil icin tek dogruluk kaynagidir. Modul B ve C zaten
  // onu izliyordu; ana metin yalnizca dugmeyi izliyordu. Disaridan lang degisirse
  // sayfa yarim cevriliyordu — burasi o acigi kapatir.
  new MutationObserver(() => {
    const l = document.documentElement.lang;
    if ((l === 'tr' || l === 'en') && l !== dil) { dil = l; dilUygula(); }
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  $('#n-sec').addEventListener('change', nDegisti);
  $('#d-olc').addEventListener('click', olcVeMuhurle);
  $('#d-bot').addEventListener('click', botBaslat);
  $('#d-dur').addEventListener('click', botDurdur);
  $('#d-sifirla').addEventListener('click', () => { botDurdur(); dizilisKur(); });
  $('#d-indir').addEventListener('click', indir);
  $('#d-boz').addEventListener('click', bozVeSina);

  const c = T();
  c.addEventListener('mousedown', bas); c.addEventListener('touchstart', bas, { passive: false });
  window.addEventListener('mousemove', hareket); window.addEventListener('touchmove', hareket, { passive: false });
  window.addEventListener('mouseup', birak); window.addEventListener('touchend', birak);

  const b = $('#birak');
  b.addEventListener('click', () => $('#dosya').click());
  $('#dosya').addEventListener('change', (e) => { if (e.target.files[0]) dosyaOku(e.target.files[0]); });
  ['dragenter', 'dragover'].forEach((t) => b.addEventListener(t, (e) => { e.preventDefault(); b.classList.add('uzerinde'); }));
  ['dragleave', 'drop'].forEach((t) => b.addEventListener(t, (e) => { e.preventDefault(); b.classList.remove('uzerinde'); }));
  b.addEventListener('drop', (e) => { const f = e.dataTransfer.files[0]; if (f) dosyaOku(f); });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', basla); else basla();
})();
