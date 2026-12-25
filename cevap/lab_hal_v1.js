/* lab_hal_v1.js — Cevap Denetçisi sayfası. Hesap arka plan işçisinde (motor + ayrı denetçi) yapılır; açılamazsa aynı kod sayfada çalışır. Bu dosya yalnız çizer.
 * Mehmet Akif Oltulu, 2026. Tüm hakları saklıdır. */
"use strict";
(function () {
  const $ = (s) => document.querySelector(s), $$ = (s) => Array.from(document.querySelectorAll(s));
  let dil = "en";
  const t = (k, o) => { let s = (METIN[dil] && METIN[dil][k]) ?? METIN.en[k] ?? k; for (const a in o || {}) s = s.split("{" + a + "}").join(o[a]); return s; };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const kp = (s) => Array.from(s);
  const bugun = () => { const d = new Date(), p = (x) => String(x).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); };

  // ------------------------------------------------------------ hesap katmanı
  let sayac = 0, isci = null; const bekleyen = new Map();
  const betikYukle = (ad) => new Promise((coz, red) => { const b = document.createElement("script"); b.src = ad; b.onload = coz; b.onerror = () => red(new Error(ad)); document.head.appendChild(b); });
  let yerelSoz = null;
  const sayfaIci = () => (yerelSoz = yerelSoz || (window.HAL && window.HAL_DENETCI ? Promise.resolve() : (window.HAL_HEDEF ? Promise.resolve() : betikYukle("veri_hal_v1.js")).then(() => betikYukle("denetci_hal_v1_2.js")).then(() => { window.HAL_DENETCI_1_2 = window.HAL_DENETCI; }).then(() => betikYukle("motor_hal_v1_7.js")).then(() => betikYukle("denetci_hal_v1_3.js"))));
  const isciHazir = new Promise((coz) => {
    if (window.HAL_TEK_DOSYA) { coz(false); return; }
    try {
      isci = new Worker("isci_hal_v1.js");
      const zaman = setTimeout(() => coz(false), 4000);
      isci.onmessage = (ev) => { const g = ev.data; if (g.is === "ping") { clearTimeout(zaman); coz(true); return; } const f = bekleyen.get(g.kimlik); if (f) { bekleyen.delete(g.kimlik); f(g); } };
      isci.onerror = () => { clearTimeout(zaman); coz(false); };
      isci.postMessage({ is: "ping", kimlik: 0 });
    } catch (e) { coz(false); }
  });
  const DESTEK = (() => { // motorun dayandığı özellikler: geriye bakan düzenli ifade, Unicode sınıfı, BigInt, güvenli sayfada SHA-256
    try { new RegExp("(?<![0-9])\\p{L}", "u"); return typeof BigInt === "function" && typeof TextEncoder === "function" && typeof crypto !== "undefined" && !!crypto.subtle; } catch (e) { return false; }
  })();
  async function sor(is, veri) {
    if (!DESTEK) return { hata: t("e_tarayici") };
    const kimlik = ++sayac;
    if (await isciHazir) return new Promise((coz) => { bekleyen.set(kimlik, coz); isci.postMessage(Object.assign({ is, kimlik }, veri)); });
    try {
      await sayfaIci();
      if (is === "denetle") return { sonuc: await window.HAL.denetle(veri.cevap, veri.kaynak, veri.ayar) };
      if (is === "sina") { const m = veri.makbuz, D = m && m.govde && m.govde.arac === "motor_hal_v1.6.1" && window.HAL_DENETCI_1_2 ? window.HAL_DENETCI_1_2 : window.HAL_DENETCI; return { sonuc: await D.denetle(m, window.HAL_HEDEF) }; }
      return { hata: "is" };
    } catch (e) { return { hata: String((e && e.message) || e) }; }
  }

  // ------------------------------------------------------------ sayı gösterimi (yalnız görünüm)
  function kesirYaz(s) { // "p/q" → sonlu ondalıksa ondalık, değilse p/q; dile göre ayırıcı
    const m = String(s).match(/^(-?)([0-9]+)(?:\/([0-9]+))?$/); if (!m) return String(s);
    let p = BigInt(m[2]), q = m[3] ? BigInt(m[3]) : 1n, q2 = q, k2 = 0, k5 = 0;
    while (q2 % 2n === 0n) { q2 /= 2n; k2++; } while (q2 % 5n === 0n) { q2 /= 5n; k5++; }
    if (q2 !== 1n) return m[1] + p + "/" + q;
    const d = Math.max(k2, k5), olcek = 10n ** BigInt(d), v = (p * olcek) / q;
    let r = (v / olcek).toString(); if (d) r += (dil === "tr" ? "," : ".") + (v % olcek).toString().padStart(d, "0");
    return m[1] + r;
  }
  function olasilik(p) { // "0.0001111111" (10 ondalık, yarıda-çifte) → kesin üst sınır: (basılan + 10⁻¹⁰), iki anlamlı haneye yukarı
    if (!/^[01]\.[0-9]{10}$/.test(p)) return p;
    const U = BigInt(p.replace(".", "")) + 1n; if (U >= 10n ** 10n) return "1";
    let s = U.toString(), L = s.length, ust = L > 2 ? BigInt(s.slice(0, 2)) + (/[1-9]/.test(s.slice(2)) ? 1n : 0n) : U;
    if (L > 2 && ust === 100n) { ust = 10n; L += 1; }
    const us = (L > 2 ? L - 2 : 0) - 10, ayr = dil === "tr" ? "," : ".";
    if (us <= -11 + 6) { // < 10⁻⁴ ise bilimsel gösterim
      const ss = ust.toString(), ust10 = us + ss.length - 1, sup = (n) => String(n).replace(/[-0-9]/g, (c) => "⁻⁰¹²³⁴⁵⁶⁷⁸⁹"["-0123456789".indexOf(c)]);
      return (ss.length > 1 && ss[1] !== "0" ? ss[0] + ayr + ss[1] : ss[0]) + "·10" + sup(ust10);
    }
    const olcek = 10n ** BigInt(-us), tam = ust / olcek, kes = (ust % olcek).toString().padStart(-us, "0").replace(/0+$/, "");
    return tam.toString() + (kes ? ayr + kes : "");
  }
  const BOS = /[\t\n\v\f\r \u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]+/gu;
  const normal = (s) => s.normalize("NFC").replace(/[\u201C\u201D\u201E\u201F\u00AB\u00BB\u2033]/gu, '"').replace(/[\u2018\u2019\u201A\u201B\u2032]/gu, "'").replace(/[\u2013\u2014\u2212]/gu, "-").replace(BOS, " ").trim();
  function baglam(cp, b, e) { // ±50 kod noktası, işaretli
    const a = Math.max(0, b - 50), z = Math.min(cp.length, e + 50);
    return (a > 0 ? "…" : "") + esc(cp.slice(a, b).join("")) + "<mark>" + esc(cp.slice(b, e).join("")) + "</mark>" + esc(cp.slice(e, z).join("")) + (z < cp.length ? "…" : "");
  }
  function sayiSonu(cp, b) { // görünüm için: kaynaktaki sayı belirtecinin sonu
    let e = b; const bas = cp.slice(b, b + 8).join("").match(/^(?:yüzde|Yüzde|YÜZDE)[ \t]+/u); if (bas) e += kp(bas[0]).length;
    while (e < cp.length && /[0-9.,%+\-\u2212]/u.test(cp[e])) e++;
    while (e > b && /[.,]/u.test(cp[e - 1])) e--;
    return e;
  }

  // ------------------------------------------------------------ renk ve gerekçe
  const RENK = { ALINTI_VAR: "y", SAYI_KAYNAKTA: "y", SAYI_YUVARLANMIS: "s", SAYI_TURETILEBILIR: "s", SAYI_DEGER_VAR: "s", SAYI_BICIM_FARKI: "s", ALINTI_BICIM_FARKI: "s", SAYI_META: "g", SAYI_ZAYIF: "g", KIMLIK_BICIM_GECERLI: "m", ALINTI_YOK: "k", SAYI_DAYANAKSIZ: "k", KIMLIK_BICIM_GECERSIZ: "k", KISA_TIRNAK: "g", YER_TUTUCU_SIRALI: "t", YER_TUTUCU_DAGINIK: "s", YER_TUTUCU_YOK: "g" };
  const ONCE = { k: 5, t: 4, s: 3, m: 2, y: 1, g: 0 };
  const NEDEN = { "ISBN-10 denetim hanesi tutuyor": "n_isbn10_ok", "ISBN-10 denetim hanesi tutmuyor": "n_isbn10_no", "ISBN-13 denetim hanesi tutuyor": "n_isbn13_ok", "ISBN-13 denetim hanesi tutmuyor": "n_isbn13_no",
    "ISBN uzunlugu ya da on eki gecersiz": "n_isbn_boy", "ay 01-12 disinda": "n_ay", "yeni bicim 0704 oncesinde yok": "n_0704", "makbuz tarihinden sonraki ay": "n_ileri",
    "sira numarasi hane sayisi donemle uyusmuyor": "n_hane", "sira numarasi sifir": "n_sifir", "eski bicim yalniz 9108-0703": "n_eski", "bicim taninmadi": "n_tanimsiz",
    "bicim gecerli": "n_gecerli", "bicim gecerli; varlik sorgusu gerekir": "n_varlik" };
  const ISLEM = { "+": "islem_ust", "-": "islem_eksi", "*": "islem_carpi", "/": "islem_bolu", yd: "islem_yd", oran: "islem_oran", pf: "islem_pf" };
  const sorgular = new Map(); // "tur:kimlik" → sonuç
  const sorguAnahtar = (x) => x.tur + ":" + x.kimlik;
  function kimlikRenk(x) { const s = sorgular.get(sorguAnahtar(x)); if (s && s.durum === "var") return "y"; if (s && s.durum === "yok") return "k"; if (s && s.durum === "bulunamadi") return "s"; return RENK[x.hukum]; }
  function ogeListesi(g) {
    const o = [];
    g.alinti.forEach((x) => o.push({ tur: "alinti", x, konum: x.konum, renk: RENK[x.hukum] }));
    g.sayi.forEach((x) => o.push({ tur: "sayi", x, konum: x.konum, renk: RENK[x.hukum] }));
    g.kimlik.forEach((x) => o.push({ tur: "kimlik", x, konum: x.konum, renk: kimlikRenk(x) }));
    g.denetlenmeyen.forEach((x) => o.push({ tur: "den", x, konum: x.konum, renk: "g" }));
    (g.denetlenmeyen_oge || []).forEach((x) => o.push({ tur: "doge", x, konum: x.konum, renk: "g" }));
    return o;
  }
  function isaretle(cevap, liste, onek) {
    const c = kp(cevap), renk = new Array(c.length).fill(null), sahip = new Array(c.length).fill(-1);
    liste.forEach((o, j) => { for (let k = o.konum[0]; k < o.konum[1]; k++) if (renk[k] === null || ONCE[o.renk] > ONCE[renk[k]]) { renk[k] = o.renk; sahip[k] = j; } });
    let html = "", k = 0;
    while (k < c.length) {
      let e = k + 1; while (e < c.length && renk[e] === renk[k] && sahip[e] === sahip[k]) e++;
      const parca = esc(c.slice(k, e).join(""));
      html += renk[k] ? `<span class="r-${renk[k]}"${onek ? ` data-oge="${onek}${sahip[k]}"` : ""}>${parca}</span>` : parca;
      k = e;
    }
    return html || "&nbsp;";
  }
  function lejant(liste, kutu) {
    const var_ = new Set(liste.map((o) => o.renk));
    kutu.innerHTML = ["y", "s", "t", "k", "m", "g"].filter((r) => var_.has(r)).map((r) => `<span><i class="r-${r}"></i>${esc(t("l_" + r))}</span>`).join("");
  }

  // ------------------------------------------------------------ dene
  const dn = { ornek: 0, bicim: "en", makbuz: null, cevap: "", kaynak: "" };
  function ornekMetni(o) {
    if (!o.uretec) return o.cevap;
    const dizi = (window.HAL_HEDEF && window.HAL_HEDEF[o.uretec]) || [];
    const sec = dizi.slice(0, 8).map((v) => (o.bicim === "tr" ? v.replace(".", ",") : v));
    return o.cevap.replace("{liste}", sec.join(o.bicim === "tr" ? "; " : ", "));
  }
  function ornekDugmeleri() {
    const kutu = $("#dn-ornekler"); kutu.innerHTML = "";
    t("ornekler").forEach((o, i) => { const b = document.createElement("button"); b.type = "button"; b.textContent = o.ad; b.setAttribute("aria-pressed", String(i === dn.ornek)); b.addEventListener("click", () => ornekYukle(i)); kutu.appendChild(b); });
    $$("#dn-bicim button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.b === dn.bicim)));
    const dk = $("#dk-ornekler"); dk.innerHTML = "";
    t("dk_ornekler").forEach((o, i) => { const b = document.createElement("button"); b.type = "button"; b.textContent = o.ad; b.setAttribute("aria-pressed", String(i === dkd.ornek)); b.addEventListener("click", () => { dkd.ornek = i; $("#dk-girdi").value = o.metin; ornekDugmeleri(); dkHesap(); }); dk.appendChild(b); });
  }
  function ornekYukle(i) {
    const o = t("ornekler")[i]; dn.ornek = i; dn.bicim = o.bicim;
    $("#dn-cevap").value = ornekMetni(o); $("#dn-kaynak").value = o.kaynak; ornekDugmeleri(); dnHesap();
  }
  async function dnHesap() {
    const cevap = $("#dn-cevap").value, kaynak = $("#dn-kaynak").value;
    $("#dn-hata").hidden = true;
    if (!cevap.trim()) { $("#dn-hukum").className = "hukum"; $("#dn-hukum b").textContent = t("dn_bos"); return; }
    $("#dn-hukum b").textContent = t("dn_calisiyor");
    const r = await sor("denetle", { cevap, kaynak, ayar: { bicim: dn.bicim, tarih: bugun() } });
    if (r.hata) { $("#dn-hata").hidden = false; $("#dn-hata").textContent = t("hata", { m: r.hata }); return; }
    dn.makbuz = r.sonuc; dn.cevap = cevap; dn.kaynak = kaynak; sorgular.clear();
    dnCiz(); mkSec({ makbuz: dn.makbuz, metin: { cevap, kaynak, denklem: "" } });
  }
  function dnCiz() {
    if (!dn.makbuz) return;
    const g = dn.makbuz.govde, liste = ogeListesi(g);
    const say = { y: 0, s: 0, k: 0, t: 0, m: 0, g: 0 }; liste.filter((o) => o.tur !== "den" && o.tur !== "doge").forEach((o) => say[o.renk]++);
    const yt = g.yer_tutucu, ytRenk = RENK[yt.hukum];
    const n = liste.filter((o) => o.tur !== "den" && o.tur !== "doge").length, kotu = say.k, gri = g.denetlenmeyen.length, goge = (g.denetlenmeyen_oge || []).length;
    const h = $("#dn-hukum");
    h.className = "hukum " + (kotu || yt.hukum === "YER_TUTUCU_SIRALI" ? "kotu" : say.s || say.m || say.g || gri || goge ? "uyari" : "iyi");
    $("#dn-hukum b").textContent = n ? t("ozet", { n, y: say.y, s: say.s, k: say.k }) : t("ozet_hic", { g: gri });
    $("#dn-hukum small").textContent = (n ? (gri ? t("ozet_den", { g: gri }) : t("ozet_den0")) : "") + (goge ? (n ? " " : "") + t("ozet_oge", { o: goge }) : "");
    $("#dn-yongalar").innerHTML = ["y", "s", "k", "m", "g"].map((r) => `<span class="${say[r] ? "" : "sifirsay"}"><i class="r-${r}"></i><b>${say[r]}</b>${esc(t("l_" + r))}</span>`).join("") +
      (yt.hukum !== "YER_TUTUCU_YOK" ? `<span><i class="r-${ytRenk}"></i>${esc(t("g_yt"))}: <b>${esc(t("h_" + yt.hukum))}</b></span>` : "");
    $("#dn-isaret").innerHTML = isaretle(dn.cevap, liste, "dn-");
    lejant(liste, $("#dn-lejant"));
    $("#dn-liste").innerHTML = kartlar(g, liste);
    $$("#dn-isaret span[data-oge]").forEach((s) => s.addEventListener("click", () => { const k = document.getElementById("oge-" + s.dataset.oge.slice(3)); if (k) { k.scrollIntoView({ behavior: "smooth", block: "center" }); k.classList.add("vurgu"); setTimeout(() => k.classList.remove("vurgu"), 1600); } }));
    $$("#dn-liste button[data-sorgu]").forEach((b) => b.addEventListener("click", () => kayitSor(+b.dataset.sorgu)));
  }
  function kartlar(g, liste) {
    const S = kp(dn.kaynak), NS = kp(normal(dn.kaynak)), gruplar = { alinti: [], sayi: [], kimlik: [], den: [], doge: [] };
    liste.forEach((o, j) => gruplar[o.tur].push([o, j]));
    const kart = (o, j, ust, govde) => `<div class="oge r-${o.renk}" id="oge-${j}"><div class="ust"><b>${ust}</b><em>${esc(o.tur === "den" ? t("h_DEN") : o.tur === "doge" ? t("h_DOGE") : t("h_" + o.x.hukum))}</em></div>${govde}</div>`;
    let html = "";
    if (gruplar.alinti.length) {
      html += `<div class="grup-baslik">${esc(t("g_alinti"))}</div>`;
      for (const [o, j] of gruplar.alinti) {
        const x = o.x; let gv = "";
        if (x.hukum === "ALINTI_VAR") gv = `<p>${esc(t("a_ALINTI_VAR"))}</p><div class="baglam">${esc(t("kaynakta"))} ${baglam(NS, x.kaynak_konum, x.kaynak_konum + kp(x.metin).length)}</div>`;
        else if (x.hukum === "ALINTI_YOK") gv = x.en_yakin ? `<p>${esc(t("a_ALINTI_YOK", { d: x.en_yakin.uzaklik }))}</p><div class="baglam">${esc(x.en_yakin.metin)}</div>` : `<p>${esc(t("a_ALINTI_YOK0"))}</p>`;
        else if (x.hukum === "ALINTI_BICIM_FARKI") gv = `<p>${esc(t("a_ALINTI_BICIM_FARKI"))}</p>`;
        else gv = `<p>${esc(t("a_KISA_TIRNAK"))}</p>`;
        html += kart(o, j, "“" + esc(x.metin) + "”", gv);
      }
    }
    if (gruplar.sayi.length) {
      html += `<div class="grup-baslik">${esc(t("g_sayi"))}</div>`;
      for (const [o, j] of gruplar.sayi) {
        const x = o.x; let gv = "";
        const kaynakMetin = (p) => S.slice(p, sayiSonu(S, p)).join("");
        const bg = x.dayanak && x.dayanak.baglam;
        if (x.hukum === "SAYI_KAYNAKTA") { const p = x.dayanak.kaynak[0]; gv = `<p>${esc(t("a_SAYI_KAYNAKTA", { w: bg.sozcuk, k: bg.kok, p: bg.pencere || 60 }))}</p><div class="baglam">${esc(t("kaynakta"))} ${baglam(S, p, sayiSonu(S, p))}</div>`; }
        else if (x.hukum === "SAYI_DEGER_VAR") { const p = x.dayanak.kaynak[0]; gv = `<p>${esc(bg ? t(bg.pencere === 30 ? "a_SAYI_DEGER_VAR30" : "a_SAYI_DEGER_VAR", { w: bg.sozcuk, k: bg.kok }) : t("a_SAYI_DEGER_VAR0"))}</p><div class="baglam">${esc(t("kaynakta"))} ${baglam(S, p, sayiSonu(S, p))}</div>`; }
        else if (x.hukum === "SAYI_BICIM_FARKI") { const d = x.dayanak, p = d.kaynak[0], son = d.alt === "yazi_sayi" ? p + kp(d.sozcuk).length : d.alt === "saat" ? p + (S.slice(p, p + 8).join("").match(/^[0-9]{1,2}:[0-9]{1,2}/u) || [""])[0].length : sayiSonu(S, p); gv = `<p>${esc(t("a_BF_" + d.alt, { w: d.sozcuk || "", s: d.saat }))}</p><div class="baglam">${esc(t("kaynakta"))} ${baglam(S, p, son)}</div>`; }
        else if (x.hukum === "SAYI_META") gv = `<p>${esc(t(x.dayanak.alt === "olcek" ? "a_META_olcek" : "a_META_sozcuk"))}</p>`;
        else if (x.hukum === "SAYI_ZAYIF") gv = `<p>${esc(t("a_SAYI_ZAYIF", { p: olasilik(x.p) }))}</p>`;
        else if (x.hukum === "SAYI_YUVARLANMIS") { const p = x.dayanak.kaynak[0]; gv = `<p>${esc(t("a_SAYI_YUVARLANMIS", { h: x.hane, p: olasilik(x.p) }))}</p><div class="baglam">${esc(t("kaynakta"))} ${baglam(S, p, sayiSonu(S, p))}</div>`; }
        else if (x.hukum === "SAYI_TURETILEBILIR") { const [pa, pb] = x.dayanak.kaynak; gv = `<p>${esc(t("a_SAYI_TURETILEBILIR", { islem: t(ISLEM[x.dayanak.islem], { a: kaynakMetin(pa), b: kaynakMetin(pb) }), p: olasilik(x.p) }))}</p>`; }
        else gv = `<p>${esc(t("a_SAYI_DAYANAKSIZ"))}</p>`;
        html += kart(o, j, esc(x.metin), gv);
      }
    }
    if (gruplar.kimlik.length) {
      html += `<div class="grup-baslik">${esc(t("g_kimlik"))}</div>`;
      for (const [o, j] of gruplar.kimlik) {
        const x = o.x, neden = t(NEDEN[x.neden] || "n_tanimsiz");
        let gv = `<p>${esc(t(x.hukum === "KIMLIK_BICIM_GECERLI" ? "a_KIMLIK_BICIM_GECERLI" : "a_KIMLIK_BICIM_GECERSIZ", { neden }))}</p>`;
        const adres = acikAdres(x);
        if (x.hukum === "KIMLIK_BICIM_GECERLI" && x.tur !== "url") {
          const s = sorgular.get(sorguAnahtar(x));
          gv += `<div class="sorgu"><button type="button" data-sorgu="${j}">${esc(t("s_dugme"))}</button>${adres ? `<a href="${esc(adres)}" rel="noopener" target="_blank">${esc(t("s_ac"))}</a>` : ""}<span id="sorgu-${j}">${s ? sorguYazi(s) : ""}</span></div>`;
        } else if (x.tur === "url" && x.hukum === "KIMLIK_BICIM_GECERLI") gv += `<div class="sorgu"><a href="${esc(x.metin)}" rel="noopener nofollow" target="_blank">${esc(t("s_ac"))}</a></div>`;
        html += kart(o, j, esc(x.metin), gv);
      }
    }
    // üreteç izi
    const yt = dn.makbuz.govde.yer_tutucu;
    html += `<div class="grup-baslik">${esc(t("g_yt"))}</div>`;
    if (!yt.sayi_adedi) html += `<div class="oge r-g"><p>${esc(t("a_YT_HIC"))}</p></div>`;
    else if (!yt.bulgular.length) html += `<div class="oge r-g"><p>${esc(t("a_YT_YOK", { n: yt.sayi_adedi }))}</p></div>`;
    else for (const b of yt.bulgular) {
      const renk = b.zincir >= 3 ? "t" : "s";
      html += `<div class="oge r-${renk}"><div class="ust"><b>${esc(b.hedef)}</b><em>${esc(t(b.zincir >= 3 ? "h_YER_TUTUCU_SIRALI" : "h_YER_TUTUCU_DAGINIK"))}</em></div><p>${esc(t("a_YT", { o: b.ortak.length, hedef: b.hedef, z: b.zincir, p: olasilik(b.p) }))}</p><div class="baglam">${esc(b.ortak.join(" · "))}</div></div>`;
    }
    if (gruplar.den.length) {
      html += `<div class="grup-baslik">${esc(t("g_den"))}</div>`;
      for (const [o, j] of gruplar.den) html += kart(o, j, esc(o.x.metin), `<p>${esc(t("a_DEN"))}</p>`);
    }
    if (gruplar.doge.length) {
      html += `<div class="grup-baslik">${esc(t("g_doge"))}</div>`;
      for (const [o, j] of gruplar.doge) html += kart(o, j, esc(o.x.metin), `<p>${esc(t(o.x.tur === "tek_tirnak" ? "a_DOGE_tek" : "a_DOGE_yazi"))}</p>`);
    }
    if (gruplar.kimlik.length) html += `<p class="ipucu">${esc(t("s_not"))}</p>`;
    return html;
  }

  // ------------------------------------------------------------ kayıt sorgusu (mühür dışında)
  const yolKodla = (s) => s.split("/").map(encodeURIComponent).join("/");
  function acikAdres(x) {
    if (x.tur === "doi") return "https://doi.org/" + yolKodla(x.kimlik);
    if (x.tur === "arxiv") return "https://arxiv.org/abs/" + x.kimlik;
    if (x.tur === "isbn") return "https://openlibrary.org/isbn/" + x.kimlik;
    return null;
  }
  async function getir(url) {
    const ac = typeof AbortController === "function" ? new AbortController() : null, z = ac ? setTimeout(() => ac.abort(), 9000) : 0;
    try { const r = await fetch(url, { signal: ac ? ac.signal : undefined, headers: { Accept: "application/json" }, credentials: "omit" }); const metin = await r.text(); return { adres: url, http: r.status, metin }; }
    catch (e) { return { adres: url, http: 0, neden: e && e.name === "AbortError" ? "zaman" : "ag" }; }
    finally { if (z) clearTimeout(z); }
  }
  async function ozet(metin) { const b = new TextEncoder().encode(metin || ""); const h = new Uint8Array(await crypto.subtle.digest("SHA-256", b)); return Array.from(h).map((x) => x.toString(16).padStart(2, "0")).join(""); }
  function jsonOku(m) { try { return JSON.parse(m); } catch (e) { return null; } }
  async function kayitSor(j) {
    const o = ogeListesi(dn.makbuz.govde)[j]; if (!o || o.tur !== "kimlik") return;
    const x = o.x, yer = $("#sorgu-" + j); if (yer) yer.innerHTML = esc(t("s_bekle"));
    let son = null, durum = "hata", kurum = "", baslik = null, yil = null, neden = "ag";
    const yaz = (y, d, k) => { son = y; durum = d; kurum = k; };
    if (x.tur === "doi") {
      const h = await getir("https://doi.org/api/handles/" + yolKodla(x.kimlik));
      if (h.http === 404) yaz(h, "yok", "doi.org");
      else {
        const c = await getir("https://api.crossref.org/works/" + yolKodla(x.kimlik));
        const cj = c.http === 200 ? jsonOku(c.metin) : null;
        if (cj && cj.message) { yaz(c, "var", "Crossref"); baslik = (cj.message.title || [])[0] || null; yil = ((((cj.message.issued || {})["date-parts"] || [])[0]) || [])[0] || null; }
        else {
          const d = await getir("https://api.datacite.org/dois/" + encodeURIComponent(x.kimlik));
          const dj = d.http === 200 ? jsonOku(d.metin) : null;
          if (dj && dj.data) { yaz(d, "var", "DataCite"); const at = dj.data.attributes || {}; baslik = ((at.titles || [])[0] || {}).title || null; yil = at.publicationYear || null; }
          else if (h.http === 200) yaz(h, "var", "doi.org");
          else if (c.http === 404 && d.http === 404) yaz(d, "bulunamadi", "Crossref · DataCite");
          else { son = h.http ? h : c.http ? c : d; neden = (h.neden || c.neden || d.neden || "ag"); }
        }
      }
    } else if (x.tur === "arxiv") {
      const d = await getir("https://api.datacite.org/dois/" + encodeURIComponent("10.48550/arXiv." + x.kimlik));
      const dj = d.http === 200 ? jsonOku(d.metin) : null;
      if (dj && dj.data) { yaz(d, "var", "DataCite · arXiv"); const at = dj.data.attributes || {}; baslik = ((at.titles || [])[0] || {}).title || null; yil = at.publicationYear || null; }
      else if (d.http === 404) yaz(d, "bulunamadi", "DataCite · arXiv");
      else { son = d; neden = d.neden || "ag"; }
    } else if (x.tur === "isbn") {
      const l = await getir("https://openlibrary.org/isbn/" + x.kimlik + ".json");
      const lj = l.http === 200 ? jsonOku(l.metin) : null;
      if (lj && (lj.title || lj.key)) { yaz(l, "var", "Open Library"); baslik = lj.title || null; yil = lj.publish_date || null; }
      else if (l.http === 404) yaz(l, "bulunamadi", "Open Library");
      else { son = l; neden = l.neden || "ag"; }
    }
    const kayit = { tur: x.tur, kimlik: x.kimlik, zaman: new Date().toISOString(), adres: son ? son.adres : null, http: son ? son.http : 0, durum, kurum, baslik, yil, neden: durum === "hata" ? neden : null, yanit_sha256: son && son.metin !== undefined ? await ozet(son.metin) : null };
    sorgular.set(sorguAnahtar(x), kayit);
    dnCiz();
  }
  function sorguYazi(s) {
    if (s.durum === "var") return `<span class="s-y">${esc(t("s_var", { kurum: s.kurum }))}${s.baslik ? ` · <b>${esc(s.baslik)}</b>` : ""}${s.yil ? " (" + esc(s.yil) + ")" : ""}</span>`;
    if (s.durum === "yok") return `<span class="s-k">${esc(t("s_yok", { kurum: s.kurum }))}</span>`;
    if (s.durum === "bulunamadi") return `<span class="s-s">${esc(t("s_bulunamadi", { kurum: s.kurum }))}</span>`;
    return `<span class="s-g">${esc(t("s_hata", { neden: t(s.neden === "zaman" ? "s_neden_zaman" : "s_neden_ag") }))}</span>`;
  }

  // ------------------------------------------------------------ denklem
  const dkd = { ornek: 0, makbuz: null, metin: "" };
  async function dkHesap(secme) {
    const metin = $("#dk-girdi").value; $("#dk-hata").hidden = true;
    if (!/^(?:[ \t]*)(iddia|claim)[ \t]*:/mu.test(metin)) { $("#dk-hukum b").textContent = t("dk_bos"); $("#dk-hukum small").textContent = ""; $("#dk-tablo tbody").innerHTML = ""; return; }
    const r = await sor("denetle", { cevap: "", kaynak: "", ayar: { bicim: dn.bicim, tarih: bugun(), denklem: metin } });
    if (r.hata) { $("#dk-hata").hidden = false; $("#dk-hata").textContent = t("dk_hata", { m: r.hata }); $("#dk-tablo tbody").innerHTML = ""; $("#dk-hukum b").textContent = "…"; return; }
    dkd.makbuz = r.sonuc; dkd.metin = metin; dkCiz(); if (secme !== false) mkSec({ makbuz: dkd.makbuz, metin: { cevap: "", kaynak: "", denklem: metin } });
  }
  function birlesimYaz(lam) { return lam.map((l, j) => [l, j]).filter(([l]) => l !== "0").map(([l, j]) => `(${kesirYaz(l)})·[${t("satir", { j: j + 1 })}]`).join(" + ") || "0"; }
  function dkCiz() {
    if (!dkd.makbuz) return;
    const D = dkd.makbuz.govde.denklem, say = { ENTAILED: 0, CONTRADICTED: 0, UNDETERMINED: 0, INCONSISTENT: 0 };
    D.iddialar.forEach((x) => say[x.hukum]++);
    const h = $("#dk-hukum");
    if (!D.tutarli) { h.className = "hukum kotu"; $("#dk-hukum b").textContent = t("dk_ozet_t"); }
    else { h.className = "hukum " + (say.CONTRADICTED ? "kotu" : say.UNDETERMINED ? "uyari" : "iyi"); $("#dk-hukum b").textContent = t("dk_ozet", { n: D.iddialar.length, e: say.ENTAILED, c: say.CONTRADICTED, u: say.UNDETERMINED }); }
    $("#dk-hukum small").textContent = "";
    const R = { ENTAILED: "y", CONTRADICTED: "k", UNDETERMINED: "s", INCONSISTENT: "k" };
    const cozumYaz = (c) => Object.keys(c).map((a) => esc(a) + " = " + esc(kesirYaz(c[a]))).join(", ");
    $("#dk-tablo tbody").innerHTML = D.iddialar.map((x) => {
      let tanik = "";
      if (x.hukum === "ENTAILED" || x.hukum === "CONTRADICTED") tanik = esc(t("dt_carpan", { b: birlesimYaz(x.carpanlar), w: kesirYaz(x.belirlenen) }));
      else if (x.hukum === "UNDETERMINED") tanik = esc(t("dt_iki", { d1: kesirYaz(x.deger1), d2: kesirYaz(x.deger2) })) + `<small>${esc(t("dt_c1"))}: ${cozumYaz(x.cozum1)}</small><small>${esc(t("dt_c2"))}: ${cozumYaz(x.cozum2)}</small>`;
      else { const lam = D.tutarsizlik_carpanlari; tanik = esc(t("dt_tutarsiz", { b: birlesimYaz(lam) })); }
      return `<tr><td>${esc(x.metin)}</td><td><span class="etk r-${R[x.hukum]}">${esc(t("d_" + x.hukum))}</span></td><td>${tanik}</td></tr>`;
    }).join("");
  }

  // ------------------------------------------------------------ makbuz
  const mk = { secili: null, metin: null };
  function kanonik(x) { if (Array.isArray(x)) return "[" + x.map(kanonik).join(",") + "]"; if (x !== null && typeof x === "object") return "{" + Object.keys(x).sort().map((k) => JSON.stringify(k) + ":" + kanonik(x[k])).join(",") + "}"; return JSON.stringify(x); }
  function dosyaNesnesi(makbuz, metin) {
    const d = { govde: makbuz.govde, sha256: makbuz.sha256 }; if (metin) d.girdi_metin = metin;
    const ek = Array.from(sorgular.values()); if (ek.length && metin && metin.cevap === dn.cevap && makbuz === dn.makbuz) d.ek_sorgu = ek;
    return d;
  }
  function mkSec(o) { mk.secili = o.makbuz; mk.metin = o.metin; mkSecili(); mkTemizle(); }
  function mkSecili() {
    const m = mk.secili; if (!m) { $("#mk-secili").textContent = t("mk_secili_bos"); return; }
    const g = m.govde, d = g.denklem ? t("mk_denklem_ek", { n: g.denklem.iddialar.length }) : "";
    $("#mk-secili").innerHTML = t("mk_secili", { arac: esc(g.arac), tarih: esc(g.tarih), bicim: esc(g.bicim), sha: esc(m.sha256), ogeler: esc(t("mk_ogeler", { a: g.alinti.length, s: g.sayi.length, k: g.kimlik.length, d })) });
  }
  function mkTemizle() { $("#mk-sonuc").textContent = ""; $("#mk-sonuc").className = "mk-baslik"; $("#mk-sonuc-alt").textContent = ""; $("#mk-liste").innerHTML = ""; }
  const IKON = { gecti: '<svg viewBox="0 0 18 18"><circle cx="9" cy="9" r="8" fill="none" stroke="#0aac23" stroke-width="1.4"/><path d="M5 9.4l2.6 2.6L13 6.6" fill="none" stroke="#3fd25a" stroke-width="1.6"/></svg>',
    dustu: '<svg viewBox="0 0 18 18"><circle cx="9" cy="9" r="8" fill="none" stroke="#dc3c3d" stroke-width="1.4"/><path d="M6 6l6 6M12 6l-6 6" stroke="#ff6b6b" stroke-width="1.6"/></svg>',
    calismadi: '<svg viewBox="0 0 18 18"><circle cx="9" cy="9" r="8" fill="none" stroke="#6f7f90" stroke-width="1.4"/><path d="M5.5 9h7" stroke="#97a6b6" stroke-width="1.6"/></svg>' };
  async function mkDenetle(dosya, not) {
    const r = await sor("sina", { makbuz: dosya });
    if (r.hata) { mkTemizle(); $("#mk-sonuc").textContent = t("hata", { m: r.hata }); $("#mk-sonuc").className = "mk-baslik kotu"; return; }
    const s = r.sonuc, n = s.kalem.length, k = s.kalem.filter((x) => x.durum !== "gecti").length;
    $("#mk-sonuc").textContent = s.gecti ? t("mk_gecti", { n }) : t("mk_dustu", { k, n });
    $("#mk-sonuc").className = "mk-baslik " + (s.gecti ? "iyi" : "kotu");
    $("#mk-sonuc-alt").textContent = not ? t(not) : s.gecti ? t("mk_gecti_alt") : t("mk_dustu_alt");
    $("#mk-liste").innerHTML = s.kalem.map((x) => `<li>${IKON[x.durum]}<div>${esc(t("c_" + x.ad))} · ${esc(t("durum_" + x.durum))}<small>${esc(ayrintiDil(x.ayrinti))}</small></div></li>`).join("");
  }
  function ayrintiDil(a) { // denetci ayrintilari Turkce yazilir; Ingilizce sayfada sabit kaliplar cevrilir
    if (dil !== "en" || typeof a !== "string") return a;
    let s = a; for (const [tr, en] of METIN.en.ayrinti_en) s = s.split(tr).join(en);
    return s;
  }
  function kopya(x) { return JSON.parse(JSON.stringify(x)); }
  async function mkBoz(yeniden) {
    if (!mk.secili) return;
    const d = kopya(dosyaNesnesi(mk.secili, mk.metin)), g = d.govde;
    if (!yeniden) { g.girdi.cevap_karakter += 1; return mkDenetle(d, "mk_boz_alt"); }
    const k = g.sayi.find((x) => x.hukum === "SAYI_KAYNAKTA"), y = g.sayi.find((x) => x.hukum === "SAYI_DAYANAKSIZ"), a = g.alinti.find((x) => x.hukum === "ALINTI_YOK");
    if (y && k) { y.hukum = "SAYI_KAYNAKTA"; y.dayanak = kopya(k.dayanak); }
    else if (a) { a.hukum = "ALINTI_VAR"; a.kaynak_konum = 0; a.en_yakin = null; }
    else if (g.sayi.length) { const x = g.sayi[0]; x.hukum = x.hukum === "SAYI_DAYANAKSIZ" ? "SAYI_KAYNAKTA" : "SAYI_DAYANAKSIZ"; x.dayanak = x.hukum === "SAYI_KAYNAKTA" ? { tur: "esit", kaynak: [0] } : null; x.p = null; }
    else if (g.denklem && g.denklem.iddialar.length) { const x = g.denklem.iddialar[0]; x.hukum = x.hukum === "ENTAILED" ? "CONTRADICTED" : "ENTAILED"; }
    else if (g.denetlenmeyen.length) g.denetlenmeyen.pop();
    else g.ozet.yer_tutucu = "YER_TUTUCU_SIRALI";
    const b = new TextEncoder().encode(kanonik(g)), h = new Uint8Array(await crypto.subtle.digest("SHA-256", b));
    d.sha256 = Array.from(h).map((x) => x.toString(16).padStart(2, "0")).join("");
    return mkDenetle(d, "mk_boz2_alt");
  }
  function indir(makbuz, metin, ad) {
    if (!makbuz) return;
    const b = new Blob([JSON.stringify(dosyaNesnesi(makbuz, metin), null, 1)], { type: "application/json" }), a = document.createElement("a");
    a.href = URL.createObjectURL(b); a.download = ad + "_" + makbuz.sha256.slice(0, 12) + ".json"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  // ------------------------------------------------------------ sınav kayıtları
  let sinav = null;
  function sinavCiz() {
    if (!sinav) return;
    const s = sinav;
    $("#k1").textContent = s.ikiz.ayni + " / " + s.ikiz.vaka; $("#k2").textContent = s.denetci.bozma_tuttu + " / " + s.denetci.bozma_toplam; $("#k3").textContent = s.negatif.tuttu + " / " + s.negatif.toplam;
    const satir = (k, v) => `<tr><td>${esc(t(k))}</td><td class="say">${esc(v)}</td></tr>`;
    $("#sn-tablo tbody").innerHTML = satir("sn_r1", t("sn_v_vaka", { a: s.ikiz.ayni, v: s.ikiz.vaka })) + satir("sn_r2", t("sn_v_oran", { a: s.denklem.gecti ? s.denklem.vaka : 0, v: s.denklem.vaka })) +
      satir("sn_r3", t("sn_v_oran", { a: s.negatif.tuttu, v: s.negatif.toplam })) + satir("sn_r4", t("sn_v_oran", { a: s.denetci.gecti, v: s.denetci.toplam })) +
      satir("sn_r5", t("sn_v_oran", { a: s.denetci.bozma_tuttu, v: s.denetci.bozma_toplam })) + satir("sn_r6", t("sn_v_oran", { a: s.denetlenmeyen.tuttu, v: s.denetlenmeyen.toplam }));
    if (s.b6) {
      const b = s.b6, o = (x) => esc(dil === "tr" ? String(x).replace(".", ",") : String(x));
      const sat = (k, v) => `<tr><td>${esc(t(k))}</td><td class="say">${v}</td></tr>`, oran = (a, v) => esc(t("sn_v_oran", { a, v }));
      const yz = (a, v, y) => t("sn_v_yuzde", { a: esc(String(a)), v: esc(String(v)), y: o(y) });
      $("#sn-b6-p").innerHTML = t("sn_b6_p", { n: esc(String(b.yanit)) });
      $("#sn-b6 tbody").innerHTML = sat("sn_b6_r1", oran(b.denetci_gecti, b.yanit)) + sat("sn_b6_r2", oran(b.ikiz_ayni, b.yanit)) +
        sat("sn_b6_r3", yz(b.kirmizi_etiketli, b.kirmizi, b.kirmizi_etiketli_y)) + sat("sn_b6_r4", oran(b.el_kaynakta_yok, b.kirmizi_etiketsiz)) +
        sat("sn_b6_r5", yz(b.yesil_etiketsiz, b.yesil, b.yesil_etiketsiz_y)) + sat("sn_b6_r6", yz(b.bozuk_cikan, b.bozuk, b.bozuk_cikan_y)) +
        sat("sn_b6_r7", yz(b.karisik_yesil, b.sayi, b.karisik_yesil_y)) + sat("sn_b6_r8", yz(b.dogru_yesil, b.sayi, b.dogru_yesil_y));
    }
    if (s.b6e) {
      const b = s.b6e, o = (x) => esc(dil === "tr" ? String(x).replace(".", ",") : String(x));
      const sat = (k, v) => `<tr><td>${esc(t(k))}</td><td class="say">${v}</td></tr>`, oran = (a, v) => esc(t("sn_v_oran", { a, v }));
      const yz = (a, v, y) => t("sn_v_yuzde", { a: esc(String(a)), v: esc(String(v)), y: o(y) });
      $("#sn-b6e-p").innerHTML = t("sn_b6e_p", { n: esc(String(b.yanit)) });
      $("#sn-b6e tbody").innerHTML = sat("sn_b6_r1", oran(b.denetci_gecti, b.yanit)) + sat("sn_b6_r2", oran(b.ikiz_ayni, b.yanit)) +
        sat("sn_b6_r3", yz(b.kirmizi_etiketli, b.kirmizi, b.kirmizi_etiketli_y)) + sat("sn_b6_r5", yz(b.yesil_etiketsiz, b.yesil, b.yesil_etiketsiz_y)) +
        sat("sn_b6_r6", yz(b.bozuk_cikan, b.bozuk, b.bozuk_cikan_y)) + sat("sn_b6_r7", yz(b.karisik_yesil, b.sayi, b.karisik_yesil_y)) + sat("sn_b6_r8", yz(b.dogru_yesil, b.sayi, b.dogru_yesil_y));
      if (s.b6 && s.b6.olcut && b.olcut) {
        const deger = (k, x) => (k === "T1" || k === "T5" ? o(x.deger) : t("sn_ok_yuzde", { y: o(x.deger) }));
        const hucre = (k, x) => `<td class="say">${deger(k, x)} <span class="${x.tuttu ? "ok-t" : "ok-d"}">${esc(t(x.tuttu ? "sn_ok_tuttu" : "sn_ok_dustu"))}</span></td>`;
        $("#sn-ok tbody").innerHTML = ["T1", "T2", "T3", "T4", "T5"].map((k) => `<tr><td>${esc(t("sn_ok_" + k))}</td><td>${esc(t("sn_ok_e" + k))}</td>${hucre(k, s.b6.olcut[k])}${hucre(k, b.olcut[k])}</tr>`).join("");
      }
    }
    const ayr = (s.b4_ayar || "").match(/\((\d+) deneme, tohum (\d+)\), hedef (\d+)/) || [];
    $("#sn-b4").previousElementSibling.textContent = t("sn_b4_p", { d: ayr[1] || "…", s: ayr[2] || "…", h: ayr[3] || "…" });
    const ond = (x) => (dil === "tr" ? x.replace(".", ",") : x);
    $("#sn-b4 tbody").innerHTML = s.b4.map((r) => `<tr><td>${r.k}</td><td>${r.n}</td><td class="say">${esc(ond(r.kesin))}</td><td class="say">${esc(ond(r.mc))}</td></tr>`).join("");
    $("#sn-md5").textContent = Object.keys(s.md5).map((k) => s.md5[k] + "  " + k).join("\n") + "\n" + s.tarih;
    $$("[data-i18n='u2_p']").forEach((e) => (e.innerHTML = t("u2_p", { v: s.ikiz.vaka, b: s.b6 ? s.b6.ikiz_ayni : "…" })));
  }

  // ------------------------------------------------------------ giriş örneği
  async function girisCiz() {
    const r = await sor("denetle", { cevap: t("demo_cevap"), kaynak: t("demo_kaynak"), ayar: { bicim: t("demo_bicim"), tarih: bugun() } });
    if (r.hata) { $("#giris-isaret").textContent = t("hata", { m: r.hata }); return; }
    const liste = ogeListesi(r.sonuc.govde);
    $("#giris-isaret").innerHTML = isaretle(t("demo_cevap"), liste, null); lejant(liste, $("#giris-lejant"));
  }

  // ------------------------------------------------------------ dil
  function setLang(y) {
    const onceki = dil; dil = y === "tr" ? "tr" : "en";
    document.documentElement.lang = dil;
    $$("[data-i18n]").forEach((e) => { const m = METIN[dil][e.getAttribute("data-i18n")]; if (m !== undefined && typeof m === "string") e.innerHTML = m; });
    $("#langBtn").innerHTML = "&#127760; " + (dil === "en" ? "TR" : "EN");
    $("#langBtn").setAttribute("aria-label", t("dil_dugme"));
    const adres = ["Akifoltu", String.fromCharCode(64), "gmail", ".", "com"].join("");
    $("#eposta").textContent = adres; $("#eposta").href = "mail" + "to:" + adres;
    try { localStorage.setItem("mao-lang", dil); } catch (e) {}
    sinavCiz(); mkSecili(); girisCiz();
    if ((onceki !== dil || !dn.makbuz) && dn.ornek >= 0) ornekYukle(dn.ornek); else dnCiz();
    if ((onceki !== dil || !dkd.makbuz) && dkd.ornek >= 0) { $("#dk-girdi").value = t("dk_ornekler")[dkd.ornek].metin; ornekDugmeleri(); dkHesap(false); } else dkCiz();
  }

  // ------------------------------------------------------------ başlangıç
  async function basla() {
    let b0 = "en";
    try { const q = localStorage.getItem("mao-lang"); if (q === "tr" || q === "en") b0 = q; else if ((navigator.language || "").toLowerCase().startsWith("tr")) b0 = "tr"; } catch (e) {}
    $("#langBtn").addEventListener("click", () => setLang(dil === "en" ? "tr" : "en"));
    $("#dn-dugme").addEventListener("click", () => { dn.ornek = -1; ornekDugmeleri(); dnHesap(); });
    $$("#dn-bicim button").forEach((b) => b.addEventListener("click", () => { dn.bicim = b.dataset.b; ornekDugmeleri(); dnHesap(); }));
    $("#dn-indir").addEventListener("click", () => indir(dn.makbuz, { cevap: dn.cevap, kaynak: dn.kaynak, denklem: "" }, "cevap_makbuz"));
    $("#dn-denetle").addEventListener("click", () => { if (dn.makbuz) { mkSec({ makbuz: dn.makbuz, metin: { cevap: dn.cevap, kaynak: dn.kaynak, denklem: "" } }); mkDenetle(dosyaNesnesi(mk.secili, mk.metin)); } });
    $("#dk-dugme").addEventListener("click", () => { dkd.ornek = -1; ornekDugmeleri(); dkHesap(); });
    $("#dk-indir").addEventListener("click", () => indir(dkd.makbuz, { cevap: "", kaynak: "", denklem: dkd.metin }, "denklem_makbuz"));
    $("#mk-dugme").addEventListener("click", () => { if (mk.secili) mkDenetle(dosyaNesnesi(mk.secili, mk.metin)); });
    $("#mk-boz").addEventListener("click", () => mkBoz(false));
    $("#mk-boz2").addEventListener("click", () => mkBoz(true));
    $("#mk-dosya").addEventListener("change", async (ev) => {
      const f = ev.target.files && ev.target.files[0]; if (!f) return;
      try { const j = JSON.parse(await f.text()); if (!j || !j.govde || typeof j.sha256 !== "string") throw new Error(); mk.secili = { govde: j.govde, sha256: j.sha256 }; mk.metin = j.girdi_metin || null; mkSecili(); await mkDenetle(j); }
      catch (e) { mkTemizle(); $("#mk-sonuc").textContent = t("mk_dosya_hata"); $("#mk-sonuc").className = "mk-baslik kotu"; }
      ev.target.value = "";
    });
    try { sinav = window.HAL_SINAV || (await fetch("veri/sinav_hal_v1.json").then((r) => r.json())); } catch (e) { $("#sn-tablo tbody").innerHTML = `<tr><td colspan="2">${esc(t("sn_hata"))}</td></tr>`; }
    setLang(b0);
  }
  basla();
})();
