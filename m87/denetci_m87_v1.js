/* denetci_m87_v1.js — M87* gizleme bedeli makbuzlarının tarayıcı denetçisi.
 * Python koduna dayanmaz: MD5, Python float yazımı, ayrılabilir DFT, alt sınır formülü burada yeniden yazılır.
 * Tarayıcıda Web Worker olarak, Node'da modül olarak çalışır.
 * Makbuz: c = min ‖e‖₂ : ‖W A (s − e)‖₂ ≤ ρ, b + e ≥ 0, F_alt ≤ Σ(b + e) ≤ F_üst. */
"use strict";
(function () {
  // ------------------------------------------------------------------ MD5 (RFC 1321)
  const K = new Int32Array(64), S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
  for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0;
  function md5(bayt) {
    const n = bayt.length, toplam = (((n + 8) >>> 6) + 1) << 6, x = new Uint8Array(toplam);
    x.set(bayt); x[n] = 0x80;
    const bit = n * 8, dv = new DataView(x.buffer);
    dv.setUint32(toplam - 8, bit >>> 0, true); dv.setUint32(toplam - 4, Math.floor(bit / 4294967296), true);
    let a0 = 0x67452301, b0 = 0xefcdab89 | 0, c0 = 0x98badcfe | 0, d0 = 0x10325476;
    const M = new Int32Array(16);
    for (let o = 0; o < toplam; o += 64) {
      for (let j = 0; j < 16; j++) M[j] = dv.getInt32(o + 4 * j, true);
      let A = a0, B = b0, C = c0, D = d0;
      for (let i = 0; i < 64; i++) {
        let F, g;
        if (i < 16) { F = (B & C) | (~B & D); g = i; }
        else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) & 15; }
        else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) & 15; }
        else { F = C ^ (B | ~D); g = (7 * i) & 15; }
        const t = (F + A + K[i] + M[g]) | 0, s = S[(i >> 4) * 4 + (i & 3)];
        A = D; D = C; C = B; B = (B + ((t << s) | (t >>> (32 - s)))) | 0;
      }
      a0 = (a0 + A) | 0; b0 = (b0 + B) | 0; c0 = (c0 + C) | 0; d0 = (d0 + D) | 0;
    }
    let h = "";
    for (const w of [a0, b0, c0, d0]) for (let k = 0; k < 4; k++) h += ((w >>> (8 * k)) & 255).toString(16).padStart(2, "0");
    return h;
  }
  const hex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");

  // ------------------------------------------------------------------ Python float yazımı (repr)
  // JS'in en kısa gidiş-dönüş basamakları Python'unkiyle aynıdır; yalnız biçim farklıdır.
  function pyf(x) {
    if (x === 0) return Object.is(x, -0) ? "-0.0" : "0.0";
    if (!isFinite(x)) return isNaN(x) ? "NaN" : x > 0 ? "Infinity" : "-Infinity";
    let s = String(x), eksi = "";
    if (s[0] === "-") { eksi = "-"; s = s.slice(1); }
    let basamak, us;
    const ei = s.indexOf("e");
    if (ei >= 0) {
      basamak = s.slice(0, ei).replace(".", ""); us = parseInt(s.slice(ei + 1), 10);
    } else {
      const [tam, kes = ""] = s.split(".");
      if (tam !== "0") { basamak = tam + kes; us = tam.length - 1; }
      else { const z = kes.match(/^0*/)[0].length; basamak = kes.slice(z); us = -(z + 1); }
    }
    basamak = basamak.replace(/0+$/, "") || "0";
    if (us < -4 || us >= 16) {
      const m = basamak[0] + (basamak.length > 1 ? "." + basamak.slice(1) : "");
      return eksi + m + "e" + (us < 0 ? "-" : "+") + String(Math.abs(us)).padStart(2, "0");
    }
    if (us >= 0) {
      if (basamak.length <= us + 1) return eksi + basamak + "0".repeat(us + 1 - basamak.length) + ".0";
      return eksi + basamak.slice(0, us + 1) + "." + basamak.slice(us + 1);
    }
    return eksi + "0." + "0".repeat(-us - 1) + basamak;
  }
  function diziMetni(a) {
    const p = new Array(a.length);
    for (let i = 0; i < a.length; i++) p[i] = pyf(a[i]);
    return "[" + p.join(",") + "]";
  }
  // İskelet metnine dizileri geri koy: "§§ad§§" → [ ... ]
  function geriKur(iskelet, diziler) {
    let t = iskelet;
    for (const k of Object.keys(diziler)) t = t.split('"§§' + k + '§§"').join(diziMetni(diziler[k]));
    return t;
  }
  // İskeletteki bir sayının yerine başkasını yaz (bozma denemeleri için)
  function sayiDegistir(iskelet, anahtar, deger) {
    const re = new RegExp('"' + anahtar + '":(-?[0-9.eE+-]+)');
    if (!re.test(iskelet)) throw new Error("anahtar yok: " + anahtar);
    return iskelet.replace(re, '"' + anahtar + '":' + pyf(deger));
  }

  // ------------------------------------------------------------------ veri dosyası (EHT 2019-D01-01 CSV)
  function csvOku(metin, esik = 1e8) {
    const U = [], V = [], SG = [], T = [], T1 = [], T2 = [];
    let hepsi = 0;
    for (const sat of metin.split(/\r?\n/)) {
      if (!sat || sat[0] === "#") continue;
      const p = sat.split(",");
      hepsi++;
      const uu = parseFloat(p[3]), vv = parseFloat(p[4]);
      if (Math.hypot(uu, vv) >= esik) { U.push(uu); V.push(vv); SG.push(parseFloat(p[7])); T.push(parseFloat(p[0])); T1.push(p[1]); T2.push(p[2]); }
    }
    return { U, V, SG, T, T1, T2, hepsi };
  }

  // ------------------------------------------------------------------ ölçüm işlemi (ayrılabilir DFT, üçgen piksel darbesi)
  function darbe(u, v, p) {
    const tek = (om) => (om === 0 ? 1 : (4 / (p * p * om * om)) * Math.sin((p * om) / 2) ** 2);
    return tek(2 * Math.PI * u) * tek(2 * Math.PI * v);
  }
  function koordinat(N, p) {
    const x = new Float64Array(N);
    for (let c = 0; c < N; c++) x[c] = (N / 2 - 0.5 - c) * p;
    return x;
  }
  // V_k = P_k Σ_r Σ_c I[r,c] exp(+2πi (u_k x_c + v_k y_r))
  function ileri(U, V, N, p, img) {
    const x = koordinat(N, p), M = U.length, re = new Float64Array(M), im = new Float64Array(M);
    const cx = new Float64Array(N), sx = new Float64Array(N);
    for (let k = 0; k < M; k++) {
      const a = 2 * Math.PI * U[k], b = 2 * Math.PI * V[k];
      for (let c = 0; c < N; c++) { cx[c] = Math.cos(a * x[c]); sx[c] = Math.sin(a * x[c]); }
      let sr = 0, si = 0;
      for (let r = 0; r < N; r++) {
        let tr = 0, ti = 0;
        const o = r * N;
        for (let c = 0; c < N; c++) { const w = img[o + c]; tr += w * cx[c]; ti += w * sx[c]; }
        const cy = Math.cos(b * x[r]), sy = Math.sin(b * x[r]);
        sr += cy * tr - sy * ti; si += sy * tr + cy * ti;
      }
      const P = darbe(U[k], V[k], p);
      re[k] = P * sr; im[k] = P * si;
    }
    return [re, im];
  }
  // Re(Aᴴ y)
  function eslenik(U, V, N, p, yre, yim) {
    const x = koordinat(N, p), out = new Float64Array(N * N);
    const cx = new Float64Array(N), sx = new Float64Array(N);
    for (let k = 0; k < U.length; k++) {
      const P = darbe(U[k], V[k], p), wr = P * yre[k], wi = P * yim[k];
      const a = 2 * Math.PI * U[k], b = 2 * Math.PI * V[k];
      for (let c = 0; c < N; c++) { cx[c] = Math.cos(a * x[c]); sx[c] = Math.sin(a * x[c]); }
      for (let r = 0; r < N; r++) {
        const cy = Math.cos(b * x[r]), sy = Math.sin(b * x[r]);
        const A = cy * wr + sy * wi, B = cy * wi - sy * wr, o = r * N;
        for (let c = 0; c < N; c++) out[o + c] += cx[c] * A + sx[c] * B;
      }
    }
    return out;
  }
  const nokta = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
  const norm = (a) => Math.sqrt(nokta(a, a));
  const f64 = (tampon, i, n) => new Float64Array(tampon.slice(i * 8 * n, (i + 1) * 8 * n));

  // ------------------------------------------------------------------ bozma denemeleri (negatif kontrol)
  const BOZMA = {
    B1: "bir piksel ×(1+10⁻³)",
    B2: "sertifikanın bir katsayısı ×(1+10⁻³)",
    B3: "alt sınır iddiası ×(1+10⁻³)",
    B4: "üst sınır iddiası ×(1−10⁻³)",
    B5: "değişiklik her yerde ×(1−10⁻³), üst sınır ona göre küçültülmüş",
  };
  const enBuyuk = (a) => { let j = 0; for (let i = 1; i < a.length; i++) if (Math.abs(a[i]) > Math.abs(a[j])) j = i; return j; };
  function boz(tur, d) {
    const { e, p } = d;
    let isk = d.iskelet;
    const iddia = JSON.parse(isk).iddia;
    if (tur === "B1") { const j = enBuyuk(e); e[j] *= 1 + 1e-3; return { isk, yer: j }; }
    if (tur === "B2") { const j = enBuyuk(p); p[j] *= 1 + 1e-3; return { isk, yer: j }; }
    if (tur === "B3") return { isk: sayiDegistir(isk, "alt_Jy", iddia.alt_Jy * (1 + 1e-3)) };
    if (tur === "B4") return { isk: sayiDegistir(isk, "ust_Jy", iddia.ust_Jy * (1 - 1e-3)) };
    if (tur === "B5") { for (let i = 0; i < e.length; i++) e[i] *= 1 - 1e-3; return { isk: sayiDegistir(isk, "ust_Jy", norm(e)) }; }
    throw new Error("bilinmeyen bozma: " + tur);
  }

  // ------------------------------------------------------------------ denetim
  // girdi: { iskelet, arsivSha, csv (Uint8Array), ozellik (ArrayBuffer: s,b), makbuz (ArrayBuffer: e,p,nu),
  //          senaryo (ArrayBuffer: u,v,sigma | null), sha256 (async bayt → hex), bozma (B1..B5 | null), adim (geri çağırma) }
  async function denetle(g) {
    const t0 = Date.now(), adim = g.adim || (() => {});
    const N2 = g.ozellik.byteLength / 16;
    const s = f64(g.ozellik, 0, N2), b = f64(g.ozellik, 1, N2);
    const e = f64(g.makbuz, 0, N2), p = f64(g.makbuz, 1, N2), nu = f64(g.makbuz, 2, N2);
    let iskelet = g.iskelet, bozulan = null;
    if (g.bozma) { const r = boz(g.bozma, { e, p, iskelet }); iskelet = r.isk; bozulan = { tur: g.bozma, yer: r.yer ?? null }; }
    const diziler = { s, b, e, p, nu };
    let sen = null;
    if (g.senaryo) {
      const n = g.senaryo.byteLength / 24;
      sen = { u: f64(g.senaryo, 0, n), v: f64(g.senaryo, 1, n), sigma: f64(g.senaryo, 2, n) };
      Object.assign(diziler, sen);
    }
    const sonuc = [];
    const ekle = (id, ok, deger) => { sonuc.push({ id, ok, deger }); adim({ id, ok, deger }); };

    // D1: makbuz arşivdekiyle bit bit aynı
    const metin = geriKur(iskelet, diziler);
    const sha = await g.sha256(new TextEncoder().encode(metin));
    ekle("D1", sha === g.arsivSha, sha);
    const m = JSON.parse(metin);

    // D2: veri dosyası EHT'nin yayımladığı dosya
    const md5h = md5(g.csv);
    const veri = csvOku(new TextDecoder().decode(g.csv));
    ekle("D2", md5h === m.veri.md5_csv && veri.U.length === m.veri.satir, { md5: md5h, satir: veri.U.length });

    const U = veri.U.slice(), V = veri.V.slice(), SG = veri.SG.slice();
    if (m.sentetik_satirlar) { U.push(...m.sentetik_satirlar.u); V.push(...m.sentetik_satirlar.v); SG.push(...m.sentetik_satirlar.sigma); }
    const N = m.izgara.N, pr = m.izgara.piksel_rad, rho = m.izgara.rho;
    const S = Float64Array.from(m.s), Bb = Float64Array.from(m.b), E = Float64Array.from(m.e), P = Float64Array.from(m.p), NU = Float64Array.from(m.nu);
    const ka = m.kappa_alt, ku = m.kappa_ust;
    let sb = 0; for (const t of Bb) sb += t;
    const a_alt = m.izgara.F_alt - sb, a_ust = m.izgara.F_ust - sb;

    // D3, D4: gizleme görüntüsü fiziksel
    let hmin = Infinity, hsum = 0, hmax = 0;
    for (let i = 0; i < E.length; i++) { const h = Bb[i] + E[i]; hmin = Math.min(hmin, h); hsum += h; hmax = Math.max(hmax, Math.abs(h)); }
    ekle("D3", hmin >= -1e-12 * hmax, hmin);
    ekle("D4", m.izgara.F_alt - 1e-12 <= hsum && hsum <= m.izgara.F_ust + 1e-12, hsum);

    // D5: aynı veri (gürültü içinde)
    const fark = new Float64Array(S.length);
    for (let i = 0; i < S.length; i++) fark[i] = S[i] - E[i];
    const [dr, di] = ileri(U, V, N, pr, fark);
    let d2 = 0;
    for (let k = 0; k < U.length; k++) d2 += (dr[k] * dr[k] + di[k] * di[k]) / (SG[k] * SG[k]);
    const d = Math.sqrt(d2);
    ekle("D5", d <= rho * (1 + 1e-9), { mesafe: d, rho, satir: U.length });

    // D6: üst sınır = ‖e‖
    const ust = norm(E);
    ekle("D6", Math.abs(ust - m.iddia.ust_Jy) <= 1e-9 * Math.max(ust, 1e-30), { hesap: ust, iddia: m.iddia.ust_Jy });

    // D7: sertifika ağırlıkları geçerli
    let numin = Infinity; for (const t of NU) numin = Math.min(numin, t);
    ekle("D7", numin >= 0 && ka >= 0 && ku >= 0, { nu_min: numin, kappa_alt: ka, kappa_ust: ku });

    // D8: alt sınır formülden
    const [qr, qi] = ileri(U, V, N, pr, P);
    const yr = new Float64Array(U.length), yi = new Float64Array(U.length);
    for (let k = 0; k < U.length; k++) { yr[k] = qr[k] / (SG[k] * SG[k]); yi[k] = qi[k] / (SG[k] * SG[k]); }
    const Gp = eslenik(U, V, N, pr, yr, yi);
    const pGp = Math.max(nokta(P, Gp), 0);
    const pay = nokta(Gp, S) - rho * Math.sqrt(pGp) - nokta(NU, Bb) + ka * a_alt - ku * a_ust;
    const vv = new Float64Array(Gp.length);
    for (let i = 0; i < Gp.length; i++) vv[i] = Gp[i] + NU[i] + (ka - ku);
    const payda = norm(vv);
    const alt = payda > 0 && pay > 0 ? pay / payda : 0;
    ekle("D8", Math.abs(alt - m.iddia.alt_Jy) <= 1e-9 * Math.max(alt, 1e-30), { hesap: alt, iddia: m.iddia.alt_Jy });

    // D9: alt ≤ üst
    ekle("D9", alt <= ust * (1 + 1e-12), { alt, ust });

    return {
      gecti: sonuc.every((r) => r.ok), sonuc, bozulan, sure_ms: Date.now() - t0,
      ozet: { ust, alt, bosluk: ust > 0 ? (ust - alt) / ust : 0, mesafe: d, rho, satir: U.length, gercek_satir: veri.U.length, sha, md5: md5h },
    };
  }

  const API = { md5, pyf, diziMetni, geriKur, sayiDegistir, csvOku, ileri, eslenik, darbe, koordinat, denetle, BOZMA, hex };

  if (typeof module !== "undefined" && module.exports) { module.exports = API; return; }

  // ------------------------------------------------------------------ Web Worker
  const onbellek = new Map();
  let B64 = false;          // sayfa .bin yerine .b64.json okuyorsa denetçi de öyle okur
  const b64Cevir = (s) => { const t = atob(s), u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); return u.buffer; };
  async function al(url, tur) {
    const k = tur + ":" + url;
    if (!onbellek.has(k)) {
      const b64 = B64 && tur === "bin" && /\.bin$/.test(url), u = b64 ? url.replace(/\.bin$/, ".b64.json") : url;
      onbellek.set(k, fetch(u, { cache: "force-cache" }).then((r) => {
        if (!r.ok) throw new Error(u + " " + r.status);
        return tur === "json" || b64 ? r.json() : r.arrayBuffer();
      }).then((v) => (b64 ? b64Cevir(v.b64) : v)));
    }
    return onbellek.get(k);
  }
  const sha256 = async (bayt) => hex(await crypto.subtle.digest("SHA-256", bayt));
  self.onmessage = async (olay) => {
    const { kimlik, kok, sc, oz, bozma } = olay.data;
    B64 = olay.data.b64 === true;
    try {
      const [dizin, iskeletler] = await Promise.all([al(kok + "dizin.json", "json"), al(kok + "iskelet.json", "json")]);
      const mk = dizin.makbuzlar[sc + "|" + oz], iskelet = iskeletler[sc + "|" + oz];
      if (!mk || !iskelet) throw new Error("makbuz yok: " + sc + "|" + oz);
      const [csv, ozb, mkb, senb] = await Promise.all([
        al(kok + dizin.veri.dosya, "bin"),
        al(kok + "ozellik/" + oz + ".bin", "bin"),
        al(kok + "makbuz/" + sc + "/" + oz + ".bin", "bin"),
        dizin.senaryolar[sc].n ? al(kok + "senaryo/" + sc + ".bin", "bin") : Promise.resolve(null),
      ]);
      const r = await denetle({
        iskelet, arsivSha: mk.sha256, csv: new Uint8Array(csv), ozellik: ozb, makbuz: mkb, senaryo: senb,
        sha256, bozma, adim: (a) => self.postMessage({ kimlik, adim: a }),
      });
      self.postMessage({ kimlik, bitti: r });
    } catch (hata) {
      self.postMessage({ kimlik, hata: String(hata && hata.message || hata) });
    }
  };
})();
