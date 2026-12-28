/* aralik_yokluk_v1.js — DIŞA YUVARLAMALI ARALIK ARİTMETİĞİ
 * Mehmet Akif Oltulu, 2026. PolyForm Noncommercial 1.0.0
 *
 * Her işlemde sonuç bir ULP dışa genişletilir (alt sınır aşağı, üst sınır yukarı).
 * Böylece gerçek değer HER ZAMAN döndürülen aralığın içindedir — kayan nokta
 * yuvarlaması lehimize değil, aleyhimize çalışır. İspat bunun üstüne kurulur.
 */
(function (kok) {
'use strict';
const SURUM = 'aralik_yokluk_v1.0';

// ---- bir ULP aşağı / yukarı (IEEE754 bit düzeyinde) ----
const _b = new ArrayBuffer(8);
const _f = new Float64Array(_b);
const _i = new BigInt64Array(_b);

function asagi(x) {                      // x'ten kesinlikle küçük en yakın sayı
  if (Number.isNaN(x)) return NaN;
  if (x === -Infinity) return -Infinity;
  if (x === 0) return -Number.MIN_VALUE;
  _f[0] = x;
  _i[0] += (x > 0 ? -1n : 1n);
  return _f[0];
}
function yukari(x) {                     // x'ten kesinlikle büyük en yakın sayı
  if (Number.isNaN(x)) return NaN;
  if (x === Infinity) return Infinity;
  if (x === 0) return Number.MIN_VALUE;
  _f[0] = x;
  _i[0] += (x > 0 ? 1n : -1n);
  return _f[0];
}

// ---- aralık: [a, b] ----
function A(a, b) { return { a: a, b: (b === undefined ? a : b) }; }
function sabit(x) { return { a: x, b: x }; }           // tam temsil edilen sayı
const BOS = { a: NaN, b: NaN };
function bos(i) { return Number.isNaN(i.a) || Number.isNaN(i.b) || i.a > i.b; }
function genislik(i) { return i.b - i.a; }
function orta(i) {
  if (!isFinite(i.a) || !isFinite(i.b)) return 0;
  const m = (i.a + i.b) / 2;
  return (m >= i.a && m <= i.b) ? m : i.a;
}

// ---- dört işlem, hepsi dışa yuvarlamalı ----
function topla(x, y) { return { a: asagi(x.a + y.a), b: yukari(x.b + y.b) }; }
function cikar(x, y) { return { a: asagi(x.a - y.b), b: yukari(x.b - y.a) }; }
function eksi(x)     { return { a: -x.b, b: -x.a }; }   // işaret çevirme tamdır

function carp(x, y) {
  const p = [x.a * y.a, x.a * y.b, x.b * y.a, x.b * y.b];
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < 4; i++) {
    if (Number.isNaN(p[i])) return BOS;                 // 0 * Inf gibi
    if (p[i] < lo) lo = p[i];
    if (p[i] > hi) hi = p[i];
  }
  return { a: asagi(lo), b: yukari(hi) };
}

function bol(x, y) {
  if (y.a <= 0 && y.b >= 0) return { a: -Infinity, b: Infinity };  // sıfır içeriyor
  const p = [x.a / y.a, x.a / y.b, x.b / y.a, x.b / y.b];
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < 4; i++) {
    if (Number.isNaN(p[i])) return BOS;
    if (p[i] < lo) lo = p[i];
    if (p[i] > hi) hi = p[i];
  }
  return { a: asagi(lo), b: yukari(hi) };
}

// ---- tam sayı kuvvet: tekrarlı çarpma DEĞİL, monotonluktan tam kural ----
function kuvvet(x, n) {
  if (!Number.isInteger(n)) return BOS;
  if (n === 0) return sabit(1);
  if (n < 0) return bol(sabit(1), kuvvet(x, -n));
  if (n % 2 === 1) {                                     // tek üs: artan
    return { a: asagi(Math.pow(x.a, n)), b: yukari(Math.pow(x.b, n)) };
  }
  // çift üs: |.| üzerinden
  if (x.a >= 0) return { a: asagi(Math.pow(x.a, n)), b: yukari(Math.pow(x.b, n)) };
  if (x.b <= 0) return { a: asagi(Math.pow(x.b, n)), b: yukari(Math.pow(x.a, n)) };
  const m = Math.max(-x.a, x.b);
  return { a: 0, b: yukari(Math.pow(m, n)) };            // 0 tam alt sınır
}

function karekok(x) {
  if (x.b < 0) return BOS;
  const a = x.a < 0 ? 0 : x.a;
  return { a: asagi(Math.sqrt(a)), b: yukari(Math.sqrt(x.b)) };
}
function usfonk(x) { return { a: asagi(Math.exp(x.a)), b: yukari(Math.exp(x.b)) }; }
function mutlak(x) {
  if (x.a >= 0) return { a: x.a, b: x.b };
  if (x.b <= 0) return { a: -x.b, b: -x.a };
  return { a: 0, b: Math.max(-x.a, x.b) };
}

// ---- sin / cos: periyot taraması, geniş aralıkta güvenli zarf ----
const IKIPI_ALT = 6.283185307179586;                      // < 2π
function _trig(x, fn, tepeler) {
  if (genislik(x) >= IKIPI_ALT) return { a: -1, b: 1 };   // tam tur: zarf
  let lo = Math.min(fn(x.a), fn(x.b));
  let hi = Math.max(fn(x.a), fn(x.b));
  // uç noktaları ara: fn'in ±1 yaptığı noktalar aralıkta mı
  for (let j = 0; j < tepeler.length; j++) {
    const faz = tepeler[j].faz, deger = tepeler[j].deger;
    // k*2π + faz noktaları
    const k0 = Math.floor((x.a - faz) / IKIPI_ALT) - 1;
    for (let k = k0; k <= k0 + 3; k++) {
      const t = k * IKIPI_ALT + faz;
      if (t >= x.a && t <= x.b) { if (deger < lo) lo = deger; if (deger > hi) hi = deger; }
    }
  }
  lo = asagi(lo); hi = yukari(hi);
  return { a: lo < -1 ? -1 : lo, b: hi > 1 ? 1 : hi };
}
const PI_YARIM = Math.PI / 2;
function sinus(x) { return _trig(x, Math.sin, [{ faz: PI_YARIM, deger: 1 }, { faz: -PI_YARIM, deger: -1 }]); }
function kosinus(x) { return _trig(x, Math.cos, [{ faz: 0, deger: 1 }, { faz: Math.PI, deger: -1 }]); }

// ---- hüküm kapıları ----
function kesinPozitif(x) { return !bos(x) && x.a > 0; }   // aralığın TAMAMI > 0
function kesinNegatif(x) { return !bos(x) && x.b < 0; }
function sifirIcerir(x) { return !bos(x) && x.a <= 0 && x.b >= 0; }

const API = {
  SURUM, A, sabit, BOS, bos, genislik, orta,
  asagi, yukari,
  topla, cikar, eksi, carp, bol, kuvvet, karekok, usfonk, mutlak, sinus, kosinus,
  kesinPozitif, kesinNegatif, sifirIcerir
};
if (typeof module !== 'undefined' && module.exports) module.exports = API;
else kok.YoklukAralik = API;
})(typeof self !== 'undefined' ? self : this);
