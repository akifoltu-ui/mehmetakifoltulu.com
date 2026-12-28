/* ispat_yokluk_v1.js — ARALIKLI DAL-SINIR YOKLUK İSPATLAYICISI
 * Mehmet Akif Oltulu, 2026. PolyForm Noncommercial 1.0.0
 *
 * İDDİA: verilen alanda f(x,y) > eşik HER YERDE doğrudur, yani f <= eşik
 * çözümü YOKTUR. İspat, alanı kutulara bölüp her kutuda f'in aralık değerinin
 * tamamının eşiğin üstünde kaldığını göstermekle yapılır.
 *
 * SERTİFİKA = BÖLME AĞACI. Yapraklar kök kutuyu boşluksuz kaplar; kapsama
 * ağacın kendisinden çıkar, ayrıca iddia edilmez. Denetçi ağacı yeniden
 * oynatır, her yaprağın kutusunu kendi hesaplar ve kesin pozitifliği sınar.
 */
(function (kok) {
'use strict';
const SURUM = 'ispat_yokluk_v1.0';

const AR  = (typeof require !== 'undefined') ? require('./aralik_yokluk_v1.js')      : kok.YoklukAralik;
const AY  = (typeof require !== 'undefined') ? require('./ayristirici_yokluk_v1.js') : kok.YoklukAyristirici;

const YAPRAK = 'L';

function kutuKopya(k) {
  const y = {};
  for (const ad in k) y[ad] = { a: k[ad].a, b: k[ad].b };
  return y;
}

/** en geniş kenarı seçer; eşitlikte en küçük indis (belirlenimci) */
function bolunecekEksen(kutu, adlar) {
  let en = -1, g = -Infinity;
  for (let i = 0; i < adlar.length; i++) {
    const w = AR.genislik(kutu[adlar[i]]);
    if (w > g) { g = w; en = i; }
  }
  return en;
}

/** kutuyu i. eksende ortadan ikiye böler; iki parça orta noktayı paylaşır (boşluk yok) */
function bol(kutu, adlar, i) {
  const ad = adlar[i], d = kutu[ad], m = AR.orta(d);
  const sol = kutuKopya(kutu), sag = kutuKopya(kutu);
  sol[ad] = { a: d.a, b: m };
  sag[ad] = { a: m,   b: d.b };
  return [sol, sag];
}

/**
 * İspatı koşturur.
 *  ifadeMetni : "x^2 + y^2 - 1" gibi
 *  alan       : { x:[-2,2], y:[-2,2] }
 *  esik       : f > esik kanıtlanacak (varsayılan 0)
 *  butce      : { kutu: 200000, derinlik: 60 }
 *  ciz        : (kutu, karar, derinlik) => void   — animasyon için, isteğe bağlı
 */
function ispatla(ifadeMetni, alan, esik, butce, ciz) {
  const adlar = Object.keys(alan).sort();
  const agacDugum = AY.ayristir(ifadeMetni, adlar);
  const kanonik = AY.yaz(agacDugum);
  const E = (esik === undefined || esik === null) ? 0 : esik;
  const B = Object.assign({ kutu: 200000, derinlik: 60 }, butce || {});

  const kokKutu = {};
  adlar.forEach(function (ad) { kokKutu[ad] = { a: alan[ad][0], b: alan[ad][1] }; });

  const esikAralik = AR.sabit(E);
  const kodlar = [];                    // ağacın ön-sıralı kodu
  let kutuSayisi = 0, yaprak = 0, enDerin = 0, karsiOrnek = null;
  let butceAsti = false;

  function f(kutu) {
    const v = AY.degerlendir(agacDugum, kutu, AR);
    return AR.cikar(v, esikAralik);     // f - esik
  }

  // yinelemesiz: açık yığın (derin özyineleme tarayıcıda çöker)
  const yigin = [{ kutu: kokKutu, d: 0 }];
  while (yigin.length) {
    if (kutuSayisi >= B.kutu) { butceAsti = true; break; }
    const it = yigin.pop();
    kutuSayisi++;
    if (it.d > enDerin) enDerin = it.d;
    const v = f(it.kutu);

    if (AR.bos(v)) {                    // tanımsız (0'a bölme vb.) — karar veremeyiz
      kodlar.push(YAPRAK); yaprak++;
      if (ciz) ciz(it.kutu, 'belirsiz', it.d);
      butceAsti = true;                 // kesin hüküm veremeyiz
      continue;
    }
    if (AR.kesinPozitif(v)) {           // bu kutuda çözüm KESİNLİKLE yok
      kodlar.push(YAPRAK); yaprak++;
      if (ciz) ciz(it.kutu, 'muhurlu', it.d);
      continue;
    }
    if (AR.kesinNegatif(v)) {           // bu kutunun TAMAMI eşiğin altında: çözüm VAR
      karsiOrnek = kutuKopya(it.kutu);
      if (ciz) ciz(it.kutu, 'karsiornek', it.d);
      break;
    }
    if (it.d >= B.derinlik) {           // bölemiyoruz, karar veremiyoruz
      kodlar.push(YAPRAK); yaprak++;
      if (ciz) ciz(it.kutu, 'belirsiz', it.d);
      butceAsti = true;
      continue;
    }
    const eks = bolunecekEksen(it.kutu, adlar);
    const ik = bol(it.kutu, adlar, eks);
    if (AR.genislik(ik[0][adlar[eks]]) <= 0 || AR.genislik(ik[1][adlar[eks]]) <= 0) {
      kodlar.push(YAPRAK); yaprak++;    // kayan nokta tabanına indik, daha bölünemiyor
      if (ciz) ciz(it.kutu, 'belirsiz', it.d);
      butceAsti = true;
      continue;
    }
    kodlar.push(String(eks));
    yigin.push({ kutu: ik[1], d: it.d + 1 });   // sağ önce → sol üstte (ön-sıra korunur)
    yigin.push({ kutu: ik[0], d: it.d + 1 });
  }

  let karar;
  if (karsiOrnek) karar = 'VAR';
  else if (butceAsti) karar = 'BELIRSIZ';
  else karar = 'YOK';

  return {
    karar: karar,
    ifade: kanonik,
    degiskenler: adlar,
    alan: alan,
    esik: E,
    agac: (karar === 'YOK') ? kodlar.join('') : null,
    kutu_sayisi: kutuSayisi,
    yaprak_sayisi: yaprak,
    derinlik: enDerin,
    karsi_ornek: karsiOrnek ? (function () {
      const o = {};
      adlar.forEach(function (ad) { o[ad] = [karsiOrnek[ad].a, karsiOrnek[ad].b]; });
      return o;
    })() : null,
    butce: B
  };
}

/**
 * BAĞIMSIZ DENETİM — ağacı yeniden oynatır.
 * İspatlayıcıyı hiç çağırmaz; yalnız ağaç kodunu, ifadeyi ve alanı kullanır.
 * Yaprakların kök kutuyu kapladığı ağacın yapısından gelir, ayrıca iddia edilmez.
 */
function denetle(sertifika) {
  const sonuc = { gecerli: false, yaprak: 0, dugum: 0, sebep: '' };
  try {
    if (!sertifika || sertifika.karar !== 'YOK' || typeof sertifika.agac !== 'string')
      { sonuc.sebep = 'ağaç yok ya da karar YOK değil'; return sonuc; }
    const adlar = sertifika.degiskenler.slice().sort();
    const agacDugum = AY.ayristir(sertifika.ifade, adlar);
    const esikAralik = AR.sabit(sertifika.esik);
    const kod = sertifika.agac;
    let p = 0;

    const kokKutu = {};
    adlar.forEach(function (ad) {
      kokKutu[ad] = { a: sertifika.alan[ad][0], b: sertifika.alan[ad][1] };
    });

    let enDerin = 0;
    const yigin = [{ k: kokKutu, d: 0 }];
    while (yigin.length) {
      if (p >= kod.length) { sonuc.sebep = 'ağaç kodu erken bitti'; return sonuc; }
      const it = yigin.pop();
      const kutu = it.k;
      if (it.d > enDerin) enDerin = it.d;
      const c = kod[p++];
      sonuc.dugum++;
      if (c === YAPRAK) {
        const v = AR.cikar(AY.degerlendir(agacDugum, kutu, AR), esikAralik);
        if (!AR.kesinPozitif(v)) {
          sonuc.sebep = 'yaprak kutusunda kesin pozitiflik yok (yaprak #' + (sonuc.yaprak + 1) + ')';
          return sonuc;
        }
        sonuc.yaprak++;
        continue;
      }
      const eks = Number(c);
      if (!(eks >= 0 && eks < adlar.length)) { sonuc.sebep = 'geçersiz eksen kodu: ' + c; return sonuc; }
      const ik = bol(kutu, adlar, eks);
      yigin.push({ k: ik[1], d: it.d + 1 });
      yigin.push({ k: ik[0], d: it.d + 1 });
    }
    if (p !== kod.length) { sonuc.sebep = 'ağaç kodunda fazlalık var'; return sonuc; }
    // bildirilen yaprak sayisi agactan yeniden sayilanla tutmali (Python ve Rust dogrulayicilarla ayni kapi)
    if (typeof sertifika.yaprak_sayisi === 'number' && sertifika.yaprak_sayisi !== sonuc.yaprak) {
      sonuc.sebep = 'yaprak sayısı tutmadı: bildirilen ' + sertifika.yaprak_sayisi + ', bulunan ' + sonuc.yaprak;
      return sonuc;
    }
    if (typeof sertifika.kutu_sayisi === 'number' && sertifika.kutu_sayisi !== sonuc.dugum) {
      sonuc.sebep = 'kutu sayısı tutmadı: bildirilen ' + sertifika.kutu_sayisi + ', bulunan ' + sonuc.dugum;
      return sonuc;
    }
    if (typeof sertifika.derinlik === 'number' && sertifika.derinlik !== enDerin) {
      sonuc.sebep = 'derinlik tutmadı: bildirilen ' + sertifika.derinlik + ', bulunan ' + enDerin;
      return sonuc;
    }
    sonuc.derinlik = enDerin;
    sonuc.gecerli = true;
    return sonuc;
  } catch (e) {
    sonuc.sebep = 'denetim hatası: ' + e.message;
    return sonuc;
  }
}

/** kanonik JSON — motor_yokluk_v1 ile AYNI kural (sıralı anahtar) */
function kanonik(x) {
  if (Array.isArray(x)) return '[' + x.map(kanonik).join(',') + ']';
  if (x !== null && typeof x === 'object')
    return '{' + Object.keys(x).sort().map(function (k) { return JSON.stringify(k) + ':' + kanonik(x[k]); }).join(',') + '}';
  return JSON.stringify(x);
}

async function sha256(metin) {
  const b = new TextEncoder().encode(metin);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', b));
    let s = ''; for (const x of h) s += x.toString(16).padStart(2, '0');
    return s;
  }
  const c = require('crypto');
  return c.createHash('sha256').update(Buffer.from(b)).digest('hex');
}

/** ispatla() sonucundan mühürlü sertifika kurar */
async function muhurle(sonuc) {
  if (sonuc.karar !== 'YOK') throw new Error('yalnız YOK kararı mühürlenir');
  const govde = {
    tur: 'yokluk-ispat/v1',
    ifade: sonuc.ifade,
    degiskenler: sonuc.degiskenler,
    alan: sonuc.alan,
    esik: sonuc.esik,
    karar: 'YOK',
    agac: sonuc.agac,
    yaprak_sayisi: sonuc.yaprak_sayisi,
    kutu_sayisi: sonuc.kutu_sayisi,
    derinlik: sonuc.derinlik,
    surum: SURUM
  };
  const muhur = await sha256(kanonik(govde));
  return { govde: govde, muhur: muhur };
}

/** mühürlü sertifikayı denetler: önce mühür, sonra ağaç */
async function denetleMuhurlu(sert) {
  const r = { muhur_tuttu: false, agac_gecerli: false, yaprak: 0, dugum: 0, sebep: '' };
  if (!sert || !sert.govde || typeof sert.muhur !== 'string') { r.sebep = 'biçim: gövde ya da mühür yok'; return r; }
  const h = await sha256(kanonik(sert.govde));
  r.muhur_tuttu = (h === sert.muhur);
  if (!r.muhur_tuttu) { r.sebep = 'mühür tutmadı'; return r; }
  const d = denetle(sert.govde);
  r.agac_gecerli = d.gecerli; r.yaprak = d.yaprak; r.dugum = d.dugum; r.sebep = d.sebep;
  return r;
}

const API = { SURUM, ispatla, denetle, bol, bolunecekEksen, kanonik, sha256, muhurle, denetleMuhurlu };
if (typeof module !== 'undefined' && module.exports) module.exports = API;
else kok.YoklukIspat = API;
})(typeof self !== 'undefined' ? self : this);
