/* lab_kararlilik_v1.js — Kararlılık Sertifikası sayfası. Hesap arka plan işçisinde (motor + ayrı denetçi) yapılır; bu dosya yalnız çizer.
 * Mehmet Akif Oltulu, 2026. Tüm hakları saklıdır. */
"use strict";
(function () {
  const $ = (s) => document.querySelector(s), $$ = (s) => Array.from(document.querySelectorAll(s));
  const VERI = new URL("veri/", location.href).href;
  const RENK = { altin: "#d28e05", altin2: "#f0b35a", mavi: "#338ced", kritik: "#dc3c3d", yesil: "#3fd25a", gri: "#6f7f90", metin: "#97a6b6", silik: "#3a4452", bas: "#f1f4f8", zemin: "#0b0e14" };
  let dil = "en";
  const t = (k, o) => { let s = (METIN[dil] && METIN[dil][k]) ?? METIN.en[k] ?? k; for (const a in o || {}) s = s.split("{" + a + "}").join(o[a]); return s; };
  const yerel = () => (dil === "tr" ? "tr-TR" : "en-US");
  const say = (x, d) => new Intl.NumberFormat(yerel(), { minimumFractionDigits: d, maximumFractionDigits: d }).format(x);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const sure = (ms) => (ms < 1 ? "< 1 ms" : ms < 1000 ? say(ms, 0) + " ms" : say(ms / 1000, 2) + " s");
  const cogul = (n) => (dil === "en" && n !== 1 ? "s" : "");
  const yuzde = (metin) => (dil === "tr" ? "%" + metin : metin + " %");
  // sayfadaki sınav sayıları: sinav_tam_v1.py koşum kaydından (kayit/sinav_tam_v1.log)
  const SINAV = { bilinen: 2500, bilinenDogru: 2500, ornek: 29362 };

  // ------------------------------------------------------------ hesap katmanı: önce arka plan işçisi; açılamazsa aynı kod sayfada
  let sayac = 0, isci = null; const bekleyen = new Map();
  const betikYukle = (ad) => new Promise((coz, red) => { const b = document.createElement("script"); b.src = ad; b.onload = coz; b.onerror = () => red(new Error(ad)); document.head.appendChild(b); });
  let yerelSoz = null;
  const sayfaIci = () => (yerelSoz = yerelSoz || betikYukle("motor_kararlilik_v1.js").then(() => betikYukle("denetci_kararlilik_v1.js")).then(() => betikYukle("isci_kararlilik_v1.js")));
  const isciHazir = new Promise((coz) => {
    try {
      isci = new Worker("isci_kararlilik_v1.js");
      const zaman = setTimeout(() => coz(false), 4000);
      isci.onmessage = (ev) => { const g = ev.data; if (g.is === "ping") { clearTimeout(zaman); coz(true); return; } const f = bekleyen.get(g.kimlik); if (f) { bekleyen.delete(g.kimlik); f(g); } };
      isci.onerror = () => { clearTimeout(zaman); coz(false); };
      isci.postMessage({ is: "ping", kimlik: 0 });
    } catch (e) { coz(false); }
  });
  async function sor(is, veri) {
    const kimlik = ++sayac, ileti = Object.assign({ is, kimlik }, veri);
    if (await isciHazir) return new Promise((coz) => { bekleyen.set(kimlik, coz); isci.postMessage(ileti); });
    await sayfaIci(); return window.KararlilikIsci.isle(ileti);
  }

  // ------------------------------------------------------------ biçim yardımcıları
  const UST = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "-": "⁻", "−": "⁻" };
  const ust = (n) => String(n).split("").map((c) => UST[c] || c).join("");
  const ALT = { "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄", "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉" };
  const altY = (n) => String(n).split("").map((c) => ALT[c] || c).join("");
  const usYaz = (x) => String(x).replace(/×10\^\(?([−-]?\d+)\)?/g, (m, e) => "×10" + ust(e)).replace(/^-/, "−");
  const ondalik = (s) => { s = String(s).replace(/^-/, "−"); if (dil === "tr") s = s.replace(/(\d)\.(\d)/g, "$1,$2"); return usYaz(s); };
  const kesirGoster = (s) => { s = String(s); if (s.length > 40) s = s.slice(0, 18) + "…" + s.slice(-10); return ondalik(s.replace("/", "⁄")); };
  const HATA = [[/^bos ifade/, "e_bos"], [/^sayi okunamadi: (.*)/, "e_sayi"], [/^sayi bekleniyordu/, "e_sayi"], [/^derece siniri asildi \(en fazla (\d+)\)/, "e_derece"],
    [/^beklenmeyen karakter "(.*)"/, "e_karakter"], [/^ondalik icin nokta/, "e_virgul"], [/^iki sayi arasinda/, "e_eksik"], [/^yalniz sabite bolunebilir/, "e_bolme"],
    [/^pay sifir/, "e_pay"], [/^payda en az/, "e_payda"], [/^kazanc okunamadi: (.*)/, "e_kazanc"], [/^derece en az 1/, "e_derece1"]];
  function hataCevir(h) {
    let alan = ""; const m0 = String(h).match(/^\[(N|D|p)\] (.*)$/); if (m0) { alan = m0[1] === "p" ? "p(s)" : m0[1] + "(s)"; h = m0[2]; }
    const konum = (h.match(/\(konum (\d+)\)/) || [])[1];
    let metin = null;
    for (const [k, a] of HATA) { const m = h.match(k); if (m) { metin = t(a, { c: m[1] || "" }); break; } }
    if (!metin) metin = t("e_genel", { c: h });
    return (alan ? alan + ": " : "") + metin + (konum ? " " + t("he_konum", { k: konum }) : "");
  }
  const tik = '<svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="8" fill="none" stroke="#3fd25a" stroke-width="1.5"/><path d="M5 9.4l2.6 2.6L13 6.6" fill="none" stroke="#3fd25a" stroke-width="1.8"/></svg>';
  const carpi = '<svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="8" fill="none" stroke="#ff6b6b" stroke-width="1.5"/><path d="M6 6l6 6M12 6l-6 6" fill="none" stroke="#ff6b6b" stroke-width="1.8"/></svg>';
  function isaretCiz(el, isaretler, enFazla) {
    const n = isaretler.length, gorunur = n > enFazla ? isaretler.slice(0, enFazla) : isaretler;
    el.innerHTML = gorunur.map((s, k) => `<i class="${s > 0 ? "art" : s < 0 ? "eks" : "sif"}" title="${k + 1}">${s > 0 ? "+" : s < 0 ? "−" : "0"}</i>`).join("") + (n > enFazla ? `<span class="fazla">+${n - enFazla}</span>` : "");
    el.classList.toggle("kucuk", n > 14);
  }
  function tuval(cv, oran) {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const w = Math.max(220, Math.round(cv.getBoundingClientRect().width || cv.parentElement.clientWidth || 400)), h = Math.round(w * oran);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { g, W: w, H: h };
  }
  const yazi = (px, kalin) => `${kalin ? 500 : 400} ${px}px 'Space Grotesk', system-ui, sans-serif`;
  const tikYaz = (v) => { const a = Math.abs(v); if (a === 0) return "0"; if (a >= 1e5 || a < 1e-5) return ondalik(v.toExponential(1).replace("e", "×10^").replace("+", "")); return ondalik(Number(v.toPrecision(3)).toString()); };
  function adimlar(lo, hi, n) { if (!(hi > lo)) return [lo]; const ham = (hi - lo) / Math.max(1, n); const us = Math.pow(10, Math.floor(Math.log10(ham))); const k = [1, 2, 2.5, 5, 10].find((x) => x * us >= ham) * us; const r = []; for (let v = Math.ceil(lo / k) * k; v <= hi + 1e-12 * k; v += k) r.push(Math.abs(v) < k * 1e-9 ? 0 : v); return r; }

  // ------------------------------------------------------------ giriş şekli: 16 modlu yapı (kesin) ve 64 bitlik hâli
  let kahraman = null;
  function girisCiz() {
    const cv = $("#c-giris"); if (!cv) return;
    const dar = cv.getBoundingClientRect().width < 520;
    const alt = cv.parentElement && cv.parentElement.querySelector("figcaption"); // paneller dar ekranda üst üste, genişte yan yana: yazı yerleşime uyar
    if (alt) alt.textContent = t(dar ? "giris_alt_dik" : "giris_alt");
    if (!kahraman) return;
    const { g, W, H } = tuval(cv, dar ? 1.18 : 0.62);
    g.clearRect(0, 0, W, H); g.fillStyle = RENK.zemin; g.fillRect(0, 0, W, H);
    const pan = dar ? [[0, 0, W, H / 2], [0, H / 2, W, H / 2]] : [[0, 0, W / 2, H], [W / 2, 0, W / 2, H]];
    const ust = (k) => k.filter((r) => r[1] > 0);
    const veri = [{ kok: ust(kahraman.kesinKokler), x: [-0.0016, 0.0006], ad: t("gs_kesin"), hukum: t("gs_kararli"), renk: RENK.yesil },
      { kok: ust(kahraman.yuvarlanmisKokler), x: [-0.12, 0.12], ad: t("gs_yuv"), hukum: t("gs_kararsiz"), renk: RENK.kritik }];
    const ys = veri.flatMap((v) => v.kok.map((r) => r[1])); const yLo = Math.min(...ys), yHi = Math.max(...ys), yp = (yHi - yLo) * 0.18 || 0.01;
    veri.forEach((v, i) => {
      const [px, py, pw, ph] = pan[i];
      const sol = px + 46, sag = px + pw - 14, ust0 = py + 40, alt = py + ph - 34;
      const X = (x) => sol + (x - v.x[0]) / (v.x[1] - v.x[0]) * (sag - sol), Y = (y) => alt - (y - (yLo - yp)) / ((yHi + yp) - (yLo - yp)) * (alt - ust0);
      g.fillStyle = "rgba(220,60,61,.07)"; g.fillRect(X(0), ust0, sag - X(0), alt - ust0);
      g.strokeStyle = "rgba(240,179,90,.12)"; g.lineWidth = 1; g.strokeRect(sol, ust0, sag - sol, alt - ust0);
      g.strokeStyle = RENK.altin2; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(X(0), ust0); g.lineTo(X(0), alt); g.stroke(); g.setLineDash([]);
      g.font = yazi(11); g.fillStyle = RENK.gri;
      [v.x[0], 0, v.x[1]].forEach((xv, j) => { g.textAlign = j === 0 ? "left" : j === 2 ? "right" : "center"; g.fillText(tikYaz(xv), X(xv), alt + 15); });
      g.textAlign = "right"; for (const yv of [yLo, (yLo + yHi) / 2, yHi]) g.fillText(ondalik(yv.toFixed(3)), sol - 6, Y(yv) + 4);
      for (const r of v.kok) { g.beginPath(); g.arc(X(r[0]), Y(r[1]), 3.4, 0, 2 * Math.PI); g.fillStyle = r[0] < 0 ? RENK.altin2 : RENK.kritik; g.fill(); }
      g.textAlign = "left"; g.font = yazi(12, true); g.fillStyle = RENK.bas; g.fillText(v.ad, sol, py + 18);
      g.font = yazi(11, true); g.fillStyle = v.renk; g.fillText(v.hukum, sol, py + 33);
      g.font = yazi(10); g.fillStyle = RENK.gri; g.textAlign = "right"; g.fillText("Re s", sag, alt + 28); g.save(); g.translate(px + 12, (ust0 + alt) / 2); g.rotate(-Math.PI / 2); g.textAlign = "center"; g.fillText("Im s", 0, 0); g.restore();
    });
  }

  // ------------------------------------------------------------ örnekler
  const ESNEK = Array.from({ length: 16 }, (_, k) => { const w = (1 + k / 1000).toFixed(3); return `(s^2 + 0.002*${w}s + ${w}^2)`; }).join("");
  const ORNEK = [
    { ad: "o_motor", kip: "pid", N: "0.01", D: "(0.01s + 0.1)(0.5s + 1) + 0.01^2", Kp: "100", Ki: "200", Kd: "10", parametre: "Ki", a: "a_motor" },
    { ad: "o_ucak", kip: "pid", N: "1.151s + 0.1774", D: "s^3 + 0.739s^2 + 0.921s", Kp: "2", Ki: "4.45", Kd: "4.9", parametre: "Kp", a: "a_ucak" },
    { ad: "o_susp", kip: "pid", N: "2820s^2 + 15020s + 500000", D: "800000s^4 + 38537000s^3 + 1480857000s^2 + 1376600000s + 40000000000", Kp: "832100", Ki: "624075", Kd: "208025", parametre: "Kd", a: "a_susp" },
    { ad: "o_hiz", kip: "pid", N: "1", D: "1000s + 50", Kp: "800", Ki: "40", Kd: "0", parametre: "Kp", a: "a_hiz" },
    { ad: "o_sarkac", kip: "pid", N: "(0.06/0.0132)s", D: "s^3 + (0.0024/0.0132)s^2 - (0.4116/0.0132)s - 0.0588/0.0132", Kp: "100", Ki: "1", Kd: "20", parametre: "Kp", a: "a_sarkac" },
    { ad: "o_klasik", kip: "kazanc", N: "1", D: "s(s + 1)(s + 2)", K: "3", a: "a_klasik" },
    { ad: "o_esnek", kip: "polinom", ifade: ESNEK, a: "a_esnek" },
    { ad: "o_ders", kip: "polinom", ifade: "s^4 + 2s^3 + 3s^2 + 4s + 5", a: "a_ders" },
    { ad: "o_sinir", kip: "polinom", ifade: "s^5 + 2s^4 + 3s^3 + 3s^2 + 2s + 1", a: "a_sinir" },
  ];
  const dn = { kip: "pid", ornek: 0, son: null, ek: null, makbuz: null, parametre: "Ki", t: "1/10", sira: 0, ekSira: 0 };
  function ornekDugmeleri() {
    $("#dn-ornekler").innerHTML = ORNEK.map((o, i) => `<button type="button" data-i="${i}" aria-pressed="${i === dn.ornek}">${esc(t(o.ad))}</button>`).join("");
    $$("#dn-ornekler button").forEach((b) => b.addEventListener("click", () => { ornekKur(+b.dataset.i); sertifikala(); }));
    $("#dn-aciklama").textContent = dn.ornek >= 0 ? t(ORNEK[dn.ornek].a) : "";
  }
  function ornekKur(i) {
    const o = ORNEK[i]; dn.ornek = i; kipSec(o.kip);
    if (o.kip === "polinom") $("#g-p").value = o.ifade;
    else { $("#g-N").value = o.N; $("#g-D").value = o.D; if (o.kip === "kazanc") $("#g-K").value = o.K; else { $("#g-Kp").value = o.Kp; $("#g-Ki").value = o.Ki; $("#g-Kd").value = o.Kd; } }
    dn.parametre = o.kip === "kazanc" ? "K" : (o.parametre || "Kp");
    ornekDugmeleri();
  }
  function kipSec(k) {
    dn.kip = k;
    $$("#dn-kip button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.kip === k)));
    $("#alan-sistem").hidden = k === "polinom"; $("#alan-p").hidden = k !== "polinom";
    $("#alan-K").hidden = k !== "kazanc"; $("#alan-pid").hidden = k !== "pid";
    $("#dn-dongu").textContent = t("dongu_" + k);
    if (k === "kazanc") dn.parametre = "K"; else if (k === "pid" && !["Kp", "Ki", "Kd"].includes(dn.parametre)) dn.parametre = "Kp";
  }
  function girdiTopla() {
    if (dn.kip === "polinom") return { kip: "polinom", ifade: $("#g-p").value };
    const g = { kip: dn.kip, N: $("#g-N").value, D: $("#g-D").value };
    if (dn.kip === "kazanc") g.K = $("#g-K").value; else { g.Kp = $("#g-Kp").value; g.Ki = $("#g-Ki").value; g.Kd = $("#g-Kd").value; }
    return g;
  }

  // ------------------------------------------------------------ sertifikala
  async function sertifikala() {
    const sira = ++dn.sira;
    $("#dn-hata").hidden = true; $("#dn-dugme").disabled = true; $("#dn-durum").textContent = t("hesaplaniyor");
    const g = await sor("coz", { girdi: girdiTopla() });
    if (sira !== dn.sira) return;
    $("#dn-dugme").disabled = false; $("#dn-durum").textContent = "";
    if (g.hata) { $("#dn-hata").textContent = hataCevir(g.hata); $("#dn-hata").hidden = false; return; }
    dn.son = g; dn.ek = null; dn.makbuz = null;
    sonucCiz(); ekCiz(); mkSecili();
    ekHesapla();
    if (dn.kip === "pid") haritaHesapla(true); else haritaBos();
  }
  async function ekHesapla() {
    const sira = ++dn.ekSira;
    $("#ek-durum").textContent = t("ek_bekle"); $("#ek-durum").hidden = false;
    const g = await sor("ek", { parametre: dn.parametre, t: dn.t });
    if (sira !== dn.ekSira) return;
    $("#ek-durum").hidden = true;
    if (g.hata) { $("#ek-durum").textContent = hataCevir(g.hata); $("#ek-durum").hidden = false; return; }
    dn.ek = g; dn.makbuz = g.makbuz; ekCiz(); sonucCiz(); mkSecili();
  }
  function sonucCiz() {
    const r = dn.son; if (!r) return;
    const s = r.sonuc;
    const p = r.polinom.metin;
    $("#dn-okunan").innerHTML = `<span>${esc(t("okunan"))} · ${esc(t("derece", { n: s.n }))}${r.polinom.kisaldi ? " · " + esc(t("kisaltildi")) : ""}</span><br>${esc(ondalik(p).replace(/\^(\d+)/g, (m, e) => ust(e)))}`;
    const hk = $("#dn-hukum");
    hk.className = "hukum " + (s.hukum === "kararli" ? "iyi" : s.hukum === "sinirda" ? "sinir" : "kotu");
    const baslik = s.hukum === "kararli" ? t(s.n === 1 ? "h_kararli1" : s.n === 2 ? "h_kararli2" : "h_kararli", { n: s.n }) : s.hukum === "sinirda" ? t("h_sinirda", { e: s.eksen, e_s: cogul(s.eksen) }) : t("h_kararsiz", { r: s.sag, r_s: cogul(s.sag) });
    hk.innerHTML = `<b>${esc(baslik)}</b><small>${esc(t("h_alt_" + s.hukum))}</small>`;
    $("#dn-yongalar").innerHTML = [["y_sol", s.sol], ["y_eksen", s.eksen], ["y_sag", s.sag]].map(([k, v]) => `<span class="${v ? "" : "sifirsay"}${k === "y_sag" && v ? " kirmizi" : ""}"><b>${v}</b>${esc(t(k))}</span>`).join("");
    // yol 1
    if (s.routh.duzenli) { $("#yolA-p").textContent = t("yolA_p"); isaretCiz($("#yolA-isaret"), s.routh.isaret, 34); $("#yolA-isaret").hidden = false; }
    else { $("#yolA-p").textContent = t("yolA_ozel", { r: s.routh.satir }); $("#yolA-isaret").hidden = true; }
    // yol 2
    if (s.hankel) { isaretCiz($("#yolB-H"), s.hankel.isaretH, 24); isaretCiz($("#yolB-H1"), s.hankel.isaretH1, 24); }
    $("#yol-uyusur").textContent = t("yol_uyusur");
    // satırlar
    const sat = [];
    if (s.kompleksCift === 0) sat.push(t("s_salinimsiz")); else sat.push(t("s_salinim", { g: s.gercel, g_s: cogul(s.gercel), c: s.kompleksCift, c_s: cogul(s.kompleksCift) }));
    if (s.eksen > 0 && s.eksenFrekans && s.eksenFrekans.length) sat.push(t("s_eksenw", { w: s.eksenFrekans.map((x) => (x.omega === "0" ? "0" : "±" + (Math.abs(Number(x.omega) - 1) < 1e-9 ? "" : ondalik(String(Number(Number(x.omega).toPrecision(6))))) + "i")).join(", ") }));
    if (dn.ek && dn.ek.sonum) sat.push(t("s_sonum", { a: ondalik(dn.ek.sonum.deger), d: dn.ek.sonum.hane }));
    const y = r.yuvarlama;
    const ayni = y.hukum === s.hukum && y.sag === s.sag && y.eksen === s.eksen;
    const hukumAdi = (h, n) => (h === "kararli" ? t("h_kararli", { n }) : h === "sinirda" ? t("h_sinirda", { e: 0, e_s: "" }) : t("h_kararsiz", { r: 0, r_s: "" })).split(":")[0].toLowerCase();
    const yuvSatir = ayni ? t("s_yuv_ayni") : t("s_yuv_farkli", { h: hukumAdi(y.hukum, s.n), r: y.sag, r_s: cogul(y.sag) });
    const satirlar = sat.map((x) => ({ x, sinif: "" }));
    satirlar.push({ x: yuvSatir, sinif: ayni ? "" : "uyari" });
    if (r.ortak > 0) satirlar.push({ x: t("s_ortak", { d: r.ortak }), sinif: "" });
    satirlar.push({ x: t("s_sure", { ms: say(r.ms, 0) }), sinif: "ince" });
    $("#dn-satirlar").innerHTML = satirlar.map((o) => `<p class="${o.sinif}">${esc(o.x)}</p>`).join("");
    kutupCiz();
  }
  // kutup düzlemi (yalnız göz için; kökler kayan noktalı)
  function kutupCiz() {
    const r = dn.son; if (!r) return;
    const cv = $("#c-kutup"); const { g, W, H } = tuval(cv, 0.72);
    g.clearRect(0, 0, W, H); g.fillStyle = RENK.zemin; g.fillRect(0, 0, W, H);
    const kokler = r.kokler.filter((k) => Number.isFinite(k[0]) && Number.isFinite(k[1]));
    const olcek = Math.max(1e-300, ...kokler.map((k) => Math.hypot(k[0], k[1])));
    const sagda = kokler.filter((k) => k[0] > 1e-7 * olcek).length;
    const tutarli = sagda === r.sonuc.sag;
    let xLo = Math.min(0, ...kokler.map((k) => k[0])), xHi = Math.max(0, ...kokler.map((k) => k[0]));
    const xp = (xHi - xLo) * 0.15 || Math.max(Math.abs(xLo), 1) * 0.15 || 1; xLo -= xp; xHi += xp;
    let yHi = Math.max(...kokler.map((k) => Math.abs(k[1])), 0) * 1.18;
    yHi = Math.max(yHi, (xHi - xLo) * 0.32, 1e-12);
    const sol = 52, sag = W - 14, ust0 = 16, alt = H - 34;
    const X = (x) => sol + (x - xLo) / (xHi - xLo) * (sag - sol), Y = (y) => (ust0 + alt) / 2 - y / yHi * (alt - ust0) / 2;
    g.fillStyle = "rgba(220,60,61,.08)"; g.fillRect(X(0), ust0, sag - X(0), alt - ust0);
    g.strokeStyle = "rgba(240,179,90,.12)"; g.lineWidth = 1; g.strokeRect(sol, ust0, sag - sol, alt - ust0);
    g.strokeStyle = "rgba(151,166,182,.25)"; g.beginPath(); g.moveTo(sol, Y(0)); g.lineTo(sag, Y(0)); g.stroke();
    g.strokeStyle = RENK.altin2; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(X(0), ust0); g.lineTo(X(0), alt); g.stroke(); g.setLineDash([]);
    g.font = yazi(11); g.fillStyle = RENK.gri; g.textAlign = "center";
    for (const v of adimlar(xLo, xHi, 4)) g.fillText(tikYaz(v), X(v), alt + 15);
    g.textAlign = "right"; for (const v of adimlar(-yHi / 1.18, yHi / 1.18, 4)) g.fillText(tikYaz(v), sol - 6, Y(v) + 4);
    for (const k of kokler) {
      g.beginPath(); g.arc(X(k[0]), Y(k[1]), 3.6, 0, 2 * Math.PI);
      if (tutarli) { g.fillStyle = k[0] > 1e-7 * olcek ? RENK.kritik : RENK.altin2; g.fill(); }
      else { g.strokeStyle = k[0] > 1e-7 * olcek ? RENK.kritik : RENK.altin2; g.lineWidth = 1.4; g.stroke(); }
    }
    g.font = yazi(10); g.fillStyle = RENK.gri; g.textAlign = "right"; g.fillText("Re s", sag, alt + 28);
    $("#dz-lejant").innerHTML = tutarli ? "" : `<span class="uyari">${esc(t("dz_tutarsiz", { f: sagda, f_s: cogul(sagda), r: r.sonuc.sag }))}</span>`;
  }
  // ek sonuçlar: aralık, tolerans
  const ucYaz = (u, sol) => (u === null ? (sol ? "−∞" : "∞") : (u.kesin ? kesirGoster(u.tam) : "≈ " + ondalik(u.l)));
  function ekCiz() {
    const e = dn.ek, r = dn.son;
    // parametre düğmeleri
    const prm = dn.kip === "pid" ? ["Kp", "Ki", "Kd"] : dn.kip === "kazanc" ? ["K"] : [];
    $("#ar-kutu").hidden = !prm.length;
    $("#ar-parametre").innerHTML = prm.map((p) => `<button type="button" data-p="${p}" aria-pressed="${p === dn.parametre}">${p}</button>`).join("");
    $$("#ar-parametre button").forEach((b) => b.addEventListener("click", () => { dn.parametre = b.dataset.p; ekCiz(); ekHesapla(); }));
    $("#ar-baslik").textContent = t("ar_b", { p: dn.parametre });
    if (e && e.aralik) {
      const a = e.aralik;
      if (!a.araliklar.length) $("#ar-sonuc").innerHTML = `<b class="kirmizi">${esc(t("ar_bos", { p: a.parametre }))}</b>`;
      else $("#ar-sonuc").innerHTML = a.araliklar.map((x) => {
        if (x.sol === null && x.sag === null) return `<b>${esc(t("ar_tum", { p: a.parametre }))}</b>`;
        const sb = x.sol === null ? "(" : (x.sol.kapali ? "[" : "("), kb = x.sag === null ? ")" : (x.sag.kapali ? "]" : ")");
        const not = [x.sol, x.sag].filter((u) => u && !u.kesin).length ? ` <small>${esc(t("ar_yakin"))}</small>` : (x.sol || x.sag ? ` <small>${esc(t("ar_kesin"))}</small>` : "");
        return `<b>${esc(a.parametre)} ∈ ${sb}${esc(ucYaz(x.sol, true))}${dil === "tr" ? "; " : ", "}${esc(ucYaz(x.sag, false))}${kb}</b>${not}`; // TR'de ondalık virgül olduğundan uçlar noktalı virgülle ayrılır
      }).join("<br>");
    } else $("#ar-sonuc").innerHTML = "";
    // tolerans
    const tp = Number($("#tl-t").value) / 10;
    $("#tl-t-y").textContent = "±" + yuzde(say(tp, 1));
    if (e && e.tolerans) {
      const kot = e.tolerans.koseler.findIndex((k) => k.hukum !== "kararli");
      $("#tl-hukum").className = "hukum " + (e.tolerans.kararli ? "iyi" : "kotu");
      $("#tl-hukum").innerHTML = `<b>${esc(e.tolerans.kararli ? t("tl_ok") : t("tl_kotu", { k: kot + 1 }))}</b>`;
      $("#tl-koseler").innerHTML = e.tolerans.koseler.map((k, i) => `<span class="${k.hukum === "kararli" ? "" : "kirmizi"}"><b>K${i + 1}</b>${esc(k.hukum === "kararli" ? "✓" : "✗")}</span>`).join("");
      if (r && r.sonuc.hukum !== "kararli") $("#tl-max").textContent = t("tl_max_yok");
      else if (e.enBuyuk) $("#tl-max").textContent = t("tl_max", { a: yuzde(ondalik(e.enBuyuk.yuzde)), d: e.enBuyuk.hane });
      else $("#tl-max").textContent = "";
    } else { $("#tl-hukum").innerHTML = ""; $("#tl-koseler").innerHTML = ""; $("#tl-max").textContent = ""; }
  }

  // ------------------------------------------------------------ kazanç haritası (Kp yatay, Ki dikey, Kd sabit)
  const hr = { veri: null, tik: null, nokta: null, sira: 0, pencere: null };
  function haritaBos() { hr.veri = null; $("#hr-kutu").hidden = true; $("#hr-yalniz").hidden = false; }
  async function haritaHesapla(otomatik) {
    const sira = ++hr.sira; $("#hr-kutu").hidden = false; $("#hr-yalniz").hidden = true;
    $("#hr-durum").textContent = t("hesaplaniyor");
    const gi = girdiTopla();
    const g = await sor("harita", { N: gi.N, D: gi.D, Kp: gi.Kp || "0", Ki: gi.Ki || "0", Kd: gi.Kd || "0", pencere: otomatik ? null : hr.pencere, satir: 56 });
    if (sira !== hr.sira) return;
    if (g.hata) { $("#hr-durum").textContent = hataCevir(g.hata); return; }
    hr.veri = g; hr.pencere = { kp: g.kp, ki: g.ki }; hr.tik = null; hr.nokta = null;
    $("#hr-durum").textContent = t("hr_satir", { n: g.satirlar.length, ms: say(g.ms, 0) });
    haritaCiz(); $("#hr-nokta").innerHTML = "";
  }
  let hrOlcek = null;
  function haritaCiz() {
    const v = hr.veri; if (!v) return;
    const cv = $("#c-harita"); const { g, W, H } = tuval(cv, 0.62);
    g.clearRect(0, 0, W, H); g.fillStyle = RENK.zemin; g.fillRect(0, 0, W, H);
    const sol = 64, sag = W - 14, ust0 = 14, alt = H - 38;
    const X = (x) => sol + (x - v.kp[0]) / (v.kp[1] - v.kp[0]) * (sag - sol), Y = (y) => alt - (y - v.ki[0]) / (v.ki[1] - v.ki[0]) * (alt - ust0);
    hrOlcek = { sol, sag, ust0, alt, kp: v.kp, ki: v.ki };
    const yuk = (alt - ust0) / v.satirlar.length;
    for (const s of v.satirlar) {
      const yc = Y(s.ki);
      for (const [a, b] of s.parca) { g.fillStyle = "rgba(240,179,90,.55)"; g.fillRect(X(a), yc - yuk / 2 + 0.6, Math.max(1, X(b) - X(a)), Math.max(1, yuk - 1.2)); }
    }
    g.strokeStyle = "rgba(240,179,90,.18)"; g.lineWidth = 1; g.strokeRect(sol, ust0, sag - sol, alt - ust0);
    if (v.kp[0] < 0 && v.kp[1] > 0) { g.strokeStyle = "rgba(151,166,182,.35)"; g.beginPath(); g.moveTo(X(0), ust0); g.lineTo(X(0), alt); g.stroke(); }
    g.font = yazi(11); g.fillStyle = RENK.gri; g.textAlign = "center";
    for (const x of adimlar(v.kp[0], v.kp[1], 5)) g.fillText(tikYaz(x), X(x), alt + 15);
    g.textAlign = "right"; for (const y of adimlar(v.ki[0], v.ki[1], 4)) g.fillText(tikYaz(y), sol - 6, Y(y) + 4);
    g.font = yazi(11, true); g.fillStyle = RENK.metin; g.textAlign = "right"; g.fillText("Kp", sag, alt + 30);
    g.save(); g.translate(14, (ust0 + alt) / 2); g.rotate(-Math.PI / 2); g.textAlign = "center"; g.fillText("Ki", 0, 0); g.restore();
    const kp = Number($("#g-Kp").value), ki = Number($("#g-Ki").value);
    if (Number.isFinite(kp) && Number.isFinite(ki) && kp >= v.kp[0] && kp <= v.kp[1] && ki >= v.ki[0] && ki <= v.ki[1]) {
      g.beginPath(); g.arc(X(kp), Y(ki), 7, 0, 2 * Math.PI); g.strokeStyle = "#fff"; g.lineWidth = 2; g.stroke();
      g.beginPath(); g.arc(X(kp), Y(ki), 2.5, 0, 2 * Math.PI); g.fillStyle = "#fff"; g.fill();
    }
    if (hr.tik) {
      const [a, b] = hr.tik, renk = hr.nokta ? (hr.nokta.hukum === "kararli" ? RENK.yesil : RENK.kritik) : RENK.mavi;
      g.beginPath(); g.moveTo(X(a) - 7, Y(b)); g.lineTo(X(a) + 7, Y(b)); g.moveTo(X(a), Y(b) - 7); g.lineTo(X(a), Y(b) + 7); g.strokeStyle = renk; g.lineWidth = 2.2; g.stroke();
    }
  }
  const yuvarla4 = (x) => Number(Number(x).toPrecision(4));
  async function haritaTik(ev) {
    if (!hrOlcek || !hr.veri) return;
    const cv = $("#c-harita"), b = cv.getBoundingClientRect();
    const x = ev.clientX - b.left, y = ev.clientY - b.top, o = hrOlcek;
    if (x < o.sol || x > o.sag || y < o.ust0 || y > o.alt) return;
    const kp = yuvarla4(o.kp[0] + (x - o.sol) / (o.sag - o.sol) * (o.kp[1] - o.kp[0])), ki = yuvarla4(o.ki[0] + (o.alt - y) / (o.alt - o.ust0) * (o.ki[1] - o.ki[0]));
    hr.tik = [kp, ki]; hr.nokta = null; haritaCiz();
    const gi = girdiTopla(); gi.Kp = String(kp); gi.Ki = String(ki);
    const g = await sor("nokta", { girdi: gi });
    if (g.hata) { $("#hr-nokta").textContent = hataCevir(g.hata); return; }
    hr.nokta = g; haritaCiz();
    const h = g.hukum === "kararli" ? t("h_kararli", { n: "" }).split(":")[0] : g.hukum === "sinirda" ? t("h_sinirda", { e: g.eksen, e_s: cogul(g.eksen) }) : t("h_kararsiz", { r: g.sag, r_s: cogul(g.sag) });
    $("#hr-nokta").innerHTML = `<span class="${g.hukum === "kararli" ? "yesil" : "kirmizi"}">${esc(t("hr_nokta", { kp: ondalik(String(kp)), ki: ondalik(String(ki)), h }))}</span> <button class="btn btn-secondary btn-kucuk" type="button" id="hr-kullan">${esc(t("hr_kullan"))}</button>`;
    $("#hr-kullan").addEventListener("click", () => { $("#g-Kp").value = String(kp); $("#g-Ki").value = String(ki); dn.ornek = -1; ornekDugmeleri(); sertifikala(); document.getElementById("dene").scrollIntoView({ behavior: "smooth" }); });
  }

  // ------------------------------------------------------------ makbuz
  const mk = { son: null };
  function mkSecili() {
    const k = dn.makbuz, r = dn.son;
    if (!k || !r) { $("#mk-secili").textContent = t("mk_yok"); [$("#mk-dugme"), $("#mk-boz"), $("#mk-boz2"), $("#dn-indir")].forEach((b) => (b.disabled = true)); return; }
    [$("#mk-dugme"), $("#mk-boz"), $("#mk-boz2"), $("#dn-indir")].forEach((b) => (b.disabled = false));
    const h = r.sonuc.hukum === "kararli" ? t("h_kararli", { n: r.sonuc.n }).split(":")[0] : r.sonuc.hukum === "sinirda" ? t("h_sinirda", { e: r.sonuc.eksen, e_s: cogul(r.sonuc.eksen) }).split(":")[0] : t("h_kararsiz", { r: r.sonuc.sag, r_s: cogul(r.sonuc.sag) }).split(":")[0];
    $("#mk-secili").textContent = t("mk_secili", { kip: t("kip_" + k.govde.kip), n: r.sonuc.n, h, sha: k.sha256.slice(0, 16) });
  }
  function ayrintiYaz(x) {
    const a = x.ayrinti || {};
    if (x.ad === "muhur") return (a.hesaplanan || "") + (a.beklenen && a.beklenen !== a.hesaplanan ? " ≠ " + a.beklenen : "");
    if (x.ad === "hurwitz") return (a.minor ? "Δ₁ … Δ" + altY(a.minor) : "") + (a.sifir ? " · Δ = 0: " + a.sifir : "");
    if (x.ad === "sayim") return (dil === "tr" ? "sağ " : "right ") + a.sag + (dil === "tr" ? " · eksen " : " · axis ") + a.eksen;
    if (x.ad === "bicim") return a.hata || "";
    return "";
  }
  function mkCiz() {
    const r = mk.son; if (!r) { $("#mk-sonuc").textContent = ""; $("#mk-sonuc-alt").textContent = ""; $("#mk-liste").innerHTML = ""; return; }
    const d = r.sonuc, kalan = d.sonuc.filter((x) => !x.ok).length, n = d.sonuc.length;
    $("#mk-sonuc").textContent = d.ok ? t("mk_iyi", { n }) : t("mk_kotu", { k: kalan, n });
    $("#mk-sonuc").className = "mk-baslik " + (d.ok ? "iyi" : "kotu");
    $("#mk-sonuc-alt").textContent = r.etiket === "boz" ? t("mk_bozuk_alt") : r.etiket === "boz2" ? t("mk_bozuk2_alt") : (d.ok ? t("mk_iyi_alt") : "");
    $("#mk-liste").innerHTML = d.sonuc.map((x) => `<li>${x.ok ? tik : carpi}<span>${esc(t("d_" + x.ad))}<small>${esc(ayrintiYaz(x))}</small></span></li>`).join("");
  }
  async function mkDenetle(makbuz, etiket) {
    [$("#mk-dugme"), $("#mk-boz"), $("#mk-boz2")].forEach((b) => (b.disabled = true));
    $("#mk-sonuc").textContent = t("hesaplaniyor"); $("#mk-sonuc").className = "mk-baslik"; $("#mk-sonuc-alt").textContent = ""; $("#mk-liste").innerHTML = "";
    const g = await sor("denetle", { makbuz });
    [$("#mk-dugme"), $("#mk-boz"), $("#mk-boz2")].forEach((b) => (b.disabled = !dn.makbuz));
    if (g.hata) { $("#mk-sonuc").textContent = g.hata; return; }
    mk.son = { sonuc: g.sonuc, etiket }; mkCiz();
  }
  function haneDegistir(s) { // son rakamı değiştir; işaret, kesir çizgisi ve sıfır payda korunur
    const i = s.search(/\d(?=[^\d]*$)/); if (i < 0) return s;
    const r = s[i], y = r === "9" ? "8" : String(+r + 1);
    const tt = s.slice(0, i) + y + s.slice(i + 1); return /\/0+$/.test(tt) ? s.slice(0, i) + "1" + s.slice(i + 1) : tt;
  }
  async function mkBoz(yenidenMuhur) {
    const k = dn.makbuz; if (!k) return;
    const govde = JSON.parse(JSON.stringify(k.govde));
    const i = govde.polinom.findIndex((x) => x !== "0"); govde.polinom[i] = haneDegistir(govde.polinom[i]);
    let sha = k.sha256;
    if (yenidenMuhur) sha = (await sor("muhurle", { govde })).sha256;
    await mkDenetle({ govde, sha256: sha }, yenidenMuhur ? "boz2" : "boz");
  }
  function indir() {
    const k = dn.makbuz; if (!k) return;
    const b = new Blob([JSON.stringify(k, null, 1)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "stability_receipt_" + k.sha256.slice(0, 12) + ".json";
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  // ------------------------------------------------------------ dil
  function setLang(y) {
    dil = y === "tr" ? "tr" : "en";
    document.documentElement.lang = dil;
    $$("[data-i18n]").forEach((e) => { const m = METIN[dil][e.getAttribute("data-i18n")]; if (m !== undefined) e.innerHTML = m; });
    $("#langBtn").innerHTML = "&#127760; " + (dil === "en" ? "TR" : "EN");
    $("#langBtn").setAttribute("aria-label", t("dil_dugme"));
    const adres = ["Akifoltu", String.fromCharCode(64), "gmail", ".", "com"].join("");
    $("#eposta").textContent = adres; $("#eposta").href = "mail" + "to:" + adres;
    $("#destek-eposta").href = "mail" + "to:" + adres + "?subject=" + encodeURIComponent(t("destek_konu"));
    $("#dn-dongu").textContent = t("dongu_" + dn.kip);
    $("#k1").textContent = say(SINAV.bilinenDogru, 0); $("#k2").textContent = say(SINAV.ornek, 0);
    ornekDugmeleri(); girisCiz(); sonucCiz(); ekCiz(); haritaCiz(); mkSecili(); mkCiz();
    try { localStorage.setItem("mao-lang", dil); } catch (e) {}
  }

  // ------------------------------------------------------------ başlangıç
  async function basla() {
    let b0 = "en";
    try { const q = localStorage.getItem("mao-lang"); if (q === "tr" || q === "en") b0 = q; else if ((navigator.language || "").toLowerCase().startsWith("tr")) b0 = "tr"; } catch (e) {}
    $("#langBtn").addEventListener("click", () => setLang(dil === "en" ? "tr" : "en"));
    $$("#dn-kip button").forEach((b) => b.addEventListener("click", () => { kipSec(b.dataset.kip); dn.ornek = -1; ornekDugmeleri(); }));
    $("#dn-form").addEventListener("submit", (e) => { e.preventDefault(); sertifikala(); });
    $$("#dn-form input, #dn-form textarea").forEach((x) => x.addEventListener("input", () => { if (dn.ornek >= 0) { dn.ornek = -1; ornekDugmeleri(); } }));
    $("#tl-t").addEventListener("input", () => { $("#tl-t-y").textContent = "±" + yuzde(say(Number($("#tl-t").value) / 10, 1)); });
    $("#tl-t").addEventListener("change", () => { const v = Number($("#tl-t").value); dn.t = v === 0 ? "0" : v + "/1000"; if (dn.son) ekHesapla(); });
    $("#c-harita").addEventListener("click", haritaTik);
    $("#hr-yenile").addEventListener("click", () => haritaHesapla(true));
    $("#mk-dugme").addEventListener("click", () => dn.makbuz && mkDenetle(dn.makbuz, "dogru"));
    $("#mk-boz").addEventListener("click", () => mkBoz(false));
    $("#mk-boz2").addEventListener("click", () => mkBoz(true));
    $("#dn-indir").addEventListener("click", indir);
    $("#dn-denetle").addEventListener("click", () => { if (dn.makbuz) mkDenetle(dn.makbuz, "dogru"); });
    $("#mk-dosya").addEventListener("change", (ev) => {
      const f = ev.target.files && ev.target.files[0]; if (!f) return;
      const okuyucu = new FileReader();
      okuyucu.onload = () => { try { const j = JSON.parse(okuyucu.result); if (!j || !j.govde || j.govde.tur !== "kararlilik_sertifikasi") throw new Error("tur"); mkDenetle(j, "dosya"); } catch (e) { $("#mk-sonuc").textContent = t("mk_dosya_hata"); $("#mk-sonuc").className = "mk-baslik kotu"; } };
      okuyucu.readAsText(f); ev.target.value = "";
    });
    ornekKur(0);
    setLang(b0);
    try { const r = await fetch(VERI + "kahraman_v1.json", { cache: "force-cache" }); if (r.ok) { kahraman = await r.json(); girisCiz(); } } catch (e) {}
    let boyZaman = 0; window.addEventListener("resize", () => { clearTimeout(boyZaman); boyZaman = setTimeout(() => { girisCiz(); kutupCiz(); haritaCiz(); }, 120); });
    if (!(await isciHazir)) { const n = $("#dn-durum"); if (n) n.textContent = t("isci_yok"); }
    sertifikala();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", basla); else basla();
})();
