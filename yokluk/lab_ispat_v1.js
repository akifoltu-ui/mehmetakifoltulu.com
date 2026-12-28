/* lab_ispat_v1.js — Modül B arayüz sürücüsü
 * Mehmet Akif Oltulu, 2026. PolyForm Noncommercial 1.0.0
 * Hesap yapmaz: hesabı isci_ispat_v1.js koşar, burası yalnız çizer ve yazar.
 */
(function () {
'use strict';
const $ = function (s) { return document.querySelector(s); };
const SURUM = 'lab_ispat_v1.0';

/* Hazır senaryolar — hepsi genel matematik, yöntemle ilgisi yok. */
const SABLONLAR = [
  { ad_tr: 'Yumuşak duvar — çözüm yok',      ad_en: 'Soft wall — no solution',
    ifade: 'x^2 - x + y^2 - y + 0.6', x: [0, 1], y: [0, 1], esik: 0,
    not_tr: 'Naif tek kutu karar veremez; gerçek bölme gerekir.',
    not_en: 'A single naive box cannot decide; real subdivision is required.' },
  { ad_tr: 'Dar pay — zorlu kapanış',        ad_en: 'Narrow margin — hard closure',
    ifade: 'x^2 - x + y^2 - y + 0.51', x: [0, 1], y: [0, 1], esik: 0,
    not_tr: 'Pay daralınca kutu sayısı patlar. 1/pay yasasını burada görürsün.',
    not_en: 'As the margin narrows the box count explodes — the 1/gap law.' },
  { ad_tr: 'Rezonans yok',                   ad_en: 'No resonance',
    ifade: '2 + sin(5*x)*cos(5*y)', x: [-3, 3], y: [-3, 3], esik: 0,
    not_tr: 'Salınımlı bir alanda güvenlik zarfı: hiçbir noktada sıfıra inmiyor.',
    not_en: 'A safety envelope over an oscillating field: never reaches zero.' },
  { ad_tr: 'Çözüm VAR — negatif kontrol',    ad_en: 'Solution EXISTS — negative control',
    ifade: 'x^2 + y^2 - 1', x: [-2, 2], y: [-2, 2], esik: 0,
    not_tr: 'Burada çözüm vardır. Motor bunu "YOK" diyemez — diyemediğini görürsün.',
    not_en: 'Here a solution exists. The engine cannot claim "NONE" — and you see it cannot.' }
];

let isci = null, kosuyor = false, sonSertifika = null, sonVeri = null;
const PY = function () { return self.YoklukPaylas; };
let alan = null, cizim = null, kutuSayac = 0;

function tr() { return document.documentElement.lang === 'tr'; }

function sablonlariKur() {
  const s = $('#i-sablon'); if (!s) return;
  s.innerHTML = SABLONLAR.map(function (x, i) {
    return '<option value="' + i + '">' + kacir(tr() ? x.ad_tr : x.ad_en) + '</option>';
  }).join('') + '<option value="ozel">' + (tr() ? '— kendi modelin —' : '— your own model —') + '</option>';
  s.addEventListener('change', sablonUygula);
}
function sablonUygula() {
  const v = $('#i-sablon').value;
  if (v === 'ozel') { temizle(); return; }          // kullanici kendi modelini yazdi
  const x = SABLONLAR[+v]; if (!x) return;
  $('#i-ifade').value = x.ifade;
  $('#i-xa').value = x.x[0]; $('#i-xb').value = x.x[1];
  $('#i-ya').value = x.y[0]; $('#i-yb').value = x.y[1];
  $('#i-esik').value = x.esik;
  $('#i-sablon-not').textContent = tr() ? x.not_tr : x.not_en;
  temizle();
}

function tuvalKur() {
  const c = $('#i-tuval'); if (!c) return null;
  const o = Math.min(window.devicePixelRatio || 1, 2);
  const r = c.getBoundingClientRect();
  c.width = Math.round(r.width * o); c.height = Math.round(r.width * o * 0.62);
  c.style.height = Math.round(r.width * 0.62) + 'px';
  const g = c.getContext('2d');
  g.setTransform(o, 0, 0, o, 0, 0);
  return { g: g, w: r.width, h: r.width * 0.62 };
}

function temizle() {
  cizim = tuvalKur(); kutuSayac = 0; sonSertifika = null;
  if (!cizim) return;
  cizim.g.clearRect(0, 0, cizim.w, cizim.h);
  cizim.g.fillStyle = '#0b0e14'; cizim.g.fillRect(0, 0, cizim.w, cizim.h);
  $('#i-sonuc').hidden = true;
  $('#i-sayac').textContent = '0';
  const d = $('#i-indir'); if (d) d.disabled = true;
}

function kutuCiz(k) {
  if (!cizim || !alan) return;
  const g = cizim.g;
  const sx = function (v) { return (v - alan.x[0]) / (alan.x[1] - alan.x[0]) * cizim.w; };
  const sy = function (v) { return cizim.h - (v - alan.y[0]) / (alan.y[1] - alan.y[0]) * cizim.h; };
  const x0 = sx(k.x[0]), x1 = sx(k.x[1]), y0 = sy(k.y[1]), y1 = sy(k.y[0]);
  const w = Math.max(x1 - x0, 0.7), h = Math.max(y1 - y0, 0.7);
  if (k.k === 1) {                                   // mühürlendi: çözüm YOK
    const a = Math.min(0.14 + k.d * 0.045, 0.72);
    g.fillStyle = 'rgba(240,179,90,' + a.toFixed(3) + ')';
    g.fillRect(x0, y0, w, h);
    if (w > 3 && h > 3) { g.strokeStyle = 'rgba(7,9,13,0.55)'; g.lineWidth = 0.6; g.strokeRect(x0, y0, w, h); }
  } else if (k.k === 2) {                            // karşı örnek: çözüm VAR
    g.fillStyle = 'rgba(220,60,61,0.92)';
    g.fillRect(x0 - 2, y0 - 2, w + 4, h + 4);
  } else {                                           // belirsiz
    g.fillStyle = 'rgba(111,127,144,0.3)';
    g.fillRect(x0, y0, w, h);
  }
}

function basla() {
  if (kosuyor) return;
  const ifade = $('#i-ifade').value.trim();
  alan = {
    x: [parseFloat($('#i-xa').value), parseFloat($('#i-xb').value)],
    y: [parseFloat($('#i-ya').value), parseFloat($('#i-yb').value)]
  };
  const esik = parseFloat($('#i-esik').value) || 0;
  if (!(alan.x[0] < alan.x[1]) || !(alan.y[0] < alan.y[1])) {
    uyar(tr() ? 'Alan geçersiz: alt sınır üst sınırdan küçük olmalı.' : 'Invalid domain: lower bound must be below upper.');
    return;
  }
  temizle(); alan = alan;
  kosuyor = true;
  $('#i-basla').disabled = true; $('#i-dur').disabled = false;
  if (isci) isci.terminate();
  isci = new Worker('isci_ispat_v1.js');
  isci.onmessage = function (ev) {
    const m = ev.data;
    if (m.tur === 'kutular') {
      for (let i = 0; i < m.kutular.length; i++) kutuCiz(m.kutular[i]);
      kutuSayac = m.sayac;
      $('#i-sayac').textContent = kutuSayac.toLocaleString(tr() ? 'tr-TR' : 'en-US');
    } else if (m.tur === 'bitti') {
      bitir(m);
    } else if (m.tur === 'hata') {
      uyar((tr() ? 'İfade okunamadı: ' : 'Could not read the expression: ') + m.mesaj);
      durdur();
    }
  };
  isci.postMessage({
    cmd: 'ispatla', ifade: ifade, alan: alan, esik: esik,
    butce: { kutu: 400000, derinlik: 44 }
  });
}

function durdur() {
  kosuyor = false;
  if (isci) { isci.terminate(); isci = null; }
  $('#i-basla').disabled = false; $('#i-dur').disabled = true;
}

function uyar(m) {
  const u = $('#i-uyari'); if (!u) return;
  u.textContent = m; u.hidden = false;
  setTimeout(function () { u.hidden = true; }, 7000);
}

function bitir(m) {
  durdur();
  const s = m.sonuc;
  sonSertifika = m.sertifika;
  $('#i-sonuc').hidden = false;
  const k = $('#i-karar');
  const T = tr();
  if (s.karar === 'YOK') {
    k.className = 'karar ok';
    k.textContent = T ? 'ÇÖZÜM YOK — ispatlandı' : 'NO SOLUTION — proven';
  } else if (s.karar === 'VAR') {
    k.className = 'karar red';
    k.textContent = T ? 'ÇÖZÜM VAR — yokluk iddiası düştü' : 'SOLUTION EXISTS — the impossibility claim fails';
  } else {
    k.className = 'karar belirsiz';
    k.textContent = T ? 'BELİRSİZ — bütçe yetmedi' : 'UNDECIDED — budget exhausted';
  }
  $('#i-ozet').innerHTML =
    satir(T ? 'kutu' : 'boxes', s.kutu_sayisi.toLocaleString(T ? 'tr-TR' : 'en-US')) +
    satir(T ? 'yaprak' : 'leaves', s.yaprak_sayisi.toLocaleString(T ? 'tr-TR' : 'en-US')) +
    satir(T ? 'derinlik' : 'depth', s.derinlik) +
    satir(T ? 'süre' : 'time', (m.sure / 1000).toFixed(2) + ' s') +
    (s.karsi_ornek ? satir(T ? 'karşı örnek' : 'counterexample',
      'x∈[' + s.karsi_ornek.x[0].toFixed(6) + ', ' + s.karsi_ornek.x[1].toFixed(6) + ']') : '');
  $('#i-muhur').textContent = sonSertifika ? ('SHA-256 · ' + sonSertifika.muhur) : '';
  $('#i-indir').disabled = !sonSertifika;

  // --- paylasim katmani: kart verisi + dugmeler ---
  sonVeri = {
    karar: s.karar, ifade: s.ifade, alan: alan, esik: s.esik,
    kutu: s.kutu_sayisi, yaprak: s.yaprak_sayisi, derinlik: s.derinlik,
    muhur: sonSertifika ? sonSertifika.muhur : '',
    karsi_ornek: s.karsi_ornek || null, tr: T
  };
  const bp = $('#i-png'); if (bp) bp.disabled = !(PY() && sonSertifika);
  const bl = $('#i-link'); if (bl) bl.disabled = !PY();
}

/** PNG makbuz karti — YALNIZ canvas'a cizilir, HTML'e donusmez. */
function pngIndir() {
  if (!sonVeri || !PY()) return;
  sonVeri.tr = tr();
  PY().kartIndir(sonVeri);
}

/** Baglanti: YALNIZ modeli tasir (ifade + alan + esik), sonucu tasimaz. */
function linkKur() {
  if (!PY()) return;
  const d = {
    ifade: $('#i-ifade').value.trim(),
    x: [parseFloat($('#i-xa').value), parseFloat($('#i-xb').value)],
    y: [parseFloat($('#i-ya').value), parseFloat($('#i-yb').value)],
    esik: parseFloat($('#i-esik').value) || 0
  };
  if (!PY().ifadeOku(d.ifade)) {
    uyar(tr() ? 'Bağlantı kurulamadı: ifade geçerli değil.' : 'Could not build the link: the expression is not valid.');
    return;
  }
  const u = PY().durumYaz(d, location.href);
  const e = $('#i-link-etiket'), k = $('#i-link-kutu');
  if (e) e.hidden = false;
  if (k) { k.value = u; k.select(); }            // .value atamasi — isaretleme DEGIL
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(u).then(function () {
      uyar(tr() ? 'Bağlantı panoya kopyalandı.' : 'Link copied to the clipboard.');
    }, function () {});
  }
  try { history.replaceState(null, '', u); } catch (err) {}
}

/** URL'den gelen durumu forma uygular. Dogrulamayi paylas modulu yapar;
 *  tek alan bile bozuksa TAMAMI reddedilir ve hicbir sey yazilmaz. */
function durumUygula() {
  if (!PY() || !location.hash || location.hash.length < 2) return false;
  const d = PY().durumOku();
  if (!d) {
    uyar(tr() ? 'Bağlantıdaki model okunamadı; varsayılan senaryo yüklendi.'
              : 'The model in the link could not be read; the default scenario was loaded.');
    return false;
  }
  $('#i-ifade').value = d.ifade;                 // .value — isaretleme DEGIL
  $('#i-xa').value = d.x[0]; $('#i-xb').value = d.x[1];
  $('#i-ya').value = d.y[0]; $('#i-yb').value = d.y[1];
  $('#i-esik').value = d.esik;
  const sb = $('#i-sablon'); if (sb) sb.value = 'ozel';
  const n = $('#i-sablon-not');
  if (n) n.textContent = tr() ? 'Model bağlantıdan geldi. İspatla düğmesine bas; sonuç senin tarayıcında kurulur.'
                              : 'The model came from a link. Press prove; the result is built in your own browser.';
  return true;
}
/** GUVENLIK: her iki alan da kacislanir (buraya yalniz kendi sayilarimiz gelse de) */
function kacir(x) {
  return String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
                  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function satir(a, b) {
  return '<div class="satir"><span>' + kacir(a) + '</span><b>' + kacir(b) + '</b></div>';
}

function indir() {
  if (!sonSertifika) return;
  const b = new Blob([JSON.stringify(sonSertifika, null, 1)], { type: 'application/json' });
  const u = URL.createObjectURL(b), a = document.createElement('a');
  a.href = u; a.download = 'yokluk_ispat_' + sonSertifika.muhur.slice(0, 12) + '.json';
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(function () { URL.revokeObjectURL(u); }, 1500);
}

function kur() {
  if (!document.getElementById('i-tuval')) return;
  sablonlariKur(); sablonUygula();
  durumUygula();                                  // sablonlardan SONRA: baglanti kazanir
  const bp = $('#i-png'); if (bp) { bp.disabled = true; bp.addEventListener('click', pngIndir); }
  const bl = $('#i-link'); if (bl) bl.addEventListener('click', linkKur);
  $('#i-basla').addEventListener('click', basla);
  $('#i-dur').addEventListener('click', durdur);
  $('#i-indir').addEventListener('click', indir);
  $('#i-dur').disabled = true;
  window.addEventListener('resize', function () { if (!kosuyor) temizle(); });
  // Dil bu dosyadan SONRA uygulanabilir; <html lang> degisimini izle.
  new MutationObserver(function () {
    const i = $('#i-sablon').value;
    sablonlariKur(); $('#i-sablon').value = i;
    const x = (i === 'ozel') ? null : SABLONLAR[+i];
    if (x) $('#i-sablon-not').textContent = tr() ? x.not_tr : x.not_en;
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', kur);
else kur();
})();
