/* ayristirici_yokluk_v1.js — GÜVENLİ İFADE AYRIŞTIRICI
 * Mehmet Akif Oltulu, 2026. PolyForm Noncommercial 1.0.0
 *
 * Kullanıcının yazdığı matematiksel ifade ASLA eval() ya da new Function() ile
 * çalıştırılmaz. Burada elle yazılmış bir özyinelemeli iniş ayrıştırıcısı ifadeyi
 * bir söz dizimi ağacına (AST) çevirir; ağaç yalnız izin verilen düğümlerden oluşur.
 */
(function (kok) {
'use strict';
const SURUM = 'ayristirici_yokluk_v1.0';

const FONKSIYONLAR = ['sin', 'cos', 'exp', 'sqrt', 'abs'];
const SABITLER = { pi: Math.PI, e: Math.E };

function belirtecle(metin) {
  const bel = [];
  let i = 0;
  const n = metin.length;
  if (n > 2000) throw new Error('ifade çok uzun (en fazla 2000 karakter)');
  while (i < n) {
    const c = metin[i];
    if (c === ' ' || c === '\t' || c === '\n' || c === '\r') { i++; continue; }
    if (c >= '0' && c <= '9' || (c === '.' && metin[i + 1] >= '0' && metin[i + 1] <= '9')) {
      let j = i;
      while (j < n && ((metin[j] >= '0' && metin[j] <= '9') || metin[j] === '.')) j++;
      if (j < n && (metin[j] === 'e' || metin[j] === 'E')) {
        let k = j + 1;
        if (k < n && (metin[k] === '+' || metin[k] === '-')) k++;
        if (k < n && metin[k] >= '0' && metin[k] <= '9') {
          while (k < n && metin[k] >= '0' && metin[k] <= '9') k++;
          j = k;
        }
      }
      const s = metin.slice(i, j);
      const v = Number(s);
      if (!isFinite(v)) throw new Error('geçersiz sayı: ' + s);
      bel.push({ t: 'sayi', v: v, s: s });
      i = j; continue;
    }
    if ((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c === '_') {
      let j = i;
      while (j < n && (/[a-zA-Z0-9_]/).test(metin[j])) j++;
      bel.push({ t: 'ad', v: metin.slice(i, j).toLowerCase() });
      i = j; continue;
    }
    if ('+-*/^(),'.indexOf(c) >= 0) { bel.push({ t: c }); i++; continue; }
    throw new Error('izin verilmeyen karakter: ' + JSON.stringify(c));
  }
  bel.push({ t: 'son' });
  return bel;
}

/** metni AST'ye çevirir. degiskenler: izin verilen değişken adları dizisi. */
function ayristir(metin, degiskenler) {
  const izin = Object.create(null);   // prototip mirasi YOK: 'constructor' vb. sizamaz
  (degiskenler || ['x', 'y']).forEach(function (d) { izin[d.toLowerCase()] = true; });
  const bel = belirtecle(metin);
  let p = 0;
  const bak = function () { return bel[p]; };
  const al = function (t) {
    if (bel[p].t !== t) throw new Error('beklenen "' + t + '", bulunan "' + bel[p].t + '"');
    return bel[p++];
  };

  /** değişken içermeyen bir alt ağacı sayıya katlar; değişken varsa null */
  function sabitKatla(d) {
    switch (d.tur) {
      case 'sayi':   return d.v;
      case 'eksi':   { const v = sabitKatla(d.sol); return v === null ? null : -v; }
      case 'kuvvet': { const v = sabitKatla(d.sol); return v === null ? null : Math.pow(v, d.n); }
      case 'topla': case 'cikar': case 'carp': case 'bol': {
        const x = sabitKatla(d.sol), y = sabitKatla(d.sag);
        if (x === null || y === null) return null;
        return d.tur === 'topla' ? x + y : d.tur === 'cikar' ? x - y : d.tur === 'carp' ? x * y : x / y;
      }
      default: return null;                 // değişken ya da fonksiyon: sabit değil
    }
  }

  function ifade() {                        // toplama / çıkarma
    let d = terim();
    while (bak().t === '+' || bak().t === '-') {
      const op = bel[p++].t;
      d = { tur: op === '+' ? 'topla' : 'cikar', sol: d, sag: terim() };
    }
    return d;
  }
  function terim() {                        // çarpma / bölme
    let d = us();
    while (bak().t === '*' || bak().t === '/') {
      const op = bel[p++].t;
      d = { tur: op === '*' ? 'carp' : 'bol', sol: d, sag: us() };
    }
    return d;
  }
  function us() {                           // kuvvet, sağdan birleşen
    const t = birli();
    if (bak().t === '^') {
      p++;
      const s = us();
      const n = sabitKatla(s);              // us bir SABİT ifade olmalı (2^3^2 gibi)
      if (n === null || !Number.isInteger(n))
        throw new Error('kuvvet yalnız tam sayı (ya da tam sayı veren sabit ifade) olabilir');
      return { tur: 'kuvvet', sol: t, n: n };
    }
    return t;
  }
  function birli() {
    if (bak().t === '-') { p++; return { tur: 'eksi', sol: birli() }; }
    if (bak().t === '+') { p++; return birli(); }
    return atom();
  }
  function atom() {
    const b = bak();
    if (b.t === 'sayi') { p++; return { tur: 'sayi', v: b.v, s: b.s }; }
    if (b.t === '(') { p++; const d = ifade(); al(')'); return d; }
    if (b.t === 'ad') {
      p++;
      if (FONKSIYONLAR.indexOf(b.v) >= 0) {
        al('('); const d = ifade(); al(')');
        return { tur: 'fonk', ad: b.v, sol: d };
      }
      if (Object.prototype.hasOwnProperty.call(SABITLER, b.v))
        return { tur: 'sayi', v: SABITLER[b.v], s: b.v };
      if (izin[b.v]) return { tur: 'degisken', ad: b.v };
      throw new Error('bilinmeyen ad: ' + b.v);
    }
    throw new Error('beklenmeyen "' + b.t + '"');
  }

  const agac = ifade();
  if (bak().t !== 'son') throw new Error('ifadenin sonunda fazlalık var');
  return agac;
}

/** AST'yi aralık aritmetiğiyle değerlendirir. kutu: {x:{a,b}, y:{a,b}, ...} */
function degerlendir(agac, kutu, AR) {
  switch (agac.tur) {
    case 'sayi':      return AR.sabit(agac.v);
    case 'degisken': {
      if (!Object.prototype.hasOwnProperty.call(kutu, agac.ad))
        throw new Error('değişkenin değeri yok: ' + agac.ad);
      const v = kutu[agac.ad];
      if (!v || typeof v.a !== 'number') throw new Error('geçersiz aralık: ' + agac.ad);
      return v;
    }
    case 'topla':  return AR.topla(degerlendir(agac.sol, kutu, AR), degerlendir(agac.sag, kutu, AR));
    case 'cikar':  return AR.cikar(degerlendir(agac.sol, kutu, AR), degerlendir(agac.sag, kutu, AR));
    case 'carp':   return AR.carp(degerlendir(agac.sol, kutu, AR), degerlendir(agac.sag, kutu, AR));
    case 'bol':    return AR.bol(degerlendir(agac.sol, kutu, AR), degerlendir(agac.sag, kutu, AR));
    case 'eksi':   return AR.eksi(degerlendir(agac.sol, kutu, AR));
    case 'kuvvet': return AR.kuvvet(degerlendir(agac.sol, kutu, AR), agac.n);
    case 'fonk': {
      const i = degerlendir(agac.sol, kutu, AR);
      if (agac.ad === 'sin')  return AR.sinus(i);
      if (agac.ad === 'cos')  return AR.kosinus(i);
      if (agac.ad === 'exp')  return AR.usfonk(i);
      if (agac.ad === 'sqrt') return AR.karekok(i);
      if (agac.ad === 'abs')  return AR.mutlak(i);
      throw new Error('bilinmeyen fonksiyon: ' + agac.ad);
    }
    default: throw new Error('bilinmeyen düğüm: ' + agac.tur);
  }
}

/** AST'yi tek satır kanonik metne çevirir — sertifikaya bu yazılır. */
function yaz(agac) {
  switch (agac.tur) {
    case 'sayi':      return agac.s !== undefined ? String(agac.s) : String(agac.v);
    case 'degisken':  return agac.ad;
    case 'topla':     return '(' + yaz(agac.sol) + '+' + yaz(agac.sag) + ')';
    case 'cikar':     return '(' + yaz(agac.sol) + '-' + yaz(agac.sag) + ')';
    case 'carp':      return '(' + yaz(agac.sol) + '*' + yaz(agac.sag) + ')';
    case 'bol':       return '(' + yaz(agac.sol) + '/' + yaz(agac.sag) + ')';
    case 'eksi':      return '(-' + yaz(agac.sol) + ')';
    case 'kuvvet':    return '(' + yaz(agac.sol) + '^' + agac.n + ')';
    case 'fonk':      return agac.ad + '(' + yaz(agac.sol) + ')';
    default: throw new Error('bilinmeyen düğüm: ' + agac.tur);
  }
}

const API = { SURUM, ayristir, degerlendir, yaz, FONKSIYONLAR, SABITLER };
if (typeof module !== 'undefined' && module.exports) module.exports = API;
else kok.YoklukAyristirici = API;
})(typeof self !== 'undefined' ? self : this);
