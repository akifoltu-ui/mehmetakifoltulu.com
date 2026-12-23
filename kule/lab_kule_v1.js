/* lab_kule_v1.js — Sabit Kulesi Denetçisi sayfasının mantığı.
 * Mehmet Akif Oltulu, 2026. PolyForm Noncommercial 1.0.0
 * Sayfadaki her sayı motor_kule_v1.js'ten, tarayıcıda, BigInt kesirle hesaplanır.
 */
(function () {
'use strict';
const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.prototype.slice.call(document.querySelectorAll(s));
let dil = 'en';
const t = (k) => (METIN[dil] && METIN[dil][k] !== undefined) ? METIN[dil][k] : k;
const TABAN = { 'D.M': 256 };

const ORNEK = {
  reg09: ['      calc _ \u2264 40000 * X ^ 5 * (25 * X ^ 2 * S) + 3 * X * (40000 * X ^ 5) * (400 * X ^ 3 * S + 22 * S) := by',
          '            rw [add_assoc \u221a_]', '            gcongr',
          '        _ \u2264 2 ^ 29 * X ^ 9 * S := by logs'].join('\n'),
  toffoli: ['        _ = 3 * 395 ^ 3 * (B + 1) ^ 3 := by ring',
            '        _ \u2264 2 ^ 28 * (B + 1) ^ 3 := by gcongr; norm_num'].join('\n'),
  boz: ['        _ = 4 * X ^ 3 := by ring',
        '        _ \u2264 2 ^ 5 * X ^ 2 := by gcongr'].join('\n')
};

function hkSinif(d) {
  if (d === 'GEVŞEK') return ['hk-gev', t('v_gev')];
  if (d === 'BAĞLI') return ['hk-bag', t('v_bag')];
  if (d === 'TABAN GEREKİYOR') return ['hk-tab', t('v_tab')];
  return ['hk-tam', t('v_tam')];
}
const bin = (s) => String(s).replace(/\B(?=(\d{3})+(?!\d))/g, '\u2009');

// ---------------------------------------------------------------- kule tablosu
let SONUC = [];
function tabloKur() {
  const gov = $('#tabKule tbody'); gov.innerHTML = ''; SONUC = [];
  VERI_KULE.forEach((k) => {
    let r = null, hata = null;
    try { r = kule.denetle({ sol: k.sol, M: k.M, us: k.us, tabanlar: TABAN, sonraki: k.sonraki }); }
    catch (e) { hata = e.message; }
    SONUC.push({ k, r, hata });
    const tr = document.createElement('tr');
    if (r && r.durum === 'GEVŞEK') tr.className = 'gev';
    if (hata) { tr.innerHTML = '<td>' + k.ad + '</td><td colspan="5">' + t('r_hata') + ' ' + hata + '</td>'; gov.appendChild(tr); return; }
    const oran = Number(r.C) / Math.pow(2, k.us);
    const [sn, ad] = hkSinif(r.durum);
    tr.innerHTML =
      '<td>' + k.ad + '<span style="opacity:.4">:' + k.satir + '</span></td>' +
      '<td class="sag">2^' + k.us + '</td>' +
      '<td class="sag">' + bin(r.Ckisa) + '</td>' +
      '<td><span class="cub' + (r.durum === 'GEVŞEK' ? ' g' : '') + '"><i style="width:' +
        Math.max(1, Math.round(oran * 50)) + 'px"></i></span></td>' +
      '<td class="sag">2^' + r.aMin + '</td>' +
      '<td><span class="hk ' + sn + '">' + ad + '</span></td>';
    gov.appendChild(tr);
  });
  const olculen = SONUC.filter(x => x.r).length;
  const tam = SONUC.filter(x => x.r && x.r.durum === 'TAM').length;
  const gev = SONUC.filter(x => x.r && x.r.durum === 'GEVŞEK').length;
  $('#k2').textContent = olculen; $('#k3').textContent = tam; $('#k4').textContent = gev;
}

// ---------------------------------------------------------------- dene
function olcGirdi() {
  const ham = $('#girdi').value;
  const kutu = $('#sonuc');
  if (!ham.trim()) { kutu.innerHTML = '<span class="k">' + t('s2_h') + '</span>'; return; }
  let r;
  try { r = kule.denetle({ lean: ham, tabanlar: TABAN }); }
  catch (e) { kutu.innerHTML = '<span class="g">' + t('r_hata') + '</span> ' + e.message; return; }
  const [sn, ad] = hkSinif(r.durum);
  const sat = (k, v, g) => '<div><span class="k">' + k + '</span> &nbsp;<span class="' + (g ? 'g' : 'v') + '">' + v + '</span></div>';
  kutu.innerHTML =
    sat(t('r_sol'), '<code>' + r.sol.replace(/</g, '&lt;') + '</code>') +
    sat(t('r_m'), '<code>' + r.M.replace(/</g, '&lt;') + '</code>') +
    sat(t('r_yaz'), '2^' + r.us + ' = ' + bin(Math.pow(2, r.us).toLocaleString('en-US').replace(/,/g, ''))) +
    sat(t('r_tasi'), bin(r.Ckisa), r.durum === 'GEVŞEK') +
    sat(t('r_amin'), '2^' + r.aMin, r.durum === 'GEVŞEK') +
    (r.kazanc > 1 ? sat(t('r_kazanc'), '&times;' + r.kazanc, true) : '') +
    '<div style="margin-top:8px"><span class="hk ' + sn + '">' + ad + '</span> &nbsp;<span class="k">' + r.aciklama + '</span></div>';
}

// ---------------------------------------------------------------- kapılar
let KAPI = null;
function kapiKur() {
  KAPI = kule.ozTest();
  $('#kapiPoz').innerHTML = '<div class="ad">' + t('g_poz') + '</div>' + KAPI.poz.map(x =>
    '<div><span class="' + (x.gecti ? 'ok' : 'dus') + '">[' + (x.gecti ? '\u2713' : '\u2717') + ']</span> ' +
    x.ad + ' &middot; C = ' + bin(x.C) + ' &middot; a = 2^' + x.a + '</div>').join('');
  $('#kapiNeg').innerHTML = '<div class="ad">' + t('g_neg') + '</div>' + KAPI.neg.map(x =>
    '<div><span class="' + (x.dustu ? 'ok' : 'dus') + '">[' + (x.dustu ? '\u2713' : '\u2717') + ']</span> ' +
    x.ad + ' <span class="ad">&rarr; ' + (x.sebep || '-') + '</span></div>').join('');
  const o = t('g_ozet').replace('{a}', KAPI.poz.filter(x => x.gecti).length).replace('{b}', KAPI.poz.length)
    .replace('{c}', KAPI.neg.filter(x => x.dustu).length).replace('{d}', KAPI.neg.length)
    .replace('{e}', KAPI.tamam ? t('g_calisir') : t('g_durdu'));
  $('#kapiOzet').innerHTML = o;
}

// ---------------------------------------------------------------- makbuz
async function ozet(metin) {
  const b = new TextEncoder().encode(metin);
  const h = await crypto.subtle.digest('SHA-256', b);
  return Array.from(new Uint8Array(h)).map(x => x.toString(16).padStart(2, '0')).join('');
}
async function makbuzKur() {
  const kutu = $('#makbuzKutu');
  kutu.innerHTML = '<span class="k">' + t('m_bekle') + '</span>';
  const sat = (k, v) => '<div><span class="k">' + k + '</span> &nbsp;<span class="v" style="word-break:break-all">' + v + '</span></div>';
  let motorOz = '-', veriOz = '-';
  try {
    const m = await fetch('motor_kule_v1.js').then(r => r.text()); motorOz = await ozet(m);
    const v = await fetch('veri_kule_v1.js').then(r => r.text()); veriOz = await ozet(v);
  } catch (e) { motorOz = veriOz = '(' + e.message + ')'; }
  kutu.innerHTML =
    sat(t('m_motor') + ' &middot; ' + t('m_ozet'), motorOz) +
    sat(t('m_veri') + ' &middot; ' + t('m_ozet'), veriOz) +
    sat(t('m_tarih'), new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC') +
    sat('kule.SURUM', kule.SURUM);
}

// ---------------------------------------------------------------- dil
function setLang(y) {
  dil = (y === 'tr') ? 'tr' : 'en';
  document.documentElement.lang = dil;
  $$('[data-i18n]').forEach((e) => { const m = METIN[dil][e.getAttribute('data-i18n')]; if (m !== undefined) e.innerHTML = m; });
  $('#langBtn').innerHTML = '&#127760; ' + (dil === 'en' ? 'TR' : 'EN');
  $('#langBtn').setAttribute('aria-label', t('dil_dugme'));
  const adres = ['Akifoltu', String.fromCharCode(64), 'gmail', '.', 'com'].join('');
  $('#eposta').textContent = adres; $('#eposta').href = 'mail' + 'to:' + adres;
  try { localStorage.setItem('mao-lang', dil); } catch (e) {}
  tabloKur(); kapiKur(); olcGirdi(); makbuzKur();
}

// ---------------------------------------------------------------- başlat
function basla() {
  $('#girdi').value = ORNEK.reg09;
  $('#olc').addEventListener('click', olcGirdi);
  $('#ornek1').addEventListener('click', () => { $('#girdi').value = ORNEK.reg09; olcGirdi(); });
  $('#ornek2').addEventListener('click', () => { $('#girdi').value = ORNEK.toffoli; olcGirdi(); });
  $('#ornek3').addEventListener('click', () => { $('#girdi').value = ORNEK.boz; olcGirdi(); });
  let b0 = 'en';
  try { const q = localStorage.getItem('mao-lang');
    if (q === 'tr' || q === 'en') b0 = q;
    else if ((navigator.language || '').toLowerCase().startsWith('tr')) b0 = 'tr'; } catch (e) {}
  $('#langBtn').addEventListener('click', () => setLang(dil === 'en' ? 'tr' : 'en'));
  setLang(b0);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', basla); else basla();
})();
