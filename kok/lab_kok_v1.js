/* lab_kok_v1.js — Kök Sertifikası sayfası. Hesap arka plan işçisinde (motor + ayrı denetçi) yapılır; bu dosya yalnız çizer. */
"use strict";
(function () {
  const $ = (s) => document.querySelector(s), $$ = (s) => Array.from(document.querySelectorAll(s));
  const VERI = new URL("veri/", location.href).href;
  const RENK = { altin: "#d28e05", altin2: "#f0b35a", mavi: "#338ced", kritik: "#dc3c3d", gri: "#6f7f90", metin: "#97a6b6", silik: "#3a4452", bas: "#f1f4f8" };
  const AZ_HAREKET = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  let dil = "en";
  const t = (k, o) => { let s = (METIN[dil] && METIN[dil][k]) ?? METIN.en[k] ?? k; for (const a in o || {}) s = s.split("{" + a + "}").join(o[a]); return s; };
  const yerel = () => (dil === "tr" ? "tr-TR" : "en-US");
  const say = (x, d) => new Intl.NumberFormat(yerel(), { minimumFractionDigits: d, maximumFractionDigits: d }).format(x);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const sure = (ms) => (ms < 1 ? "< 1 ms" : ms < 1000 ? say(ms, 0) + " ms" : say(ms / 1000, 2) + " s");

  // ------------------------------------------------------------ hesap katmanı: önce arka plan işçisi; açılamazsa aynı kod sayfada
  let sayac = 0, isci = null; const bekleyen = new Map();
  const betikYukle = (ad) => new Promise((coz, red) => { const b = document.createElement("script"); b.src = ad; b.onload = coz; b.onerror = () => red(new Error(ad)); document.head.appendChild(b); });
  let yerelSoz = null;
  const sayfaIci = () => (yerelSoz = yerelSoz || betikYukle("motor_kok_v1_1.js").then(() => betikYukle("denetci_kok_v1.js")).then(() => betikYukle("isci_kok_v1.js")));
  const isciHazir = new Promise((coz) => {
    try {
      isci = new Worker("isci_kok_v1.js");
      const zaman = setTimeout(() => coz(false), 4000);
      isci.onmessage = (ev) => { const g = ev.data; if (g.is === "ping") { clearTimeout(zaman); coz(true); return; } const f = bekleyen.get(g.kimlik); if (f) { bekleyen.delete(g.kimlik); f(g); } };
      isci.onerror = () => { clearTimeout(zaman); coz(false); };
      isci.postMessage({ is: "ping", kimlik: 0 });
    } catch (e) { coz(false); }
  });
  async function sor(is, veri) {
    const kimlik = ++sayac, ileti = Object.assign({ is, kimlik }, veri);
    if (await isciHazir) return new Promise((coz) => { bekleyen.set(kimlik, coz); isci.postMessage(ileti); });
    await sayfaIci(); return window.KokIsci.isle(ileti);
  }

  // ------------------------------------------------------------ biçim yardımcıları
  const UST = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "-": "⁻" };
  const ust = (n) => String(n).split("").map((c) => UST[c] || c).join("");
  const usYaz = (x) => String(x).replace(/×10\^\(?(-?\d+)\)?/g, (m, e) => "×10" + ust(e)).replace(/^-/, "−");
  function sayiKisa(s, n) { // uzun tam sayı ya da kesir: baştan n hane … (kaç hane)
    s = String(s); n = n || 22;
    const kes = (x) => { const isr = x[0] === "-" ? "−" : "", g = x.replace("-", ""); return g.length <= n ? isr + g : isr + g.slice(0, n - 6) + "…" + g.slice(-4) + " (" + say(g.length, 0) + " " + t("hane") + ")"; };
    const p = s.split("/"); return p.length === 2 ? kes(p[0]) + " / " + kes(p[1]) : kes(p[0]);
  }
  function kesirGoster(s) { // küçük kesirler yerel biçimde (12/5 gibi), büyükler kısaltılır
    s = String(s); if (s.length > 28) return sayiKisa(s, 22);
    return s.replace("-", "−").replace("/", "⁄");
  }
  function polinomYaz(katsayi, harf) { // azalan kuvvet, en fazla 7 terim; fazlası "…"
    harf = harf || "x"; const terim = [];
    for (let i = katsayi.length - 1; i >= 0; i--) {
      const c = katsayi[i]; if (c === "0") continue;
      const neg = c[0] === "-", g = neg ? c.slice(1) : c;
      let k = g === "1" && i > 0 ? "" : (g.length > 26 ? sayiKisa(g, 22) : g.replace("/", "⁄"));
      const x = i === 0 ? "" : i === 1 ? harf : harf + ust(i);
      terim.push({ neg, s: (k && x && /[⁄)]/.test(k) ? "(" + k + ")" : k) + x || "1" });
    }
    let parca = terim;
    if (terim.length > 7) parca = [...terim.slice(0, 3), { gizli: true }, ...terim.slice(-2)];
    return parca.map((p, j) => (p.gizli ? " + … " : (j === 0 ? (p.neg ? "−" : "") : (p.neg ? " − " : " + ")) + p.s)).join("");
  }
  // motorun Türkçe ASCII hata iletileri → sayfa dilinde metin (konum bilgisi korunur)
  const HATA_KALIP = [[/^bos ifade/, "he_bos"], [/^ifade cok uzun/, "he_uzun"], [/^sayi bekleniyordu/, "he_sayi"], [/^ifade eksik/, "he_eksik"],
    [/^beklenmeyen karakter "(.*)"/, "he_karakter"], [/^"\)" bekleniyordu/, "he_parantez"], [/^tam sayi us bekleniyordu/, "he_us"], [/^us tam sayi olmali/, "he_us_tam"],
    [/^degiskenin negatif kuvveti olmaz/, "he_negatif_us"], [/^sifirin negatif kuvveti/, "he_sifir_us"], [/^derece siniri/, "he_derece"], [/^us cok buyuk/, "he_us_buyuk"],
    [/^yalniz sabite bolunebilir/, "he_bolme"], [/^sifira bolme/, "he_sifira"], [/^ondalik icin nokta/, "he_virgul"], [/^iki sayi arasinda/, "he_isaret"],
    [/^en az birinci dereceden/, "he_derece1"], [/^sayi okunamadi/, "he_sayi_oku"]];
  function hataCevir(h) {
    const konum = (h.match(/\(konum (\d+)\)/) || [])[1];
    for (const [k, a] of HATA_KALIP) { const m = h.match(k); if (m) return t(a, { c: m[1] || "" }) + (konum ? " " + t("he_konum", { k: konum }) : ""); }
    return h;
  }
  const tik = '<svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="8" fill="none" stroke="#3fd25a" stroke-width="1.5"/><path d="M5 9.4l2.6 2.6L13 6.6" fill="none" stroke="#3fd25a" stroke-width="1.8"/></svg>';
  const carpi = '<svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="8" fill="none" stroke="#ff6b6b" stroke-width="1.5"/><path d="M6 6l6 6M12 6l-6 6" fill="none" stroke="#ff6b6b" stroke-width="1.8"/></svg>';
  function pivotCiz(el, isaretler, e, kucuk) {
    const h = []; for (let k = 0; k < e; k++) { const s = k < isaretler.length ? isaretler[k] : 0; h.push(`<i class="${s > 0 ? "art" : s < 0 ? "eks" : "sif"}" title="${k}">${s > 0 ? "+" : s < 0 ? "−" : "0"}</i>`); }
    el.innerHTML = h.join(""); el.classList.toggle("kucuk", !!kucuk);
  }

  // ------------------------------------------------------------ duyarlı tuval: CSS genişliği × aygıt piksel oranı
  function tuval(cv, oran) {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const w = Math.max(200, Math.round(cv.getBoundingClientRect().width || cv.parentElement.clientWidth || 400)), h = Math.round(w * oran);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { g, W: w, H: h };
  }
  // ------------------------------------------------------------ kök düzlemi (yalnız çizim için kökler)
  function damperKok(c) { const d = c * c - 4; return d < 0 ? [[-c / 2, Math.sqrt(-d) / 2], [-c / 2, -Math.sqrt(-d) / 2]] : [[(-c + Math.sqrt(d)) / 2, 0], [(-c - Math.sqrt(d)) / 2, 0]]; }
  function duzlemCiz(cv, c, opt) {
    opt = opt || {};
    const { g, W, H } = tuval(cv, 1), s = Math.max(0.85, Math.min(1.25, W / 420));
    const x0 = -4.1, x1 = 0.6, y0 = -(x1 - x0) / 2 * (H / W), y1 = -y0;
    const X = (x) => ((x - x0) / (x1 - x0)) * W, Y = (y) => ((y1 - y) / (y1 - y0)) * H;
    g.clearRect(0, 0, W, H); g.fillStyle = "#0b0e14"; g.fillRect(0, 0, W, H);
    g.strokeStyle = "rgba(151,166,182,.18)"; g.lineWidth = 1; g.setLineDash([4, 5]);
    g.beginPath(); g.arc(X(0), Y(0), X(1) - X(0), 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
    g.strokeStyle = "rgba(151,166,182,.28)"; g.beginPath(); g.moveTo(X(0), 0); g.lineTo(X(0), H); g.moveTo(X(0), Y(0)); g.lineTo(W, Y(0)); g.stroke();
    // negatif gerçel eksen
    g.strokeStyle = RENK.altin; g.lineWidth = 3; g.shadowColor = "rgba(240,179,90,.55)"; g.shadowBlur = 10;
    g.beginPath(); g.moveTo(0, Y(0)); g.lineTo(X(0), Y(0)); g.stroke(); g.shadowBlur = 0;
    g.fillStyle = "rgba(240,179,90,.9)"; g.font = `${13 * s}px "Space Grotesk", system-ui, sans-serif`; g.textAlign = "left";
    g.fillText(t("dz_eksen"), X(-4.0), Y(0) + 20 * s);
    g.fillStyle = "rgba(151,166,182,.8)"; g.fillText("Re", W - 24 * s, Y(0) - 9 * s); g.fillText("Im", X(0) + 7 * s, 18 * s);
    // kök yolu, c: 0 → 2 (birim çemberin sol yarısı); c > 2'de kökler eksen üstünde ayrılır
    g.strokeStyle = "rgba(240,179,90,.22)"; g.lineWidth = 1.5; g.beginPath();
    for (let a = Math.PI / 2; a <= Math.PI * 1.5 + 1e-9; a += 0.02) g.lineTo(X(Math.cos(a)), Y(Math.sin(a))); g.stroke();
    for (const [re, im] of damperKok(c)) {
      g.fillStyle = "#fff"; g.shadowColor = "rgba(255,255,255,.65)"; g.shadowBlur = 12;
      g.beginPath(); g.arc(X(Math.max(x0 + 0.05, re)), Y(im), 6.5 * s, 0, Math.PI * 2); g.fill(); g.shadowBlur = 0;
    }
    if (opt.yazi) {
      g.fillStyle = RENK.bas; g.font = `${16 * s}px "JetBrains Mono", ui-monospace, monospace`; g.textAlign = "left";
      g.fillText("s² + " + say(c, 2) + "·s + 1", 16 * s, 30 * s);
      const d = c * c - 4; g.fillStyle = d < -1e-9 ? "#ff8a8a" : RENK.altin2;
      g.font = `${14 * s}px "Space Grotesk", system-ui, sans-serif`;
      g.fillText(d < -1e-9 ? t("am_salinir") : Math.abs(d) <= 1e-9 ? t("am_kritik_h") : t("am_durulur"), 16 * s, 54 * s);
    }
  }
  // giriş canlandırması
  const giris = { c: 0.4, yon: 1, son: 0 };
  function girisAdim(zaman) {
    const cv = $("#c-giris"); if (!cv) return;
    if (!AZ_HAREKET) {
      const dt = giris.son ? Math.min(64, zaman - giris.son) : 16; giris.son = zaman;
      giris.c += giris.yon * dt * 0.00032 * (Math.abs(giris.c - 2) < 0.15 ? 0.35 : 1);
      if (giris.c > 3.4) { giris.c = 3.4; giris.yon = -1; } if (giris.c < 0.3) { giris.c = 0.3; giris.yon = 1; }
    }
    duzlemCiz(cv, AZ_HAREKET ? 1.2 : giris.c, { yazi: true });
    if (!AZ_HAREKET) requestAnimationFrame(girisAdim);
  }

  // ------------------------------------------------------------ amortisör
  const am = { k: 60, sonuc: null, istek: 0 };
  function konum(c, tt) {
    const z = c / 2;
    if (Math.abs(c - 2) < 1e-9) return Math.exp(-tt) * (1 + tt);
    if (c < 2) { const w = Math.sqrt(1 - z * z); return Math.exp(-z * tt) * (Math.cos(w * tt) + (z / w) * Math.sin(w * tt)); }
    const r = Math.sqrt(z * z - 1), r1 = -z + r, r2 = -z - r; return (r1 * Math.exp(r2 * tt) - r2 * Math.exp(r1 * tt)) / (r1 - r2);
  }
  function yanitCiz(c) {
    const cv = $("#c-am"), { g, W, H } = tuval(cv, 0.62), s = Math.max(0.85, Math.min(1.2, W / 520));
    const sol = 34 * s, sag = 12 * s, ust2 = 14 * s, alt = 34 * s, T = 16;
    const X = (x) => sol + (x / T) * (W - sol - sag), Y = (y) => ust2 + ((1.05 - y) / 2.1) * (H - ust2 - alt);
    g.clearRect(0, 0, W, H); g.fillStyle = "#0b0e14"; g.fillRect(0, 0, W, H);
    g.strokeStyle = "rgba(151,166,182,.14)"; g.lineWidth = 1;
    for (const y of [-1, -0.5, 0.5, 1]) { g.beginPath(); g.moveTo(sol, Y(y)); g.lineTo(W - sag, Y(y)); g.stroke(); }
    g.strokeStyle = "rgba(151,166,182,.4)"; g.beginPath(); g.moveTo(sol, Y(0)); g.lineTo(W - sag, Y(0)); g.stroke();
    g.fillStyle = RENK.metin; g.font = `${12 * s}px "Space Grotesk", system-ui, sans-serif`; g.textAlign = "right";
    for (const y of [-1, 0, 1]) g.fillText(say(y, 0), sol - 7 * s, Y(y) + 4 * s);
    g.textAlign = "center"; for (const x of [0, 4, 8, 12]) g.fillText(String(x), X(x), H - alt + 18 * s);
    g.textAlign = "right"; g.fillText(t("am_zaman") + " →", W - sag, H - alt + 18 * s);
    if (Math.abs(c - 2) > 1e-9) { // kritik başvuru (kesik)
      g.strokeStyle = "rgba(151,166,182,.55)"; g.setLineDash([5, 5]); g.lineWidth = 1.5; g.beginPath();
      for (let i = 0; i <= 320; i++) { const tt = (i / 320) * T; i ? g.lineTo(X(tt), Y(konum(2, tt))) : g.moveTo(X(tt), Y(konum(2, tt))); } g.stroke(); g.setLineDash([]);
      g.fillStyle = RENK.metin; g.textAlign = "left"; g.fillText("c = 2", X(2.5) + 4 * s, Y(konum(2, 2.5)) - 6 * s);
    }
    g.strokeStyle = c < 2 - 1e-9 ? "#ff8a8a" : RENK.altin2; g.lineWidth = 2.2; g.beginPath();
    for (let i = 0; i <= 640; i++) { const tt = (i / 640) * T; const y = konum(c, tt); i ? g.lineTo(X(tt), Y(y)) : g.moveTo(X(tt), Y(y)); } g.stroke();
    cv.setAttribute("aria-label", t("am_grafik") + ", c = " + say(c, 2));
  }
  function amCiz() {
    const c = am.k / 100;
    $("#am-c-y").textContent = "c = " + say(c, 2);
    $$("#am-hizli button").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.c === am.k)));
    yanitCiz(c); duzlemCiz($("#c-am-d"), c);
    $("#c-am-d").setAttribute("aria-label", t("am_duzlem"));
    const r = am.sonuc; if (!r || r.k !== am.k) return;
    const s = r.sonuc, hk = $("#am-hukum");
    hk.className = "hukum " + (s.C > 0 ? "disi" : "negatif");
    hk.innerHTML = "<b>" + esc(s.C > 0 ? t("am_salinir") : s.katliFazla > 0 ? t("am_kritik_h") : t("am_durulur")) + "</b>";
    let p;
    if (s.tanik) {
      const m = s.m.map(kesirGoster);
      p = t("am_tanik_p", { H1: `<code>[[${m[1]}, ${m[2]}], [${m[2]}, ${m[3]}]]</code>`, w: `<code>${s.tanik.w.map(kesirGoster).join(", ")}</code>`, deger: `<code>${kesirGoster(s.tanik.deger)}</code>` });
    } else {
      p = t("am_poz_p", { piv: t(s.H.sifir > 0 ? "am_poz_sifir" : "am_poz_pozitif"), N: s.sturm.N, N_s: dil === "en" && s.sturm.N !== 1 ? "s" : "" });
    }
    $("#am-sert-p").innerHTML = p;
  }
  async function amHesap() {
    const k = am.k, c = (k / 100).toFixed(2), istek = ++am.istek;
    const g = await sor("coz", { katsayi: ["1", c, "1"] });
    if (istek !== am.istek || g.hata) return;
    am.sonuc = { k, sonuc: g.sonuc }; amCiz();
  }

  // ------------------------------------------------------------ dene
  const ORNEK = [
    ["on_wilk_b", "ip_wilk_b", "(x+1)(x+2)(x+3)(x+4)(x+5)(x+6)(x+7)(x+8)(x+9)(x+10)(x+11)(x+12)(x+13)(x+14)(x+15)(x+16)(x+17)(x+18)(x+19)(x+20) + 2^-23x^19"],
    ["on_wilk", "ip_wilk", "(x+1)(x+2)(x+3)(x+4)(x+5)(x+6)(x+7)(x+8)(x+9)(x+10)(x+11)(x+12)(x+13)(x+14)(x+15)(x+16)(x+17)(x+18)(x+19)(x+20)"],
    ["on_gizli", "ip_gizli", "(x+1)(x+2)(x+3)(x+4)(x+5)(x+6)(x+7)(x+8)(x+9)(x+10)((x+11/2)^2 + 1/1000000)"],
    ["on_euler", "ip_euler", "x^11 + 4083x^10 + 478271x^9 + 10187685x^8 + 66318474x^7 + 162512286x^6 + 162512286x^5 + 66318474x^4 + 10187685x^3 + 478271x^2 + 4083x + 1"],
    ["on_leg", "ip_leg", "(6435x^8 - 12012x^6 + 6930x^4 - 1260x^2 + 35)/128"],
    ["on_ayna_ici", "ip_ayna_ici", "(1+z)(1+z/4)(1+z/9)"],
    ["on_ayna_disi", "ip_ayna_disi", "1 + 100320/9840769 z + 256/9840769 z^2"]
  ];
  const dn = { ornek: 0, sonuc: null, makbuz: null, ms: 0, harf: "x", istek: 0 };
  function ornekDugmeleri() {
    $("#dn-ornekler").innerHTML = ORNEK.map((o, i) => `<button type="button" data-i="${i}" aria-pressed="${dn.ornek === i}">${esc(t(o[0]))}</button>`).join("");
    $$("#dn-ornekler button").forEach((b) => b.addEventListener("click", () => { dn.ornek = +b.dataset.i; $("#dn-girdi").value = ORNEK[dn.ornek][2]; ornekDugmeleri(); dnHesap(); }));
    $("#dn-aciklama").textContent = dn.ornek >= 0 ? t(ORNEK[dn.ornek][1]) : "";
  }
  async function dnHesap() {
    const ifade = $("#dn-girdi").value, istek = ++dn.istek;
    dn.harf = (/[sS]/.test(ifade) && !/[xX]/.test(ifade)) ? "s" : (/[zZ]/.test(ifade) && !/[xX]/.test(ifade)) ? "z" : "x";
    $("#dn-hukum").innerHTML = "<b>" + esc(t("dn_bekle")) + "</b>"; $("#dn-hata").hidden = true;
    const g = await sor("coz", { ifade });
    if (istek !== dn.istek) return;
    if (g.hata) { $("#dn-hata").textContent = t("dn_hata", { hata: hataCevir(g.hata) }); $("#dn-hata").hidden = false; $("#dn-hukum").innerHTML = "<b>—</b>"; return; }
    dn.sonuc = g.sonuc; dn.makbuz = g.makbuz; dn.ms = g.ms;
    dnCiz(); mkSecili(); mkTemizle();
  }
  function dnCiz() {
    const s = dn.sonuc; if (!s) return;
    $("#dn-okunan").innerHTML = `<span>${esc(t("dn_okunan"))}:</span> ${esc(polinomYaz(s.katsayi, dn.harf))} <span>· ${esc(t("dn_derece"))} ${s.derece}</span>`;
    const hk = $("#dn-hukum");
    let b;
    if (s.hukum === "YALNIZ_SIFIR") b = t("hk_sifir");
    else if (s.C > 0) b = t("hk_disi", { C: s.C, C_s: dil === "en" && s.C !== 1 ? "s" : "" });
    else if (s.hukum === "HEPSI_NEGATIF") b = t("hk_negatif");
    else if (s.P > 0) b = t("hk_gercel", { P: s.P });
    else b = t("hk_gercel0", { z0: s.sifirKok });
    hk.className = "hukum " + (s.C > 0 ? "disi" : s.hukum === "HEPSI_NEGATIF" ? "negatif" : "gercel");
    hk.innerHTML = "<b>" + esc(b) + "</b>";
    const yonga = (n, ad) => `<span class="${n ? "" : "sifirsay"}"><b>${n}</b>${esc(t(ad))}</span>`;
    $("#dn-yongalar").innerHTML = yonga(s.N, "say_neg") + yonga(s.P, "say_poz") + yonga(s.C, "say_cift") + yonga(s.sifirKok, "say_sifir") + yonga(s.katliFazla || 0, "say_katli");
    if (s.H) { pivotCiz($("#dn-pH"), s.H.pivotIsaret, s.e, s.e > 24); pivotCiz($("#dn-pH1"), s.H1.pivotIsaret, s.e, s.e > 24); }
    else { $("#dn-pH").innerHTML = ""; $("#dn-pH1").innerHTML = ""; }
    let p = "";
    if (s.tanik) {
      const hane = Math.max(...s.tanik.w.map((x) => x.replace("-", "").length));
      p = t(s.tanik.matris === "H1" ? "sert_H1" : "sert_H", { n: s.tanik.w.length, hane: say(hane, 0), deger: `<code>${esc(sayiKisa(s.tanik.deger, 24))}</code>` });
    } else if (s.H) p = t("sert_poz", { n: s.e, piv: t(s.H.sifir > 0 ? "am_poz_sifir" : "am_poz_pozitif") });
    $("#dn-sert-p").innerHTML = p;
    $("#dn-sturm").textContent = s.sturm ? t("sert_sturm", { N: s.sturm.N, P: s.sturm.P }) : "";
    $("#dn-yon").textContent = s.yon ? t(s.yon === "sonsuz" ? "sert_yon_sonsuz" : "sert_yon_sifir") : "";
    $("#dn-sure").textContent = t("sert_sure", { ms: sure(dn.ms), surum: s.surum });
    // ayrıntı: w ve momentler
    const satir = [];
    if (s.tanik) satir.push(`<span>${esc(t("w_ad"))} (${s.tanik.matris}):</span>`, ...s.tanik.w.map((x, i) => `w<sub>${i}</sub> = ${esc(x)}`));
    if (s.m && s.m.length) satir.push(`<span>${esc(t("m_ad"))}:</span>`, ...s.m.map((x, i) => `m<sub>${i}</sub> = ${esc(x)}`));
    $("#dn-detay-kutu").innerHTML = satir.join("<br>");
  }

  // ------------------------------------------------------------ makbuz
  const mk = { son: null, etiket: "" };
  function mkSecili() {
    const k = dn.makbuz; if (!k) { $("#mk-secili").textContent = t("mk_yok"); return; }
    const ad = dn.ornek >= 0 ? t(ORNEK[dn.ornek][0]) : polinomYaz(dn.sonuc.katsayi, dn.harf);
    $("#mk-secili").textContent = t("mk_secili", { ad, d: dn.sonuc.derece, hukum: t("hukum_" + dn.sonuc.hukum), sha: k.sha256.slice(0, 16) });
  }
  function mkTemizle() { $("#mk-sonuc").textContent = ""; $("#mk-sonuc").className = "mk-baslik"; $("#mk-sonuc-alt").textContent = ""; $("#mk-liste").innerHTML = ""; mk.son = null; }
  function ayrintiYaz(d) {
    const a = d.ayrinti || {};
    switch (d.ad) {
      case "muhur": return (a.hesap || "").slice(0, 32) + "…";
      case "polinom": return t("ay_polinom", { d: a.derece, z: a.sifirKok, y: a.yon === "sonsuz" ? "∞" : "0" });
      case "moment": return a.ilkHata >= 0 ? t("ay_moment_hata", { k: a.ilkHata }) : t("ay_moment", { n: a.adet });
      case "sayim": return `N = ${a.N} · P = ${a.P} · C = ${a.C} · ${a.farkli} ${t("ay_farkli")}`;
      case "atalet": return a.H ? `H (${a.H.join(", ")}) · H₁ (${a.H1.join(", ")})` : "";
      case "hukum": return a.hukum ? t("hukum_" + a.hukum) : "";
      case "tanik": return a.gerekli ? `${a.gerekli === "H1" ? "H₁" : "H"} · ${a.negatif === false ? "wᵀMw ≥ 0" : "wᵀMw < 0"} · ${a.esit === false ? t("ay_tanik_farkli") : t("ay_tanik_esit")}` : t("ay_tanik_yok");
      default: return a.hata || "";
    }
  }
  function mkCiz() {
    const r = mk.son; if (!r) return;
    const d = r.sonuc, kalan = d.sonuc.filter((x) => !x.ok).length, n = d.sonuc.length;
    $("#mk-sonuc").textContent = d.ok ? t("mk_iyi", { n }) : t("mk_kotu", { k: kalan, n });
    $("#mk-sonuc").className = "mk-baslik " + (d.ok ? "iyi" : "kotu");
    $("#mk-sonuc-alt").textContent = r.etiket === "boz" ? t("mk_alt_boz", { alan: t(r.alan) }) : r.etiket === "boz2" ? t("mk_alt_boz2", { alan: t(r.alan) }) : r.etiket === "dosya" ? t("mk_alt_dosya", { ad: r.dosya }) : (d.ok ? t("mk_alt_iyi") : "");
    $("#mk-liste").innerHTML = d.sonuc.map((x) => `<li>${x.ok ? tik : carpi}<span>${esc(t("d_" + x.ad))}<small>${esc(ayrintiYaz(x))}</small></span></li>`).join("");
  }
  async function mkDenetle(makbuz, etiket, ek) {
    [$("#mk-dugme"), $("#mk-boz"), $("#mk-boz2")].forEach((b) => (b.disabled = true));
    const g = await sor("denetle", { makbuz });
    [$("#mk-dugme"), $("#mk-boz"), $("#mk-boz2")].forEach((b) => (b.disabled = false));
    if (g.hata) { $("#mk-sonuc").textContent = g.hata; return; }
    mk.son = Object.assign({ sonuc: g.sonuc, etiket }, ek || {}); mkCiz();
  }
  function haneDegistir(s) { // son rakamı değiştir; işaret, kesir çizgisi ve baştaki sıfırsızlık korunur
    const i = s.search(/\d(?=[^\d]*$)/); if (i < 0) return s;
    const r = s[i], y = r === "9" ? "8" : String(+r + 1);
    const tt = s.slice(0, i) + y + s.slice(i + 1); return /\/0+$/.test(tt) ? s.slice(0, i) + "1" + s.slice(i + 1) : tt;
  }
  async function mkBoz(yenidenMuhur) {
    const k = dn.makbuz; if (!k) return;
    const govde = JSON.parse(JSON.stringify(k.govde)); let alan;
    if (!yenidenMuhur && govde.tanik && govde.tanik.w.length) { const i = govde.tanik.w.findIndex((x) => x !== "0"); govde.tanik.w[i] = haneDegistir(govde.tanik.w[i]); alan = "mk_alan_w"; }
    else { const i = govde.katsayi.findIndex((x) => x !== "0"); govde.katsayi[i] = haneDegistir(govde.katsayi[i]); alan = "mk_alan_katsayi"; }
    let sha = k.sha256;
    if (yenidenMuhur) sha = (await sor("muhurle", { govde })).sha256;
    await mkDenetle({ govde, sha256: sha }, yenidenMuhur ? "boz2" : "boz", { alan });
  }

  // ------------------------------------------------------------ ξ
  const xi = { temel: null, son: null, istek: 0, gor: null };
  const SIFIRLAR = [14.134725, 21.02204, 25.010858, 30.424876, 32.935062, 37.586178, 40.918719, 43.327073, 48.005151, 49.773832, 52.970321, 56.446248, 59.347044];
  const xiGamma = () => +$("#xi-g").value / 2;
  const xiDelta = () => { const k = +$("#xi-d").value; return k === 0 ? 0 : 0.5 * Math.pow(10, (k - 600) / 100); };
  const deltaYazi = (d) => { if (d === 0) return "0"; const p = Number(d.toPrecision(3)); return p >= 0.001 ? say(p, Math.max(0, 2 - Math.floor(Math.log10(p)))) : p.toExponential(2).replace("e-", "×10⁻").replace(/(\d+)$/, (m) => ust(m)); };
  function xiTablo() {
    const v = xi.temel; if (!v) return;
    const satir = [];
    for (let k = 0; k < v.pivot.H.length; k++) {
      const a = v.pivot.H[k], b = v.pivot.H1[k];
      const h = (x) => `<td class="${x.i > 0 ? "ok" : ""}">${esc(usYaz(x.y))} ${x.i > 0 ? "&gt; 0 ✓" : x.i < 0 ? "&lt; 0" : "?"}<br><small>${esc(t("xi_gen"))} ${esc(usYaz(x.g))}</small></td>`;
      satir.push(`<tr><td>${k}</td>${h(a)}${h(b)}</tr>`);
    }
    $("#xi-tablo tbody").innerHTML = satir.join("");
    $("#xi-ortusme").textContent = t("xi_ortusme", { ms: sure(v.ms), o: v.ortusme[0], t: v.ortusme[1] });
    const art = [...v.pivot.H, ...v.pivot.H1].filter((x) => x.i > 0).length;
    $("#k3").textContent = art + " / " + (v.pivot.H.length + v.pivot.H1.length);
  }
  function xiCiz() {
    const g = xiGamma(), d = xiDelta();
    $("#xi-g-y").textContent = "γ = " + say(g, g % 1 ? 1 : 0); $("#xi-d-y").textContent = "δ = " + deltaYazi(d);
    gorCiz();
    const r = xi.son; if (!r) return;
    const hk = $("#xi-hukum"), n = r.pivot.ilk;
    if (r.d === 0) { hk.className = "hukum negatif"; hk.innerHTML = "<b>" + esc(t("xi_cizgide")) + "</b>"; }
    else if (n.H >= 0 || n.H1 >= 0) { const M = n.H1 >= 0 && (n.H < 0 || n.H1 <= n.H) ? "H₁" : "H", k = M === "H₁" ? n.H1 : n.H; hk.className = "hukum disi"; hk.innerHTML = "<b>" + esc(t("xi_gorunur", { k, M })) + "</b>"; }
    else { hk.className = "hukum negatif"; hk.innerHTML = "<b>" + esc(t("xi_gorunmez")) + "</b>"; }
    pivotCiz($("#xi-pH"), r.pivot.H.map((x) => x.i), 6); pivotCiz($("#xi-pH1"), r.pivot.H1.map((x) => x.i), 6);
  }
  let xiZaman = 0;
  function xiHesap() {
    xiCiz();
    clearTimeout(xiZaman);
    xiZaman = setTimeout(async () => {
      const g = xiGamma(), d = xiDelta(), istek = ++xi.istek;
      const dS = d === 0 ? "0" : String(Number(d.toPrecision(4)));
      const r = await sor("xi", { kok: VERI, delta: dS, gamma: String(g) });
      if (istek !== xi.istek || r.hata) return;
      xi.son = { pivot: r.pivot, d }; xiCiz();
    }, 60);
  }
  function gorCiz() {
    const svg = $("#g-gor"), v = xi.gor; if (!v) return;
    const W = Math.max(300, Math.round(svg.parentElement.getBoundingClientRect().width || 900)), H = Math.max(240, Math.round(W * 0.42));
    const dar = W < 560, sol = dar ? 44 : 64, sag = dar ? 10 : 18, ust2 = 18, alt = dar ? 40 : 44;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const gx0 = 6, gx1 = 60, ly0 = -7, ly1 = Math.log10(0.5);
    const X = (g) => sol + ((g - gx0) / (gx1 - gx0)) * (W - sol - sag);
    const Y = (d) => ust2 + ((ly1 - Math.log10(Math.max(d, 1e-7))) / (ly1 - ly0)) * (H - ust2 - alt);
    const ogeler = [];
    ogeler.push(`<defs><clipPath id="gor-kirp"><rect x="${sol}" y="${ust2}" width="${W - sol - sag}" height="${H - ust2 - alt}"/></clipPath></defs>`);
    ogeler.push(`<rect x="${sol}" y="${ust2}" width="${W - sol - sag}" height="${H - ust2 - alt}" fill="#0b0e14"/>`);
    for (let e = -7; e <= 0; e++) { const d = Math.pow(10, e); if (d > 0.5 || (dar && e % 2 === 0)) continue; ogeler.push(`<line x1="${sol}" x2="${W - sag}" y1="${Y(d)}" y2="${Y(d)}" stroke="rgba(151,166,182,.12)"/>`, `<text x="${sol - 8}" y="${Y(d) + 4}" text-anchor="end">10${ust(e)}</text>`); }
    ogeler.push(`<line x1="${sol}" x2="${W - sag}" y1="${Y(0.5)}" y2="${Y(0.5)}" stroke="rgba(151,166,182,.3)"/>`, `<text x="${sol - 8}" y="${Y(0.5) + 4}" text-anchor="end">½</text>`);
    for (let g = 10; g <= 60; g += dar ? 20 : 10) ogeler.push(`<text x="${X(g)}" y="${H - alt + 20}" text-anchor="middle">${g}</text>`);
    ogeler.push(`<text x="${W - sag}" y="${H - 6}" text-anchor="end">${esc(t("xi_eksen_g"))} →</text>`, `<text x="${sol}" y="${ust2 - 4}" text-anchor="start">${esc(t("xi_eksen_d"))}</text>`);
    // görülmeyen bölge: eğrinin altı ve görünmeyen yükseklikler
    const satir = v.satir, adim = (X(7) - X(6));
    ogeler.push('<g clip-path="url(#gor-kirp)">');
    for (const s of satir) {
      const x = X(s.gamma) - adim / 2, ustY = s.gorunur ? Y(+s.delta_min_kesir.split("/")[0] / +(s.delta_min_kesir.split("/")[1] || 1)) : Y(0.5);
      ogeler.push(`<rect x="${x}" y="${ustY}" width="${adim + 0.5}" height="${Math.max(0, H - alt - ustY)}" fill="rgba(220,60,61,.13)"/>`);
    }
    ogeler.push('</g>');
    for (const z of SIFIRLAR) ogeler.push(`<line x1="${X(z)}" x2="${X(z)}" y1="${H - alt}" y2="${H - alt - 9}" stroke="${RENK.metin}" stroke-width="1.5"/>`);
    const gor = satir.filter((s) => s.gorunur).map((s) => [s.gamma, +s.delta_min_kesir.split("/")[0] / +(s.delta_min_kesir.split("/")[1] || 1)]);
    ogeler.push(`<polyline fill="none" stroke="${RENK.altin2}" stroke-width="2" points="${gor.map(([g, d]) => X(g) + "," + Y(d)).join(" ")}"/>`);
    for (const [g, d] of gor) ogeler.push(`<circle cx="${X(g)}" cy="${Y(d)}" r="3.2" fill="${RENK.altin2}"/>`);
    // sizin sıfırınız
    const cg = xiGamma(), cd = xiDelta();
    ogeler.push(`<circle cx="${X(cg)}" cy="${Y(cd === 0 ? 1e-7 : cd)}" r="6" fill="#fff" stroke="#0b0e14" stroke-width="2"/>`);
    ogeler.push(`<rect id="gor-ortu" x="${sol}" y="${ust2}" width="${W - sol - sag}" height="${H - ust2 - alt}" fill="transparent"/>`);
    svg.innerHTML = ogeler.join("");
    svg.setAttribute("aria-label", t("xi_grafik_b"));
    const ip = $("#ip-gor"), ortu = svg.querySelector("#gor-ortu");
    ortu.addEventListener("mousemove", (ev) => {
      const r = svg.getBoundingClientRect(), x = ((ev.clientX - r.left) / r.width) * W;
      const g = Math.round(gx0 + ((x - sol) / (W - sol - sag)) * (gx1 - gx0)); const s = satir.find((q) => q.gamma === g); if (!s) return;
      ip.innerHTML = `γ = <b>${g}</b> · ` + (s.gorunur ? `δ<sub>min</sub> = <b>${esc(usYaz(s.delta_min))}</b>` : esc(t("xi_lej_yok")));
      ip.style.display = "block"; const px = (X(g) / W) * r.width; ip.style.left = Math.min(r.width - 220, Math.max(0, px + 12)) + "px"; ip.style.top = (r.height * 0.28) + "px";
    });
    ortu.addEventListener("mouseleave", () => (ip.style.display = "none"));
    $("#xi-sayilar").innerHTML = satir.map((s) => `γ = ${s.gamma}: ${s.gorunur ? "δ<sub>min</sub> = " + esc(usYaz(s.delta_min)) + " <span>(" + esc(s.delta_min_kesir) + ")</span>" : "<span>" + esc(t("xi_lej_yok")) + "</span>"}`).join("<br>") + `<br><span>${esc(v.kaynak)}</span>`;
  }

  // ------------------------------------------------------------ dil
  function setLang(y) {
    dil = y === "tr" ? "tr" : "en";
    document.documentElement.lang = dil;
    $$("[data-i18n]").forEach((e) => { const m = METIN[dil][e.getAttribute("data-i18n")]; if (m !== undefined) e.innerHTML = m; });
    $("#langBtn").innerHTML = "&#127760; " + (dil === "en" ? "TR" : "EN");
    $("#langBtn").setAttribute("aria-label", t("dil_dugme"));
    $("#c-giris").setAttribute("aria-label", t("giris_etk"));
    const adres = ["Akifoltu", String.fromCharCode(64), "gmail", ".", "com"].join("");
    $("#eposta").textContent = adres; $("#eposta").href = "mail" + "to:" + adres;
    $("#destek-eposta").href = "mail" + "to:" + adres + "?subject=" + encodeURIComponent(t("destek_konu"));
    if (sinav) $("#kapsam").innerHTML = t("kapsam", { test: say(sinav.test, 0), rec: say(sinav.makbuz_gecti, 0), boz: say(sinav.bozma_toplam, 0) });
    ornekDugmeleri(); amCiz(); dnCiz(); mkSecili(); mkCiz(); xiTablo(); xiCiz();
    if (AZ_HAREKET) duzlemCiz($("#c-giris"), 1.2, { yazi: true });
    try { localStorage.setItem("mao-lang", dil); } catch (e) {}
  }

  // ------------------------------------------------------------ başlangıç
  let sinav = null;
  async function basla() {
    let b0 = "en";
    try { const q = localStorage.getItem("mao-lang"); if (q === "tr" || q === "en") b0 = q; else if ((navigator.language || "").toLowerCase().startsWith("tr")) b0 = "tr"; } catch (e) {}
    $("#langBtn").addEventListener("click", () => setLang(dil === "en" ? "tr" : "en"));
    $("#dn-girdi").value = ORNEK[0][2];
    setLang(b0);
    requestAnimationFrame(girisAdim);
    let boyZaman = 0; window.addEventListener("resize", () => { clearTimeout(boyZaman); boyZaman = setTimeout(() => { amCiz(); gorCiz(); if (AZ_HAREKET) duzlemCiz($("#c-giris"), 1.2, { yazi: true }); }, 120); });
    // amortisör
    $("#am-c").addEventListener("input", () => { am.k = +$("#am-c").value; amCiz(); amHesap(); });
    $$("#am-hizli button").forEach((b) => b.addEventListener("click", () => { am.k = +b.dataset.c; $("#am-c").value = am.k; amCiz(); amHesap(); }));
    amCiz(); amHesap();
    // dene
    $("#dn-form").addEventListener("submit", (ev) => { ev.preventDefault(); dn.ornek = ORNEK.findIndex((o) => o[2] === $("#dn-girdi").value); ornekDugmeleri(); dnHesap(); });
    $("#dn-indir").addEventListener("click", () => {
      if (!dn.makbuz) return;
      const b = new Blob([JSON.stringify(dn.makbuz, null, 1)], { type: "application/json" }), a = document.createElement("a");
      a.href = URL.createObjectURL(b); a.download = "kok_makbuz_" + dn.makbuz.sha256.slice(0, 12) + ".json"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    });
    $("#dn-denetle").addEventListener("click", () => { if (dn.makbuz) mkDenetle(dn.makbuz, "dogru"); });
    dnHesap();
    // makbuz
    $("#mk-dugme").addEventListener("click", () => { if (dn.makbuz) mkDenetle(dn.makbuz, "dogru"); });
    $("#mk-boz").addEventListener("click", () => mkBoz(false));
    $("#mk-boz2").addEventListener("click", () => mkBoz(true));
    $("#mk-dosya").addEventListener("change", async (ev) => {
      const f = ev.target.files && ev.target.files[0]; if (!f) return;
      try { const j = JSON.parse(await f.text()); if (!j || !j.govde || !j.sha256) throw new Error(); await mkDenetle(j, "dosya", { dosya: f.name }); }
      catch (e) { mkTemizle(); $("#mk-sonuc").textContent = t("mk_dosya_hata"); $("#mk-sonuc").className = "mk-baslik kotu"; }
      ev.target.value = "";
    });
    // ξ ve sınav sayıları
    try {
      const [gor, sn] = await Promise.all([fetch(VERI + "gorunurluk_v1.json").then((r) => r.json()), fetch(VERI + "sinav_v1.json").then((r) => r.json())]);
      xi.gor = gor; sinav = sn;
      $("#k1").textContent = say(sn.test, 0);
      $("#kapsam").innerHTML = t("kapsam", { test: say(sn.test, 0), rec: say(sn.makbuz_gecti, 0), boz: say(sn.bozma_toplam, 0) });
    } catch (e) { $("#xi-ortusme").textContent = t("hata"); }
    const tm = await sor("xi_temel", { kok: VERI });
    if (!tm.hata) { xi.temel = tm; xiTablo(); } else $("#xi-ortusme").textContent = t("hata");
    $("#xi-g").addEventListener("input", xiHesap); $("#xi-d").addEventListener("input", xiHesap);
    xiHesap();
  }
  basla();
})();
