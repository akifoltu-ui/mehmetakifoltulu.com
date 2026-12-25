/* baglama_tarayici_v1 — baglama_denetci_v1 için tarayıcı ortamı · Browser environment for baglama_denetci_v1
 * Mehmet Akif Oltulu, 2026. Tüm hakları saklıdır.
 *
 * baglama_denetci_v1.js'nin Node ortamKur işlevinin tarayıcı karşılığı; denetçinin kendisi değişmez.
 * Sözlük dosyaları bayt olarak alınır, UTF-8 olarak açılır (BOM korunur, Node Buffer.toString('utf8') gibi),
 * denetçinin kendi sozlukAc işleviyle kurulur; parmak izleri (MD5, SHA-256, biçim sayısı) aynı alan adlarıyla verilir.
 * Denetçi bu parmak izlerini kural setindekilerle kıyaslar: farklı bir sözlükle bütün makbuzlar 'surum' kaleminde düşer.
 * MD5 tarayıcıda olmadığı için RFC 1321 burada yazıldı; SHA-256 platformun crypto.subtle işlevinden gelir.
 */
(function (kok) {
'use strict';
const SURUM = 'baglama_tarayici_v1';
const K = [0xd76aa478, 0xe8c7b756, 0x242070db, 0xc1bdceee, 0xf57c0faf, 0x4787c62a, 0xa8304613, 0xfd469501, 0x698098d8, 0x8b44f7af, 0xffff5bb1, 0x895cd7be,
  0x6b901122, 0xfd987193, 0xa679438e, 0x49b40821, 0xf61e2562, 0xc040b340, 0x265e5a51, 0xe9b6c7aa, 0xd62f105d, 0x02441453, 0xd8a1e681, 0xe7d3fbc8,
  0x21e1cde6, 0xc33707d6, 0xf4d50d87, 0x455a14ed, 0xa9e3e905, 0xfcefa3f8, 0x676f02d9, 0x8d2a4c8a, 0xfffa3942, 0x8771f681, 0x6d9d6122, 0xfde5380c,
  0xa4beea44, 0x4bdecfa9, 0xf6bb4b60, 0xbebfbc70, 0x289b7ec6, 0xeaa127fa, 0xd4ef3085, 0x04881d05, 0xd9d4d039, 0xe6db99e5, 0x1fa27cf8, 0xc4ac5665,
  0xf4292244, 0x432aff97, 0xab9423a7, 0xfc93a039, 0x655b59c3, 0x8f0ccc92, 0xffeff47d, 0x85845dd1, 0x6fa87e4f, 0xfe2ce6e0, 0xa3014314, 0x4e0811a1,
  0xf7537e82, 0xbd3af235, 0x2ad7d2bb, 0xeb86d391];
const S = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];
const hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
function md5(b) {   // RFC 1321; Uint8Array → onaltılık
  const n = b.length, L = (((n + 8) >>> 6) + 1) * 64, m = new Uint8Array(L); m.set(b); m[n] = 0x80;
  const dv = new DataView(m.buffer), bit = n * 8; dv.setUint32(L - 8, bit >>> 0, true); dv.setUint32(L - 4, Math.floor(bit / 4294967296), true);
  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476; const M = new Uint32Array(16);
  for (let o = 0; o < L; o += 64) {
    for (let i = 0; i < 16; i++) M[i] = dv.getUint32(o + 4 * i, true);
    let A = a0, B = b0, C = c0, D = d0;
    for (let i = 0; i < 64; i++) {
      let F, g;
      if (i < 16) { F = (B & C) | (~B & D); g = i; } else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
      else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; } else { F = C ^ (B | ~D); g = (7 * i) % 16; }
      F = (F + A + K[i] + M[g]) >>> 0; A = D; D = C; C = B; B = (B + ((F << S[i]) | (F >>> (32 - S[i])))) >>> 0;
    }
    a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
  }
  const out = new Uint8Array(16), ov = new DataView(out.buffer); ov.setUint32(0, a0, true); ov.setUint32(4, b0, true); ov.setUint32(8, c0, true); ov.setUint32(12, d0, true);
  return hex(out);
}
async function sha256(b) {
  if (typeof crypto !== 'undefined' && crypto.subtle) return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', b)));
  return require('crypto').createHash('sha256').update(b).digest('hex');
}
async function ortamKur(aff, dic, HAL_DENETCI, HAL_HEDEF) {   // aff, dic: Uint8Array
  const B = kok.BAGLAMA_DENETCI, ac = (x) => new TextDecoder('utf-8', { ignoreBOM: true }).decode(x);
  if (!B || !B.ic || typeof B.ic.sozlukAc !== 'function') throw new Error('baglama_denetci_v1 yuklu degil');
  const D = B.ic.sozlukAc(ac(aff), ac(dic));
  return { D, HAL_DENETCI, HAL_HEDEF, sozluk: { aff_md5: md5(aff), dic_md5: md5(dic), aff_sha256: await sha256(aff), dic_sha256: await sha256(dic), bicim: D.size } };
}
const BAGLAMA_TARAYICI = { SURUM, ortamKur, md5 };
kok.BAGLAMA_TARAYICI = BAGLAMA_TARAYICI;
if (typeof module !== 'undefined' && module.exports) module.exports = BAGLAMA_TARAYICI;
})(typeof globalThis !== 'undefined' ? globalThis : this);
