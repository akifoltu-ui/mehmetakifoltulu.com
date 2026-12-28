/* lab_muhendislik_v1.js — Modül C: mühendislik imkânsızlık çevirisi
 * Mehmet Akif Oltulu, 2026. PolyForm Noncommercial 1.0.0
 *
 * KURAL: burada hiçbir fiziksel taban sayısı uydurulmaz. Her sekme,
 * KULLANICININ yazdığı modeli ispatlayıcıya (Modül B) taşır; sertifika
 * kullanıcının yazdığı modele dairdir. Sertifikalı gerçek taban isteyen
 * irtibata geçer.
 */
(function () {
'use strict';
const EPOSTA = 'Akifoltu@gmail.com';
function tr() { return document.documentElement.lang === 'tr'; }

const IRTIBAT = {
  baslik_tr: 'Kendi sisteminin sertifikalı tabanı',
  baslik_en: 'A certified floor for your own system',
  metin_tr: 'Gerçek bir donanım için sertifikalı alt sınır çalışması talebe göre, tek tek düzenlenir. Denemek herkese açık ve ücretsizdir; bir kurumun ya da şirketin işinde kullanması ayrı bir lisans gerektirir.',
  metin_en: 'A certified lower-bound study for real hardware is arranged individually, on request. Trying this page is free and open to everyone; use inside a company or institution requires a separate licence.'
};

const SEKMELER = [
  {
    kimlik: 'rf',
    ad_tr: 'RF / faz dizili anten', ad_en: 'RF / phased array',
    baslik_tr: 'Yan lob tabanı', baslik_en: 'Sidelobe floor',
    metin_tr: 'Eleman sayısı ve ağırlıklar verildiğinde, yan lobun inebileceği bir taban vardır. Soru şudur: hedeflediğin bastırma seviyesi bu tabanın altında mı? Altındaysa aramak zaman kaybıdır — ve bunu arayarak değil, ispatlayarak bilirsin.',
    metin_en: 'Given an element count and weights, the sidelobe has a floor. The question: is your target suppression below that floor? If it is, searching is wasted time — and you learn that by proving, not by searching.',
    ornek: '0.78296 - ((sin(x) + 0.5*sin(3*x))^2 * 0.4 + y^2 * 0.3)',
    ornek_tr: 'Örnek model — kendi dizi çarpanını yaz. Sertifika yazdığın modele dairdir, fiziğe değil.',
    ornek_en: 'Example model — write your own array factor. The certificate is about the model you wrote, not about physics.',
    alan: { x: [0, 6.3], y: [-1, 1] }, esik: 0
  },
  {
    kimlik: 'foton',
    ad_tr: 'Fotonik / kuantum kontrol', ad_en: 'Photonics / quantum control',
    baslik_tr: 'Faz hatası sönümleme sınırı', baslik_en: 'Phase-error suppression limit',
    metin_tr: 'Çoklu darbe dizilerinde hata sönümlemesinin bir sınırı vardır. Kendi darbe modelini yaz; motor, verdiğin aralıkta hatanın eşiğin altına inemediğini ispatlasın.',
    metin_en: 'Error suppression in composite pulse sequences has a limit. Write your own pulse model; let the engine prove the error cannot drop below your threshold on the range you give.',
    ornek: '1.07385 - ((1-cos(x))*(1-cos(2*y))*0.4 - sin(x)*sin(2*y)*0.3 + (sin(3*x))^2*0.15)',
    ornek_tr: 'Örnek model — kendi darbe dizini yaz.',
    ornek_en: 'Example model — write your own pulse sequence.',
    alan: { x: [-1.6, 1.6], y: [-1.6, 1.6] }, esik: 0
  },
  {
    kimlik: 'zarf',
    ad_tr: 'Güvenlik zarfı', ad_en: 'Safety envelope',
    baslik_tr: 'Bu aralıkta ihlal yok', baslik_en: 'No violation in this range',
    metin_tr: 'En değerli mühendislik cümlesi çoğu zaman olumsuzdur: "bu çalışma aralığında tehlikeli bir durum KESİNLİKLE yoktur." Güvenlik payını yaz, aralığı ver, sertifikayı al.',
    metin_en: 'The most valuable engineering sentence is often negative: "in this operating range a dangerous state CERTAINLY does not occur." Write the margin, give the range, take the certificate.',
    ornek: '0.71892 - ((x*y - x - y)^2*0.15 + sin(4*x)*sin(4*y)*0.3)',
    ornek_tr: 'Örnek model — kendi güvenlik payını yaz.',
    ornek_en: 'Example model — write your own safety margin.',
    alan: { x: [0, 2], y: [0, 2] }, esik: 0
  },
  {
    kimlik: 'ayrisma',
    ad_tr: 'Biyofizik / ayrışma', ad_en: 'Biophysics / separation',
    baslik_tr: 'Ayrılamayan bileşen duvarı', baslik_en: 'The unresolvable-component wall',
    metin_tr: 'Çok bileşenli bir sönüm eğrisine kaç bileşen sığdırılacağı bilinen, kötü-konumlanmış bir sorudur: veriye neredeyse aynı derecede iyi uyan birçok farklı çözüm vardır. Eşit aralıklı örneklemede x = e^(−Δt/τ₁) ve y = e^(−Δt/τ₂) alınca örnekler x^k + y^k olur, yani bir kuvvet toplamı. Soru şuna döner: verdiğin ömür aralığında, gürültü tabanının altında birbirinden ayrılamayan bir çift var mı? YOK çıkarsa o aralıkta aletin yanıltılamayacağı ispatlanmıştır. VAR çıkarsa motor yanıltan çifti sana gösterir — bu da en az ispat kadar değerlidir.',
    metin_en: 'How many components to fit to a multi-exponential decay is a known ill-posed question: many different solutions fit the data almost equally well. With equally spaced sampling, setting x = e^(−Δt/τ₁) and y = e^(−Δt/τ₂) turns the samples into x^k + y^k, a power sum. The question becomes: in the lifetime range you give, is there a pair that cannot be told apart below the noise floor? A verdict of NONE proves that in that range the instrument cannot be fooled. A verdict of EXISTS makes the engine show you the pair that fools it, which is worth no less than the proof.',
    ornek: '(0.5*(x+y)-0.7)^2 + (0.5*(x^2+y^2)-0.49)^2 + (0.5*(x^3+y^3)-0.343)^2 + (0.5*(x^4+y^4)-0.2401)^2 + (0.5*(x^5+y^5)-0.16807)^2 + (0.5*(x^6+y^6)-0.117649)^2',
    ornek_tr: 'Örnek model — 50/50 iki bileşenli bir karışımın, tek bileşenli bir referanstan altı örnekteki farkı. Eşik = m·σ², buradaki değer %1,8 gürültüye karşılık gelir. Kendi ömür aralığını ve gürültü tabanını yaz. Sertifika yazdığın modele dairdir, laboratuvarına değil.',
    ornek_en: 'Example model — the six-sample discrepancy between a 50/50 two-component mixture and a single-component reference. Threshold = m·σ², the value here corresponds to 1.8% noise. Write your own lifetime range and noise floor. The certificate is about the model you wrote, not about your laboratory.',
    alan: { x: [0.30, 0.55], y: [0.75, 0.92] }, esik: 0.001944
  },
  {
    kimlik: 'diger',
    ad_tr: 'Diğer alanlar', ad_en: 'Other areas',
    baslik_tr: 'Senin alanın burada yoksa', baslik_en: 'If your area is not here',
    metin_tr: 'Bu motorun mimarisi — kesin aritmetik, bağımsız denetçi, yeniden sınanabilir makbuz — başka alanlara da taşınabilir. Kendi probleminde "altına inilemeyen bir taban" sorusu varsa irtibata geç.',
    metin_en: 'This engine\'s architecture — exact arithmetic, an independent checker, a re-checkable receipt — carries to other areas too. If your own problem has a "floor nothing can go below", get in touch.',
    kapali: true
  }
];

let secili = 0;

function serit() {
  const h = document.getElementById('sek-serit'); if (!h) return;
  h.innerHTML = SEKMELER.map(function (s, i) {
    return '<button type="button" class="sek' + (i === secili ? ' secili' : '') + '" data-i="' + i + '">' +
      (tr() ? s.ad_tr : s.ad_en) + '</button>';
  }).join('');
}

function irtibatHTML() {
  const T = tr();
  return '<div class="irtibat"><b>' + (T ? IRTIBAT.baslik_tr : IRTIBAT.baslik_en) + '</b>' +
    '<p>' + (T ? IRTIBAT.metin_tr : IRTIBAT.metin_en) + '</p>' +
    '<a href="mailto:' + EPOSTA + '">' + EPOSTA + '</a></div>';
}

function govde() {
  const h = document.getElementById('sek-govde'); if (!h) return;
  const s = SEKMELER[secili], T = tr();
  let o = '<h3>' + (T ? s.baslik_tr : s.baslik_en) + '</h3><p>' + (T ? s.metin_tr : s.metin_en) + '</p>';
  if (s.kapali) {
    o += irtibatHTML();
  } else {
    o += '<div class="sek-model">' + s.ornek + '</div>';
    o += '<p class="isp-not">' + (T ? s.ornek_tr : s.ornek_en) + '</p>';
    o += '<div class="dugmeler" style="margin-top:12px">' +
      '<button type="button" class="btn btn-primary btn-kucuk" id="sek-yukle">' +
      (T ? 'İSPATLAYICIYA YÜKLE' : 'LOAD INTO THE PROVER') + '</button></div>';
    o += irtibatHTML();
  }
  h.innerHTML = o;
  const y = document.getElementById('sek-yukle');
  if (y) y.addEventListener('click', function () { yukle(s); });
}

function yukle(s) {
  const i = document.getElementById('i-ifade'); if (!i) return;
  i.value = s.ornek;
  document.getElementById('i-xa').value = s.alan.x[0];
  document.getElementById('i-xb').value = s.alan.x[1];
  document.getElementById('i-ya').value = s.alan.y[0];
  document.getElementById('i-yb').value = s.alan.y[1];
  document.getElementById('i-esik').value = s.esik;
  const sb = document.getElementById('i-sablon');
  if (sb) sb.value = 'ozel';                        // artik hazir senaryo degil
  const n = document.getElementById('i-sablon-not');
  if (n) n.textContent = tr() ? s.ornek_tr : s.ornek_en;
  document.getElementById('ispatlayici').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function kur() {
  const h = document.getElementById('sek-serit'); if (!h) return;
  serit(); govde();
  h.addEventListener('click', function (ev) {
    const b = ev.target.closest('.sek'); if (!b) return;
    secili = +b.dataset.i; serit(); govde();
  });
  // Dil, lab_yokluk_v1 tarafindan BU dosyadan SONRA uygulanabilir; <html lang> degisimini izle.
  new MutationObserver(function () { serit(); govde(); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', kur);
else kur();
})();
