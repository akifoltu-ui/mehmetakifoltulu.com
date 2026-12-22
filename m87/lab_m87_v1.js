/* lab_m87_v1.js — M87* gizleme bedeli laboratuvarı. Her sayı makbuzlardan (veri/dizin.json) gelir. */
"use strict";
(function () {
  const $ = (s) => document.querySelector(s), $$ = (s) => Array.from(document.querySelectorAll(s));
  const VERI = "veri/", N = 64, UAS = 2.0;
  const RENK = { altin: "#d28e05", mavi: "#338ced", turuncu: "#e76624", gri: "#9aa4b0", metin: "#97a6b6", silik: "#6f7f90" };
  const SC_SIRA = ["snr_x4", "snr_x10", "snr_x24", "ayni_konum", "glt", "amt", "uzay"];
  const PA_HEPSI = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];
  let dil = "en", dizin = null, kara = null;
  const durum = { tur: "golge", golge: { r: 15, a: 1 }, nokta: { pa: 0, f: 30, w: 12 }, ince: { f: 30 }, hassas: 1, ekle: "yok" };
  let son = null;            // çizilen son seçim: { oz, sc, A, B, H, F, ... }

  // ------------------------------------------------------------ yardımcılar
  const t = (k, o) => { let s = (METIN[dil] && METIN[dil][k]) ?? METIN.en[k] ?? k; for (const a in o || {}) s = s.split("{" + a + "}").join(o[a]); return s; };
  const yerel = () => (dil === "tr" ? "tr-TR" : "en-US");
  const say = (x, d) => new Intl.NumberFormat(yerel(), { minimumFractionDigits: d, maximumFractionDigits: d }).format(x);
  const yuzde = (v, d = 1, isaret = false) => {
    if (Math.abs(v) < 0.1 && v !== 0 && d < 2) d = 2;
    const g = say(Math.abs(v), d), s = isaret ? (v > 0 ? "+" : v < 0 ? "−" : "") : (v < 0 ? "−" : "");
    return dil === "tr" ? s + "%" + g : s + g + "%";
  };
  // İkili dosyalar .bin olarak gelir; window.M87_B64 açıksa aynı baytlar .b64.json içinde base64 olarak okunur
  const B64 = typeof window !== "undefined" && window.M87_B64 === true;
  const b64Cevir = (s) => { const t = atob(s), u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); return u.buffer; };
  const onbellek = new Map();
  function al(url, tur) {
    const k = tur + ":" + url;
    if (!onbellek.has(k)) {
      const b64 = B64 && tur === "bin" && /\.bin$/.test(url), u = b64 ? url.replace(/\.bin$/, ".b64.json") : url;
      onbellek.set(k, fetch(u, { cache: "force-cache" }).then((r) => { if (!r.ok) throw new Error(u + " " + r.status); return tur === "json" || b64 ? r.json() : tur === "text" ? r.text() : r.arrayBuffer(); })
        .then((v) => (b64 ? b64Cevir(v.b64) : v)));
    }
    return onbellek.get(k);
  }
  const f64 = (buf, i, n) => new Float64Array(buf.slice(i * 8 * n, (i + 1) * 8 * n));
  const rad = (d) => (d * Math.PI) / 180;

  // ------------------------------------------------------------ seçim → anahtar
  function scAnahtar() { return durum.hassas > 1 ? "snr_x" + durum.hassas : durum.ekle === "yok" ? "taban_2017" : durum.ekle; }
  function ozAnahtar() {
    const d = durum;
    if (d.tur === "golge") return `golge_r${d.golge.r}_a${d.golge.a === 1 ? "1" : "0.5"}`;
    if (d.tur === "guney") return "guney_asimetri";
    if (d.tur === "nokta") return `nokta_pa${d.nokta.pa}_f${d.nokta.f}mJy` + (d.nokta.w !== 12 ? `_w${d.nokta.w}` : "");
    return `ince_halka_w4_f${d.ince.f}mJy`;
  }
  const var_mi = (sc, oz) => !!(dizin && dizin.makbuzlar[sc + "|" + oz]);
  function ozAdi(oz) {
    const a = dizin.ozellikler[oz].aciklama;
    if (oz.startsWith("golge")) return t("oz_golge", { r: say(a.bolge_yaricap_uas, 0), d: t(a.alfa === 1 ? "oz_golge_tam" : "oz_golge_yari") });
    if (oz === "guney_asimetri") return t("oz_guney");
    if (oz.startsWith("nokta")) return t("oz_nokta", { f: say(a.aki_Jy * 1e3, 0), w: say(a.fwhm_uas, 0), pa: say(a.pa_derece, 0) });
    return t("oz_ince", { f: say(a.aki_Jy * 1e3, 0) });
  }
  const scAdi = (sc) => t("sc_" + sc);

  // ------------------------------------------------------------ renk haritaları
  const AFMHOT = new Uint8ClampedArray(256 * 3);
  for (let i = 0; i < 256; i++) { const x = i / 255; AFMHOT[3 * i] = 255 * Math.min(1, 2 * x); AFMHOT[3 * i + 1] = 255 * Math.max(0, Math.min(1, 2 * x - 0.5)); AFMHOT[3 * i + 2] = 255 * Math.max(0, Math.min(1, 2 * x - 1)); }
  const hexRgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const ORTA = hexRgb("#1b2029"), EKSI = hexRgb(RENK.mavi), ARTI = hexRgb(RENK.turuncu);
  function goruntuCiz(tuval, dizi, olcek, tur) {
    const k = document.createElement("canvas"); k.width = k.height = N;
    const y = k.getContext("2d"), d = y.createImageData(N, N);
    for (let i = 0; i < N * N; i++) {
      let r, g, b;
      if (tur === "fark") {
        const v = Math.max(-1, Math.min(1, dizi[i] / olcek)), u = v >= 0 ? ARTI : EKSI, a = Math.abs(v);
        r = ORTA[0] + (u[0] - ORTA[0]) * a; g = ORTA[1] + (u[1] - ORTA[1]) * a; b = ORTA[2] + (u[2] - ORTA[2]) * a;
      } else {
        const j = Math.max(0, Math.min(255, Math.round((255 * dizi[i]) / olcek)));
        r = AFMHOT[3 * j]; g = AFMHOT[3 * j + 1]; b = AFMHOT[3 * j + 2];
      }
      d.data[4 * i] = r; d.data[4 * i + 1] = g; d.data[4 * i + 2] = b; d.data[4 * i + 3] = 255;
    }
    y.putImageData(d, 0, 0);
    const c = tuval.getContext("2d");
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high";
    c.clearRect(0, 0, tuval.width, tuval.height);
    c.drawImage(k, 0, 0, tuval.width, tuval.height);
    return c;
  }
  // μas (doğu x, kuzey y) → tuval pikseli
  const tuvalXY = (tuval, x, y) => { const s = tuval.width / N; return [((N / 2 - 0.5) - x / UAS + 0.5) * s, ((N / 2 - 0.5) - y / UAS + 0.5) * s]; };
  function olcekCubugu(c, tuval) {
    const s = tuval.width / N, L = (20 / UAS) * s, x0 = tuval.width * 0.06, y0 = tuval.height * 0.94;
    c.strokeStyle = "rgba(255,255,255,.75)"; c.lineWidth = Math.max(1.5, tuval.width / 420);
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + L, y0); c.stroke();
    c.fillStyle = "rgba(255,255,255,.8)"; c.font = `300 ${Math.round(tuval.width / 30)}px 'Space Grotesk',sans-serif`;
    c.fillText("20 μas", x0, y0 - tuval.width / 70);
    // pusula: N yukarı, E sol
    const px = tuval.width * 0.9, py = tuval.height * 0.9, u = tuval.width / 18;
    c.beginPath(); c.moveTo(px, py); c.lineTo(px, py - u); c.moveTo(px, py); c.lineTo(px - u, py); c.stroke();
    c.font = `300 ${Math.round(tuval.width / 36)}px 'Space Grotesk',sans-serif`; c.textAlign = "center";
    c.fillText("N", px, py - u - tuval.width / 90); c.textAlign = "right"; c.fillText("E", px - u - tuval.width / 120, py + tuval.width / 110); c.textAlign = "left";
  }
  function bilinear(dizi, x, y) {
    const c = (N / 2 - 0.5) - x / UAS, r = (N / 2 - 0.5) - y / UAS, c0 = Math.floor(c), r0 = Math.floor(r), fc = c - c0, fr = r - r0;
    let s = 0;
    for (const [dr, wr] of [[0, 1 - fr], [1, fr]]) for (const [dc, wc] of [[0, 1 - fc], [1, fc]]) {
      const rr = r0 + dr, cc = c0 + dc;
      if (rr >= 0 && rr < N && cc >= 0 && cc < N) s += wr * wc * dizi[rr * N + cc];
    }
    return s;
  }

  // ------------------------------------------------------------ denetimler (kontroller)
  function dugmeler(kap, secenekler, secili, sec, devre) {
    kap.innerHTML = "";
    for (const [deger, ad] of secenekler) {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = ad; b.setAttribute("aria-pressed", String(deger === secili));
      if (devre && devre(deger)) { b.disabled = true; b.title = t("olcmedik"); }
      b.addEventListener("click", () => sec(deger));
      kap.appendChild(b);
    }
  }
  function satir(ad, kap) {
    const d = document.createElement("div"); d.className = "kontrol";
    d.innerHTML = `<span class="grup-ad">${ad}</span><div class="secenek"></div>`;
    kap.appendChild(d); return d.querySelector(".secenek");
  }
  function kontroller() {
    if (!dizin) return;
    const sc = scAnahtar();
    dugmeler($("#s-tur"), [["golge", t("tur_golge")], ["guney", t("tur_guney")], ["nokta", t("tur_nokta")], ["ince", t("tur_ince")]], durum.tur, (v) => { durum.tur = v; uygunlastir(); yenile(); });
    const alt = $("#alt-secenekler"); alt.innerHTML = "";
    if (durum.tur === "golge") {
      dugmeler(satir(t("g_yaricap"), alt), [[12, "12 μas"], [15, "15 μas"]], durum.golge.r, (v) => { durum.golge.r = v; yenile(); });
      dugmeler(satir(t("g_dolgu"), alt), [[0.5, t("dolgu_yari")], [1, t("dolgu_tam")]], durum.golge.a, (v) => { durum.golge.a = v; yenile(); });
    } else if (durum.tur === "nokta") {
      dugmeler(satir(t("g_parlak"), alt), [6, 12, 30, 60, 120].map((f) => [f, f + " mJy"]), durum.nokta.f, (v) => { durum.nokta = { pa: 0, f: v, w: 12 }; yenile(); },
        (v) => !var_mi(sc, `nokta_pa0_f${v}mJy`));
      dugmeler(satir(t("g_boyut"), alt), [12, 8, 6, 4].map((w) => [w, w + " μas"]), durum.nokta.w, (v) => { durum.nokta = { pa: 0, f: 30, w: v }; yenile(); },
        (v) => !var_mi(sc, `nokta_pa0_f30mJy` + (v !== 12 ? `_w${v}` : "")));
    } else if (durum.tur === "ince") {
      dugmeler(satir(t("g_parlak"), alt), [15, 30, 45, 60, 90, 120].map((f) => [f, f + " mJy"]), durum.ince.f, (v) => { durum.ince.f = v; uygunlastir(); yenile(); });
    }
    $("#tur-ipucu").textContent = t("ip_" + durum.tur);
    const oz = ozAnahtar();
    dugmeler($("#s-hassas"), [[1, t("hassas_1")], [4, "×4"], [10, "×10"], [24, "×24"]], durum.hassas, (v) => { durum.hassas = v; if (v > 1) durum.ekle = "yok"; yenile(); },
      (v) => !var_mi(v > 1 ? "snr_x" + v : "taban_2017", oz));
    const ekle = [["yok", t("ekle_yok")], ["ayni_konum", t("ekle_ayni_konum")], ["glt", t("ekle_glt")], ["amt", t("ekle_amt")], ["uzay", t("ekle_uzay")]];
    const ekleSec = (v) => { durum.ekle = v; if (v !== "yok") durum.hassas = 1; yenile(); };
    const ekleDevre = (v) => !var_mi(v === "yok" ? "taban_2017" : v, oz);
    dugmeler($("#s-ekle"), ekle, durum.hassas > 1 ? null : durum.ekle, ekleSec, ekleDevre);
    dugmeler($("#s-ekle2"), ekle, durum.hassas > 1 ? null : durum.ekle, ekleSec, ekleDevre);
  }
  // Seçili senaryo bu özellik için ölçülmediyse 2017 dizisine dön
  function uygunlastir() {
    if (!dizin) return;
    if (!var_mi(scAnahtar(), ozAnahtar())) { durum.hassas = 1; durum.ekle = "yok"; }
  }

  // ------------------------------------------------------------ laboratuvar çizimi
  let istek = 0;
  async function yenile() {
    kontroller();
    if (!dizin) return;
    const oz = ozAnahtar(), sc = scAnahtar(), benim = ++istek;
    $("#o-p1").textContent = t("yukleniyor");
    let ozb, mkb;
    try { [ozb, mkb] = await Promise.all([al(VERI + "ozellik/" + oz + ".bin", "bin"), al(VERI + "makbuz/" + sc + "/" + oz + ".bin", "bin")]); }
    catch (e) { $("#o-p1").textContent = t("hata"); return; }
    if (benim !== istek) return;
    const n = N * N, s = f64(ozb, 0, n), b = f64(ozb, 1, n), e = f64(mkb, 0, n);
    const A = new Float64Array(n), B = new Float64Array(n), F = new Float64Array(n);
    let bmax = 0, fmax = 0;
    for (let i = 0; i < n; i++) { A[i] = b[i] + s[i]; B[i] = b[i] + e[i]; F[i] = s[i] - e[i]; bmax = Math.max(bmax, b[i]); fmax = Math.max(fmax, Math.abs(F[i])); }
    // gösterim ölçeği: özelliksiz halkanın en parlak yeri × 1,25 (parlak noktalar beyaza doyar, halka görünür kalır)
    const amax = 1.25 * bmax, smax = fmax || 1;
    son = { oz, sc, A, B, H: b, F, amax, smax };
    cizLab(); okuma(); cubuklar(); mkSecili(); denetimSifirla(); kureCiz();
  }
  function cizLab() {
    if (!son) return;
    const { oz, A, B, F, amax, smax } = son, G = dizin.geometri, a = dizin.ozellikler[oz].aciklama;
    const ca = goruntuCiz($("#c-a"), A, amax, "isi");
    goruntuCiz($("#c-b"), B, amax, "isi");
    goruntuCiz($("#c-f"), F, smax, "fark");
    // halka konum işaretleri (nokta kipinde)
    const tv = $("#c-a"), [mx, my] = G.halka.merkez_uas;
    if (durum.tur === "nokta") {
      for (const pa of PA_HEPSI) {
        if (!var_mi(son.sc, `nokta_pa${pa}_f30mJy`)) continue;
        const r = halkaYaricap(pa) + 9, [x, y] = tuvalXY(tv, mx + r * Math.sin(rad(pa)), my + r * Math.cos(rad(pa)));
        ca.beginPath(); ca.arc(x, y, pa === durum.nokta.pa && durum.nokta.f === 30 && durum.nokta.w === 12 ? 7 : 4, 0, 7);
        ca.fillStyle = pa === durum.nokta.pa ? "#ffd08a" : "rgba(255,255,255,.45)"; ca.fill();
      }
    }
    olcekCubugu(ca, tv);
    // başlıklar
    if (oz.startsWith("golge") || oz === "guney_asimetri") { $("#a-ad").textContent = t("pA_2017"); $("#a-alt").textContent = t("pA_2017_alt"); }
    else if (oz.startsWith("nokta")) { $("#a-ad").textContent = t("pA_nokta"); $("#a-alt").textContent = t("pA_nokta_alt", { f: say(a.aki_Jy * 1e3, 0), w: say(a.fwhm_uas, 0), pa: say(a.pa_derece, 0) }); }
    else { $("#a-ad").textContent = t("pA_ince"); $("#a-alt").textContent = t("pA_ince_alt", { f: say(a.aki_Jy * 1e3, 0) }); }
    $("#c-a").setAttribute("aria-label", t("etk_a") + ": " + ozAdi(oz));
    $("#c-b").setAttribute("aria-label", t("etk_b"));
    $("#c-f").setAttribute("aria-label", t("etk_f"));
    profil();
  }
  function halkaYaricap(pa) {
    const h = dizin.geometri.halka;
    let j = 0, en = 1e9;
    for (let i = 0; i < h.aci_derece.length; i++) { const d = Math.abs(((h.aci_derece[i] - pa + 540) % 360) - 180); if (d < en) { en = d; j = i; } }
    return h.tepe_uas[j];
  }
  function profil() {
    const { oz, A, B, H } = son, G = dizin.geometri, [mx, my] = G.halka.merkez_uas;
    let th = 270, yon = "yon_ew";
    if (oz === "guney_asimetri") { th = 0; yon = "yon_ns"; }
    else if (oz.startsWith("nokta")) { th = dizin.ozellikler[oz].aciklama.pa_derece; yon = "yon_pa"; }
    const tepe = dizin.ozellikler["golge_r15_a1"].aciklama.sirt_parlaklik;
    const L = 50, adim = 0.5, nok = [];
    for (let s = -L; s <= L + 1e-9; s += adim) {
      const x = mx + s * Math.sin(rad(th)), y = my + s * Math.cos(rad(th));
      nok.push([s, (100 * bilinear(A, x, y)) / tepe, (100 * bilinear(H, x, y)) / tepe, (100 * bilinear(B, x, y)) / tepe]);
    }
    let ymax = 0; for (const p of nok) ymax = Math.max(ymax, p[1], p[2], p[3]);
    const adimlar = [25, 50, 100, 200, 250, 500, 1000];
    let ust = 100; while (ust < ymax * 1.05) ust = ust < 150 ? 150 : ust < 200 ? 200 : ust * 2;
    const tik = adimlar.find((a) => ust / a <= 5) || ust / 4;
    const W = 512, Hh = 512, sl = 50, sg = 14, su = 18, sa = 44, gx = (s) => sl + ((s + L) / (2 * L)) * (W - sl - sg), gy = (v) => su + (1 - v / ust) * (Hh - su - sa);
    let h = "";
    for (let v = 0; v <= ust + 1e-9; v += tik) h += `<line x1="${sl}" x2="${W - sg}" y1="${gy(v)}" y2="${gy(v)}" stroke="rgba(255,255,255,${v === 0 ? 0.25 : 0.07})"/><text x="${sl - 8}" y="${gy(v) + 4}" text-anchor="end">${say(v, 0)}</text>`;
    for (const s of [-40, -20, 0, 20, 40]) h += `<text x="${gx(s)}" y="${Hh - sa + 20}" text-anchor="middle">${say(s, 0)}</text>`;
    h += `<text x="${(sl + W - sg) / 2}" y="${Hh - 6}" text-anchor="middle">μas</text>`;
    const yol = (k) => nok.map((p, i) => (i ? "L" : "M") + gx(p[0]).toFixed(1) + " " + gy(p[k]).toFixed(1)).join("");
    h += `<path d="${yol(2)}" fill="none" stroke="${RENK.gri}" stroke-width="2" stroke-dasharray="5 4"/>`;
    h += `<path d="${yol(1)}" fill="none" stroke="${RENK.altin}" stroke-width="2"/>`;
    h += `<path d="${yol(3)}" fill="none" stroke="${RENK.mavi}" stroke-width="2"/>`;
    const sol = yon === "yon_ew" ? "E" : yon === "yon_ns" ? "S" : "", sag = yon === "yon_ew" ? "W" : yon === "yon_ns" ? "N" : "●";
    h += `<text x="${sl + 6}" y="${su + 14}">${sol}</text><text x="${W - sg - 6}" y="${su + 14}" text-anchor="end">${sag}</text>`;
    const svg = $("#g-profil"); svg.innerHTML = h; svg.setAttribute("aria-label", t("pP"));
    $("#profil-alt").textContent = t("profil_alt", { yon: t(yon) });
  }
  function mJy(x) { return x * 1e3; }
  function aralikYaz(alt, ust) {
    for (let d = 3; d <= 7; d++) { const a = say(mJy(alt), d), u = say(mJy(ust), d); if (a !== u) return [a, u]; }
    return [say(mJy(alt), 7), say(mJy(ust), 7)];
  }
  function okuma() {
    const { oz, sc } = son, mk = dizin.makbuzlar[sc + "|" + oz], ns = dizin.ozellikler[oz].norm_s;
    const oran = mk.ust / ns;
    $("#o-oran").textContent = yuzde(100 * oran, 1);
    $("#o-imlec").style.left = (100 * Math.max(0, Math.min(1, oran))).toFixed(2) + "%";
    $("#o-p1").textContent = t("o_p1", { c: say(mJy(mk.ust), 3), s: say(mJy(ns), 3) });
    const [a, u] = aralikYaz(mk.alt, mk.ust);
    $("#o-p2").textContent = t("o_p2", { alt: a, ust: u });
    $("#o-p3").textContent = t("o_p3");
    const tb = dizin.makbuzlar["taban_2017|" + oz];
    if (sc === "taban_2017" || !tb) $("#o-degisim").textContent = scAdi(sc);
    else { const d = 100 * (mk.ust / tb.ust - 1); $("#o-degisim").textContent = scAdi(sc) + " · " + (Math.abs(d) < 0.005 ? t("degisim_sifir") : t("degisim_art", { d: yuzde(d, 1, true) })); }
  }

  // ------------------------------------------------------------ ölçüm grafikleri
  function cubuklar() {
    const oz = son.oz, tb = dizin.makbuzlar["taban_2017|" + oz];
    $("#cubuk-ad").textContent = t("cubuk_ad", { oz: ozAdi(oz) });
    const kap = $("#cubuklar"); kap.innerHTML = "";
    const deg = SC_SIRA.map((sc) => { const m = dizin.makbuzlar[sc + "|" + oz]; return [sc, m && tb ? 100 * (m.ust / tb.ust - 1) : null]; });
    const enb = Math.max(5, ...deg.filter((d) => d[1] !== null).map((d) => d[1]));
    for (const [sc, v] of deg) {
      const d = document.createElement("div");
      d.className = "st " + (sc.startsWith("snr") ? "turuncu" : "mavi") + (sc === son.sc ? " secili" : "") + (v === null ? " yok" : "");
      const w = v === null ? 0 : Math.max(0, (100 * v) / enb);
      d.innerHTML = `<span>${scAdi(sc)}</span><div class="yol"><i style="width:${w.toFixed(2)}%;${sc.startsWith("snr") ? "background:var(--turuncu)" : ""}"></i></div><b>${v === null ? t("olcmedi_kisa") : yuzde(v, 1, true)}</b>`;
      kap.appendChild(d);
    }
  }
  function artis(oz, sc) { const m = dizin.makbuzlar[sc + "|" + oz], tb = dizin.makbuzlar["taban_2017|" + oz]; return m && tb ? 100 * (m.ust / tb.ust - 1) : null; }
  function cizgiGrafik(svgSec, ipSec, tabloSec, xler, xEtiket, seriler, xAd, etk) {
    const W = 560, H = 330, sl = 54, sg = 112, su = 14, sa = 50, svg = $(svgSec);
    let ymax = 0; for (const s of seriler) for (const v of s.d) if (v !== null) ymax = Math.max(ymax, v);
    const tik = ymax > 60 ? 20 : ymax > 30 ? 10 : 5, ust = Math.ceil((ymax * 1.08) / tik) * tik;
    const gx = (i) => sl + (i / (xler.length - 1)) * (W - sl - sg), gy = (v) => su + (1 - v / ust) * (H - su - sa);
    let h = "";
    for (let v = 0; v <= ust + 1e-9; v += tik) h += `<line x1="${sl}" x2="${W - sg}" y1="${gy(v)}" y2="${gy(v)}" stroke="rgba(255,255,255,${v === 0 ? 0.25 : 0.07})"/><text x="${sl - 8}" y="${gy(v) + 4}" text-anchor="end">${yuzde(v, 0, v > 0)}</text>`;
    xler.forEach((x, i) => { h += `<text x="${gx(i)}" y="${H - sa + 20}" text-anchor="middle">${xEtiket(x)}</text>`; });
    h += `<text x="${(sl + W - sg) / 2}" y="${H - 8}" text-anchor="middle">${xAd}</text>`;
    for (const s of seriler) {
      const nok = s.d.map((v, i) => (v === null ? null : [gx(i), gy(v)])).filter(Boolean);
      h += `<path d="${nok.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join("")}" fill="none" stroke="${s.renk}" stroke-width="2"/>`;
      for (const p of nok) h += `<circle cx="${p[0]}" cy="${p[1]}" r="5" fill="${s.renk}" stroke="#0b0e14" stroke-width="2"/>`;
      const sonp = nok[nok.length - 1];
      h += `<text x="${sonp[0] + 12}" y="${sonp[1] + 4}" style="fill:#c9d2dc">${s.kisa || s.ad}</text>`;
    }
    h += `<line id="${svgSec.slice(1)}-k" x1="0" x2="0" y1="${su}" y2="${H - sa}" stroke="rgba(255,255,255,.25)" visibility="hidden"/>`;
    h += `<rect x="${sl - 20}" y="${su}" width="${W - sl - sg + 40}" height="${H - su - sa}" fill="transparent" class="isabet"/>`;
    svg.innerHTML = h; svg.setAttribute("aria-label", etk);
    const ip = $(ipSec), kilavuz = svg.querySelector("#" + svgSec.slice(1) + "-k"), kutu = svg.querySelector(".isabet");
    const goster = (ev) => {
      const r = svg.getBoundingClientRect(), x = ((ev.clientX - r.left) / r.width) * W;
      const i = Math.max(0, Math.min(xler.length - 1, Math.round(((x - sl) / (W - sl - sg)) * (xler.length - 1))));
      kilavuz.setAttribute("x1", gx(i)); kilavuz.setAttribute("x2", gx(i)); kilavuz.setAttribute("visibility", "visible");
      ip.innerHTML = `<b>${xEtiket(xler[i])}</b>` + seriler.map((s) => `<br><span style="color:${s.renk}">●</span> ${s.ad}: <b>${s.d[i] === null ? "—" : yuzde(s.d[i], 1, true)}</b>`).join("");
      ip.style.display = "block";
      const fr = svg.parentElement.getBoundingClientRect(), px = r.left - fr.left + (gx(i) / W) * r.width;
      ip.style.left = Math.min(fr.width - ip.offsetWidth, Math.max(0, px + 12)) + "px"; ip.style.top = r.top - fr.top + 30 + "px";
    };
    kutu.addEventListener("pointermove", goster); kutu.addEventListener("pointerdown", goster);
    kutu.addEventListener("pointerleave", () => { ip.style.display = "none"; kilavuz.setAttribute("visibility", "hidden"); });
    $(tabloSec).innerHTML = `<tr><th>${xAd}</th>${seriler.map((s) => `<th>${s.ad}</th>`).join("")}</tr>` +
      xler.map((x, i) => `<tr><td>${xEtiket(x)}</td>${seriler.map((s) => `<td>${s.d[i] === null ? "—" : yuzde(s.d[i], 1, true)}</td>`).join("")}</tr>`).join("");
  }
  function grafikler() {
    const boy = [12, 8, 6, 4], okz = (w) => "nokta_pa0_f30mJy" + (w !== 12 ? "_w" + w : "");
    const x24 = boy.map((w) => artis(okz(w), "snr_x24")), uz = boy.map((w) => artis(okz(w), "uzay"));
    cizgiGrafik("#g-boyut", "#ip-boyut", "#t-boyut", boy, (w) => w + " μas", [{ ad: t("ser_x24"), kisa: t("ser_x24_kisa"), renk: RENK.turuncu, d: x24 }, { ad: t("ser_uzay"), kisa: t("ser_uzay_kisa"), renk: RENK.mavi, d: uz }], t("x_boyut"), t("etk_g1"));
    $("#c1-p").textContent = t("c1_p", { u12: yuzde(uz[0], 1, true), u4: yuzde(uz[3], 1, true) });
    const aki = [15, 30, 45, 60, 90, 120], ihz = (f) => `ince_halka_w4_f${f}mJy`;
    const h24 = aki.map((f) => artis(ihz(f), "snr_x24")), huz = aki.map((f) => artis(ihz(f), "uzay"));
    cizgiGrafik("#g-halka", "#ip-halka", "#t-halka", aki, (f) => f + " mJy", [{ ad: t("ser_x24"), kisa: t("ser_x24_kisa"), renk: RENK.turuncu, d: h24 }, { ad: t("ser_uzay"), kisa: t("ser_uzay_kisa"), renk: RENK.mavi, d: huz }], t("x_aki"), t("etk_g2"));
    let a = null, b = null;
    for (let i = 0; i < aki.length; i++) { if (h24[i] > huz[i]) a = aki[i]; else if (b === null) b = aki[i]; }
    $("#c2-p").textContent = t("c2_p", { a: a ?? "—", b: b ?? "—" });
  }

  // ------------------------------------------------------------ giriş
  async function giris() {
    const ozb = await al(VERI + "ozellik/golge_r15_a1.bin", "bin");
    const n = N * N, s = f64(ozb, 0, n), b = f64(ozb, 1, n), I = new Float64Array(n);
    let mx = 0; for (let i = 0; i < n; i++) { I[i] = b[i] + s[i]; mx = Math.max(mx, I[i]); }
    const tv = $("#c-giris"), c = goruntuCiz(tv, I, mx, "isi"); olcekCubugu(c, tv);
    tv.setAttribute("aria-label", t("giris_etk"));
    const oran = (k) => dizin.makbuzlar["taban_2017|" + k].ust / dizin.ozellikler[k].norm_s;
    $("#k1").textContent = yuzde(100 * oran("golge_r15_a1"), 0);
    $("#k2").textContent = yuzde(100 * oran("guney_asimetri"), 0);
    $("#k3").textContent = yuzde(artis("nokta_pa0_f30mJy_w4", "uzay"), 0, true);
    $("#k3-alt").textContent = t("k3_alt", { x24: yuzde(artis("nokta_pa0_f30mJy_w4", "snr_x24"), 0, true) });
    $("#giris-alt").textContent = t("giris_alt", { cap: say(2 * dizin.geometri.halka.yaricap_uas, 1) });
  }

  // ------------------------------------------------------------ dizi: M87*'tan Dünya ve (u, v)
  const KURE = { tmin: 0.5, tmax: 7.5, t: 7.5, oynuyor: false, gercek: null, sentetik: {}, maske: null };
  function taban(tSaat) {
    const G = dizin.geometri, H = rad(G.gstia0_derece + (G.degpdy * tSaat) / 24 - G.ra_derece), d = rad(G.dec_derece);
    return { eu: [Math.sin(H), Math.cos(H), 0], ev: [-Math.sin(d) * Math.cos(H), Math.sin(d) * Math.sin(H), Math.cos(d)], s: [Math.cos(d) * Math.cos(H), -Math.cos(d) * Math.sin(H), Math.sin(d)] };
  }
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function uyduEcef(tSaat) {
    const G = dizin.geometri, o = G.uydu, a = Math.cbrt((o.mu * o.periyot_s ** 2) / (4 * Math.PI ** 2));
    const M = rad(o.faz0_derece) + (2 * Math.PI * tSaat * 3600) / o.periyot_s, i = rad(o.egim_derece), O = rad(o.raan_derece);
    const xo = a * Math.cos(M), yo = a * Math.sin(M);
    const X = [xo * Math.cos(O) - yo * Math.cos(i) * Math.sin(O), xo * Math.sin(O) + yo * Math.cos(i) * Math.cos(O), yo * Math.sin(i)];
    const g = rad(G.gstia0_derece + (G.degpdy * tSaat) / 24), c = Math.cos(g), s = Math.sin(g);
    return [c * X[0] + s * X[1], -s * X[0] + c * X[1], X[2]];
  }
  async function kureHazirla() {
    const [csvMetin, kr] = await Promise.all([al(VERI + dizin.veri.dosya, "text"), al(VERI + "kara.json", "json")]);
    kara = kr;
    const g = { u: [], v: [], t: [], t1: [], t2: [] };
    for (const sat of csvMetin.split(/\r?\n/)) {
      if (!sat || sat[0] === "#") continue;
      const p = sat.split(","), u = parseFloat(p[3]), v = parseFloat(p[4]);
      if (Math.hypot(u, v) < 1e8) continue;
      g.u.push(u / 1e9); g.v.push(v / 1e9); g.t.push(parseFloat(p[0])); g.t1.push(p[1]); g.t2.push(p[2]);
    }
    KURE.gercek = g;
    KURE.tmin = Math.min(...g.t); KURE.tmax = Math.max(...g.t); KURE.t = KURE.tmax;
    // eşdikdörtgen kara maskesi
    const W = 1024, Hm = 512, k = document.createElement("canvas"); k.width = W; k.height = Hm;
    const c = k.getContext("2d"); c.fillStyle = "#fff";
    for (const h of kara.halkalar) { c.beginPath(); for (let i = 0; i < h.length; i += 2) { const x = ((h[i] + 180) / 360) * W, y = ((90 - h[i + 1]) / 180) * Hm; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.closePath(); c.fill(); }
    const d = c.getImageData(0, 0, W, Hm).data, m = new Uint8Array(W * Hm);
    for (let i = 0; i < W * Hm; i++) m[i] = d[4 * i + 3] > 127 ? 1 : 0;
    KURE.maske = { m, W, H: Hm };
    $("#saat").value = 1000;
  }
  async function sentetikAl(sc) {
    if (KURE.sentetik[sc]) return KURE.sentetik[sc];
    const n = dizin.senaryolar[sc].n;
    const [bin, js] = await Promise.all([al(VERI + "senaryo/" + sc + ".bin", "bin"), al(VERI + "senaryo/" + sc + ".json", "json")]);
    const u = f64(bin, 0, n), v = f64(bin, 1, n);
    return (KURE.sentetik[sc] = { u: Array.from(u, (x) => x / 1e9), v: Array.from(v, (x) => x / 1e9), t: js.zaman, t1: js.t1, t2: js.t2 });
  }
  function ekleSenaryo() { return durum.hassas > 1 ? null : durum.ekle === "yok" ? null : durum.ekle; }
  async function kureCiz() {
    if (!KURE.gercek || !KURE.maske) return;
    const sc = ekleSenaryo(), sen = sc ? await sentetikAl(sc) : null;
    const tS = KURE.t, B = taban(tS), G = dizin.geometri, uzay = sc === "uzay";
    // --- küre
    const tv = $("#c-kure"), c = tv.getContext("2d"), W = tv.width, cx = W / 2, cy = W / 2;
    const gorusKm = uzay ? 26560 * 1.1 : 6371 * 1.12, Rpx = ((W / 2) * 6371) / gorusKm, km = (W / 2) / gorusKm;
    c.clearRect(0, 0, W, W);
    const Rh = Math.max(40, Math.round(Rpx / 2)), oc = document.createElement("canvas"); oc.width = oc.height = 2 * Rh;
    const oy = oc.getContext("2d"), img = oy.createImageData(2 * Rh, 2 * Rh), M = KURE.maske;
    for (let py = 0; py < 2 * Rh; py++) for (let px = 0; px < 2 * Rh; px++) {
      const X = (px + 0.5 - Rh) / Rh, Y = (Rh - py - 0.5) / Rh, q = X * X + Y * Y, o = 4 * (py * 2 * Rh + px);
      if (q > 1) { img.data[o + 3] = 0; continue; }
      const Z = Math.sqrt(1 - q), P0 = X * B.eu[0] + Y * B.ev[0] + Z * B.s[0], P1 = X * B.eu[1] + Y * B.ev[1] + Z * B.s[1], P2 = X * B.eu[2] + Y * B.ev[2] + Z * B.s[2];
      const lon = Math.atan2(P1, P0), lat = Math.asin(Math.max(-1, Math.min(1, P2)));
      const mx = Math.min(M.W - 1, Math.floor(((lon + Math.PI) / (2 * Math.PI)) * M.W)), my = Math.min(M.H - 1, Math.floor(((Math.PI / 2 - lat) / Math.PI) * M.H));
      const kara = M.m[my * M.W + mx], g = 0.5 + 0.5 * Math.sqrt(Z);
      img.data[o] = (kara ? 70 : 16) * g; img.data[o + 1] = (kara ? 78 : 26) * g; img.data[o + 2] = (kara ? 92 : 44) * g; img.data[o + 3] = 255;
    }
    oy.putImageData(img, 0, 0);
    c.imageSmoothingEnabled = true; c.drawImage(oc, cx - Rpx, cy - Rpx, 2 * Rpx, 2 * Rpx);
    c.strokeStyle = "rgba(140,180,230,.35)"; c.lineWidth = 1.5; c.beginPath(); c.arc(cx, cy, Rpx, 0, 7); c.stroke();
    // yörünge
    if (uzay) {
      c.strokeStyle = "rgba(51,140,237,.35)"; c.setLineDash([4, 5]); c.beginPath();
      for (let k = 0; k <= 200; k++) { const P = uyduEcef(tS + (12 * k) / 200), x = cx + (dot(P, B.eu) / 1000) * km, y = cy - (dot(P, B.ev) / 1000) * km; k ? c.lineTo(x, y) : c.moveTo(x, y); }
      c.stroke(); c.setLineDash([]);
    }
    // istasyonlar
    const konum = {};
    const yer = (ad, P) => { konum[ad] = { x: cx + (dot(P, B.eu) / 1000) * km, y: cy - (dot(P, B.ev) / 1000) * km, on: dot(P, B.s) > 0 || Math.hypot(dot(P, B.eu), dot(P, B.ev)) > 6.4e6 }; };
    for (const ad of ["AA", "AP", "AZ", "JC", "LM", "PV", "SM"]) yer(ad, G.istasyon_ecef_m[ad]);
    const yeniAd = sc === "glt" ? "GL" : sc === "amt" ? "AM" : sc === "ayni_konum" ? "AA2" : sc === "uzay" ? "SP_UZAY" : null;
    if (yeniAd) yer(yeniAd, yeniAd === "SP_UZAY" ? uyduEcef(tS) : G.istasyon_ecef_m[yeniAd]);
    // şu an ölçen çiftler
    const pen = 0.035, simdi = new Set(), ciftler = [];
    const ekleCift = (q, i, renk) => { if (Math.abs(q.t[i] - tS) <= pen) { const k = q.t1[i] + "-" + q.t2[i]; if (!simdi.has(k)) { simdi.add(k); ciftler.push([q.t1[i], q.t2[i], renk]); } } };
    for (let i = 0; i < KURE.gercek.t.length; i++) ekleCift(KURE.gercek, i, RENK.altin);
    if (sen) for (let i = 0; i < sen.t.length; i++) ekleCift(sen, i, RENK.mavi);
    const olcen = new Set(); for (const [a, b] of ciftler) { olcen.add(a); olcen.add(b); }
    c.lineWidth = 1.4;
    for (const [a, b, renk] of ciftler) { const p = konum[a], q = konum[b]; if (!p || !q) continue; c.strokeStyle = renk === RENK.mavi ? "rgba(51,140,237,.7)" : "rgba(210,142,5,.65)"; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); c.stroke(); }
    c.font = "300 15px 'Space Grotesk',sans-serif";
    for (const [ad, p] of Object.entries(konum)) {
      if (!p.on) continue;
      const yeni = ad === yeniAd, renk = yeni ? RENK.mavi : RENK.altin, aktif = olcen.has(ad);
      c.beginPath(); c.arc(p.x, p.y, aktif ? 6 : 4, 0, 7);
      if (aktif) { c.fillStyle = renk; c.fill(); } else { c.strokeStyle = renk; c.lineWidth = 1.5; c.stroke(); }
      if (ad !== "AP" && ad !== "AA2" && ad !== "SM") { c.fillStyle = "rgba(230,235,241,.85)"; c.fillText(ad === "SP_UZAY" ? "space" : ad, p.x + 9, p.y - 7); }
    }
    const hh = Math.floor(tS), mm = Math.round((tS - hh) * 60);
    const saatYazi = String(hh).padStart(2, "0") + ":" + String(mm % 60).padStart(2, "0");
    $("#kure-ad").textContent = t("kure_ad", { saat: saatYazi });
    $("#saat-y").textContent = saatYazi + " UT";
    tv.setAttribute("aria-label", t("etk_kure"));
    // --- (u, v)
    const uv = $("#c-uv"), d = uv.getContext("2d"), Wu = uv.width, R = uzay ? 24 : 9.5, sk = Wu / 2 / R, ox = Wu / 2, oy2 = Wu / 2;
    d.clearRect(0, 0, Wu, Wu);
    d.strokeStyle = "rgba(255,255,255,.08)"; d.lineWidth = 1; d.font = "300 14px 'Space Grotesk',sans-serif"; d.fillStyle = "rgba(151,166,182,.9)";
    const tik = uzay ? 5 : 2;
    for (let v = -Math.floor(R / tik) * tik; v <= R; v += tik) {
      d.beginPath(); d.moveTo(ox + v * sk, 0); d.lineTo(ox + v * sk, Wu); d.moveTo(0, oy2 - v * sk); d.lineTo(Wu, oy2 - v * sk); d.stroke();
      if (v !== 0) { d.textAlign = "center"; d.fillText(say(v, 0), ox + v * sk, oy2 + 18); d.textAlign = "right"; d.fillText(say(v, 0), ox - 6, oy2 - v * sk + 5); }
    }
    d.strokeStyle = "rgba(255,255,255,.25)"; d.beginPath(); d.moveTo(ox, 0); d.lineTo(ox, Wu); d.moveTo(0, oy2); d.lineTo(Wu, oy2); d.stroke();
    d.textAlign = "left"; d.fillText("u", Wu - 18, oy2 - 8); d.fillText("v", ox + 8, 18);
    const noktalar = (q, renk, parlak) => {
      for (let i = 0; i < q.t.length; i++) {
        if (q.t[i] > tS + 1e-9) continue;
        const simdiki = Math.abs(q.t[i] - tS) <= pen, r = simdiki ? 2.6 : 1.5;
        d.fillStyle = simdiki ? parlak : renk;
        d.fillRect(ox + q.u[i] * sk - r / 2, oy2 - q.v[i] * sk - r / 2, r, r);
        d.fillRect(ox - q.u[i] * sk - r / 2, oy2 + q.v[i] * sk - r / 2, r, r);
      }
    };
    noktalar(KURE.gercek, "rgba(210,142,5,.55)", "#ffd08a");
    if (sen) noktalar(sen, "rgba(51,140,237,.6)", "#9cc8ff");
    uv.setAttribute("aria-label", t("etk_uv"));
  }
  let anim = null;
  function oynat() {
    if (KURE.oynuyor) { KURE.oynuyor = false; $("#oynat").textContent = t("oynat"); return; }
    KURE.oynuyor = true; $("#oynat").textContent = t("durdur");
    if (KURE.t >= KURE.tmax - 1e-6) KURE.t = KURE.tmin;
    let onceki = performance.now();
    const kare = (simdi) => {
      if (!KURE.oynuyor) return;
      const dt = (simdi - onceki) / 1000; onceki = simdi;
      KURE.t = Math.min(KURE.tmax, KURE.t + dt * ((KURE.tmax - KURE.tmin) / 16));
      $("#saat").value = Math.round((1000 * (KURE.t - KURE.tmin)) / (KURE.tmax - KURE.tmin));
      kureCiz();
      if (KURE.t >= KURE.tmax) { KURE.oynuyor = false; $("#oynat").textContent = t("oynat"); return; }
      anim = requestAnimationFrame(kare);
    };
    anim = requestAnimationFrame(kare);
  }

  // ------------------------------------------------------------ makbuz denetimi
  let isci = null, kimlik = 0, bozmaSira = 0;
  const IK = (ok) => ok ? '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 11l4 4 8-10" fill="none" stroke="#0aac23" stroke-width="2.4"/></svg>' : '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" fill="none" stroke="#dc3c3d" stroke-width="2.4"/></svg>';
  const BEK = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="3" fill="#6f7f90"/></svg>';
  function mkSecili() {
    if (!son) return;
    const mk = dizin.makbuzlar[son.sc + "|" + son.oz];
    $("#mk-secili").innerHTML = t("mk_secili", { oz: ozAdi(son.oz), sc: scAdi(son.sc), sha: mk.sha256 });
  }
  function denetimSifirla() {
    $("#mk-sonuc").textContent = ""; $("#mk-sonuc-alt").textContent = "";
    $("#mk-liste").innerHTML = "";
  }
  function degerYazi(id, d) {
    const k = (x) => x.toPrecision(7);
    if (id === "D1") return d.slice(0, 24) + "…";
    if (id === "D2") return d.md5;
    if (id === "D3") return "min " + d.toExponential(2) + " Jy";
    if (id === "D4") return k(d) + " Jy";
    if (id === "D5") return (d.mesafe / d.rho).toFixed(7) + " ≤ 1";
    if (id === "D6") return k(d.hesap * 1e3) + " mJy";
    if (id === "D7") return "ν ≥ " + d.nu_min.toExponential(1) + ", κ = " + d.kappa_alt.toExponential(1) + ", " + d.kappa_ust.toExponential(1);
    if (id === "D8") return k(d.hesap * 1e3) + " mJy";
    if (id === "D9") return k(d.alt * 1e3) + " ≤ " + k(d.ust * 1e3) + " mJy";
    return "";
  }
  function denetle(bozma) {
    if (!son) return;
    if (!isci) {
      isci = new Worker("denetci_m87_v1.js");
      isci.onmessage = (o) => {
        const v = o.data; if (v.kimlik !== kimlik) return;
        if (v.adim) {
          const li = $("#mk-liste").querySelector(`[data-id="${v.adim.id}"]`);
          if (li) { li.className = ""; li.querySelector(".ik").innerHTML = IK(v.adim.ok); li.querySelector("small").textContent = degerYazi(v.adim.id, v.adim.deger); }
        } else if (v.bitti) {
          const r = v.bitti, dugme = [$("#mk-dugme"), $("#mk-boz")]; dugme.forEach((b) => (b.disabled = false));
          $("#mk-sonuc").className = "mk-baslik " + (r.gecti ? "iyi" : "kotu");
          if (r.gecti) {
            $("#mk-sonuc").textContent = t("gecti", { n: r.sonuc.length });
            $("#mk-sonuc-alt").textContent = t("gecti_alt", { ms: say(r.sure_ms, 0), satir: say(r.ozet.satir, 0), ust: say(r.ozet.ust * 1e3, 6), alt: say(r.ozet.alt * 1e3, 6) });
          } else {
            const mat = r.sonuc.filter((x) => !x.ok && x.id !== "D1").map((x) => x.id);
            $("#mk-sonuc").textContent = t("dustu");
            const b = r.bozulan ? t(r.bozulan.tur) : "—";
            $("#mk-sonuc-alt").textContent = r.bozulan && mat.length ? t("dustu_alt", { b, k: mat.join(", ") }) : t("dustu_yalniz", { b, k: r.sonuc.filter((x) => !x.ok).map((x) => x.id).join(", ") });
          }
        } else if (v.hata) {
          $("#mk-sonuc").textContent = t("mk_hata", { h: v.hata }); [$("#mk-dugme"), $("#mk-boz")].forEach((b) => (b.disabled = false));
        }
      };
    }
    kimlik++;
    $("#mk-liste").innerHTML = ["D1", "D2", "D3", "D4", "D5", "D6", "D7", "D8", "D9"].map((id) =>
      `<li class="bekle" data-id="${id}"><span class="ik">${BEK}</span><span>${t(id, { n: say(dizin.veri.satir, 0) })}<small></small></span></li>`).join("");
    $("#mk-sonuc").textContent = t("calisiyor"); $("#mk-sonuc").className = "mk-baslik"; $("#mk-sonuc-alt").textContent = "";
    [$("#mk-dugme"), $("#mk-boz")].forEach((b) => (b.disabled = true));
    isci.postMessage({ kimlik, kok: new URL(VERI, location.href).href, sc: son.sc, oz: son.oz, bozma, b64: B64 });
  }

  // ------------------------------------------------------------ dil
  function setLang(y) {
    dil = y === "tr" ? "tr" : "en";
    document.documentElement.lang = dil;
    $$("[data-i18n]").forEach((e) => { const m = METIN[dil][e.getAttribute("data-i18n")]; if (m !== undefined) e.innerHTML = m; });
    $("#langBtn").innerHTML = "&#127760; " + (dil === "en" ? "TR" : "EN");
    $("#langBtn").setAttribute("aria-label", t("dil_dugme"));
    $("#saat").setAttribute("aria-label", t("saat_etk"));
    $("#oynat").textContent = t(KURE.oynuyor ? "durdur" : "oynat");
    const adres = ["Akifoltu", String.fromCharCode(64), "gmail", ".", "com"].join("");
    $("#eposta").textContent = adres; $("#eposta").href = "mail" + "to:" + adres;
    $("#destek-eposta").href = "mail" + "to:" + adres + "?subject=" + encodeURIComponent(t("destek_konu"));
    if (dizin) {
      const kp = { satir: say(dizin.veri.satir, 0) };
      $$("[data-i18n='kapsam']").forEach((e) => (e.innerHTML = t("kapsam", kp)));
      giris(); kontroller(); if (son) { cizLab(); okuma(); cubuklar(); mkSecili(); } grafikler(); kureCiz();
    }
    try { localStorage.setItem("mao-lang", dil); } catch (e) {}
  }

  // ------------------------------------------------------------ başlangıç
  async function basla() {
    let b0 = "en";
    try { const q = localStorage.getItem("mao-lang"); if (q === "tr" || q === "en") b0 = q; else if ((navigator.language || "").toLowerCase().startsWith("tr")) b0 = "tr"; } catch (e) {}
    $("#langBtn").addEventListener("click", () => setLang(dil === "en" ? "tr" : "en"));
    setLang(b0);
    try { dizin = await al(VERI + "dizin.json", "json"); }
    catch (e) { $("#o-p1").textContent = t("hata"); return; }
    setLang(dil);
    await yenile();
    // halkaya dokun → nokta
    $("#c-a").addEventListener("click", (ev) => {
      const tv = $("#c-a"), r = tv.getBoundingClientRect(), s = N / r.width;
      const col = (ev.clientX - r.left) * s - 0.5, row = (ev.clientY - r.top) * s - 0.5;
      const x = ((N / 2 - 0.5) - col) * UAS, y = ((N / 2 - 0.5) - row) * UAS, [mx, my] = dizin.geometri.halka.merkez_uas;
      if (Math.hypot(x - mx, y - my) < 8) return;
      let pa = (Math.atan2(x - mx, y - my) * 180) / Math.PI; if (pa < 0) pa += 360;
      const sc = scAnahtar(), uygun = PA_HEPSI.filter((p) => var_mi(sc, `nokta_pa${p}_f30mJy`));
      if (!uygun.length) return;
      let en = uygun[0]; for (const p of uygun) if (Math.abs(((p - pa + 540) % 360) - 180) < Math.abs(((en - pa + 540) % 360) - 180)) en = p;
      durum.tur = "nokta"; durum.nokta = { pa: en, f: 30, w: 12 }; uygunlastir(); yenile();
    });
    $("#mk-dugme").addEventListener("click", () => denetle(null));
    $("#mk-boz").addEventListener("click", () => { const tur = ["B1", "B2", "B3", "B4", "B5"][bozmaSira++ % 5]; denetle(tur); });
    $("#oynat").addEventListener("click", oynat);
    $("#saat").addEventListener("input", (ev) => { KURE.oynuyor = false; $("#oynat").textContent = t("oynat"); KURE.t = KURE.tmin + (ev.target.value / 1000) * (KURE.tmax - KURE.tmin); kureCiz(); });
    grafikler();
    try { await kureHazirla(); kureCiz(); } catch (e) { /* dizi bölümü veri gelmezse boş kalır */ }
  }
  basla();
})();
