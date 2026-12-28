/* gorsel_yokluk_v1.js — Yokluk Motoru gorsel katmani
   Bu dosya OLCMEZ. Olcum motor_yokluk_v1.js'te, denetim denetci_yokluk_v1.js'te.
   Buradaki her sey sunum: duvar canlandirmasi, carpma gostergesi, merdiven.
   Giris verisi: lab'in yaydigi 'yokluk:guncelle' olayi ve veri/kesin_v1.json.
*/
(function () {
  'use strict';
  var AZ = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var NC = '#f0b35a', NC2 = '#ffd08a', MUHUR = '#2ec4b6', DIM = '#6f7f90';

  function olcekle(c) {
    var o = Math.min(window.devicePixelRatio || 1, 2), r = c.getBoundingClientRect();
    if (!r.width) return null;
    c.width = Math.round(r.width * o); c.height = Math.round(r.height * o);
    var g = c.getContext('2d'); g.setTransform(o, 0, 0, o, 0, 0);
    return { g: g, w: r.width, h: r.height };
  }

  /* ---------------------------------------------- 1. DUVAR CANLANDIRMASI (giris)
     Denemeler yukaridan duser, duvarda durur, duvarin ustunde birikir.
     Hicbiri gecmez. Sayilar yok; yalnizca olay.                            */
  function duvarCanlandirmasi(id) {
    var c = document.getElementById(id); if (!c) return;
    var bilgi = olcekle(c); if (!bilgi) return;
    var g = bilgi.g, W = bilgi.w, H = bilgi.h;
    var duvarY = Math.round(H * 0.74);

    // birikim katmani: carpan noktalar buraya yazilir, her kare biraz solar
    var bir = document.createElement('canvas');
    bir.width = c.width; bir.height = c.height;
    var bg = bir.getContext('2d');
    bg.setTransform(c.width / W, 0, 0, c.height / H, 0, 0);

    var p = [], sayac = 0, son = 0, canli = true;
    function dogur() {
      p.push({
        x: Math.random() * W,
        y: -8 - Math.random() * 60,
        v: 0.7 + Math.random() * 2.6,
        r: 0.8 + Math.random() * 1.7,
        parlak: Math.random() < 0.06
      });
    }
    for (var i = 0; i < 230; i++) { dogur(); p[p.length - 1].y = Math.random() * duvarY; }

    function kare(t) {
      if (!canli) return;
      var dt = son ? Math.min((t - son) / 16.67, 3) : 1; son = t;

      // birikimi soldur: duvarin hemen ustundeki bant kararli hale gelsin
      bg.globalCompositeOperation = 'source-over';
      bg.fillStyle = 'rgba(11,14,20,0.055)';
      bg.fillRect(0, 0, W, H);

      g.clearRect(0, 0, W, H);

      // duvarin altindaki bolge: erisilemez
      var grad = g.createLinearGradient(0, duvarY, 0, H);
      grad.addColorStop(0, 'rgba(240,179,90,0.07)');
      grad.addColorStop(1, 'rgba(240,179,90,0)');
      g.fillStyle = grad; g.fillRect(0, duvarY, W, H - duvarY);

      // dusen ve carpan noktalar
      for (var i = 0; i < p.length; i++) {
        var q = p[i];
        q.y += q.v * dt * (AZ ? 0.35 : 1);
        if (q.y >= duvarY - q.r) {
          // CARPTI: birikime yazilir, yeniden dogar
          bg.globalCompositeOperation = 'lighter';
          bg.beginPath();
          bg.arc(q.x, duvarY - q.r - Math.random() * 11, q.r * 1.25, 0, 6.2832);
          bg.fillStyle = q.parlak ? 'rgba(255,208,138,0.55)' : 'rgba(240,179,90,0.3)';
          bg.fill();
          sayac++;
          q.x = Math.random() * W; q.y = -6 - Math.random() * 70;
          q.v = 0.7 + Math.random() * 2.6; q.parlak = Math.random() < 0.06;
          continue;
        }
        if (q.parlak) {
          g.strokeStyle = 'rgba(255,208,138,0.3)'; g.lineWidth = 1;
          g.beginPath(); g.moveTo(q.x, q.y - 16); g.lineTo(q.x, q.y); g.stroke();
        }
        g.beginPath(); g.arc(q.x, q.y, q.r, 0, 6.2832);
        g.fillStyle = q.parlak ? NC2 : 'rgba(201,210,220,0.72)';
        g.fill();
      }

      // birikim katmanini bas
      g.drawImage(bir, 0, 0, W, H);

      // DUVARIN KENDISI
      g.strokeStyle = NC; g.lineWidth = 2;
      g.shadowColor = 'rgba(240,179,90,0.75)'; g.shadowBlur = 14;
      g.beginPath(); g.moveTo(0, duvarY); g.lineTo(W, duvarY); g.stroke();
      g.shadowBlur = 0;

      requestAnimationFrame(kare);
    }
    requestAnimationFrame(kare);

    // sayac: kac deneme duvarda durdu
    var et = document.getElementById(id + '-sayac');
    if (et) setInterval(function () {
      et.textContent = sayac.toLocaleString(document.documentElement.lang === 'tr' ? 'tr-TR' : 'en-US');
    }, 180);

    window.addEventListener('resize', function () {
      var y = olcekle(c); if (!y) return;
      g = y.g; W = y.w; H = y.h; duvarY = Math.round(H * 0.74);
      bir.width = c.width; bir.height = c.height;
      bg = bir.getContext('2d'); bg.setTransform(c.width / W, 0, 0, c.height / H, 0, 0);
    });
  }

  /* ---------------------------------------------- 2. CARPMA GOSTERGESI (arena)
     Dikey yol. Alt = duvar. Senin F'in bir imlec. Botun her denemesi bir nokta
     birakir. Noktalar duvarin ustunde yigilir; hicbiri altina inmez.
     Olcek: log, duvarda 1x, tepede 30x.                                     */
  function carpmaGostergesi(id) {
    var c = document.getElementById(id); if (!c) return;
    var bilgi = olcekle(c); if (!bilgi) return;
    var g = bilgi.g, W = bilgi.w, H = bilgi.h;
    var UST = 30, ALT_PAY = 52, UST_PAY = 18;
    var izler = [], sonDeneme = -1, oran = NaN, enIyi = NaN, carpma = 0;

    function yukseklik(o) {
      if (!isFinite(o)) return null;
      var t = Math.log(Math.max(o, 1)) / Math.log(UST);
      t = Math.max(0, Math.min(1, t));
      return (H - ALT_PAY) - t * (H - ALT_PAY - UST_PAY);
    }

    function ciz() {
      g.clearRect(0, 0, W, H);
      var duvarY = H - ALT_PAY;

      // duvarin altindaki bolge: taranmis, erisilemez
      g.save();
      g.beginPath(); g.rect(0, duvarY, W, H - duvarY); g.clip();
      g.fillStyle = 'rgba(240,179,90,0.05)'; g.fillRect(0, duvarY, W, H - duvarY);
      g.strokeStyle = 'rgba(240,179,90,0.16)'; g.lineWidth = 1;
      for (var x = -H; x < W + H; x += 7) {
        g.beginPath(); g.moveTo(x, H); g.lineTo(x + H, duvarY); g.stroke();
      }
      g.restore();

      // izler: botun denemeleri
      for (var i = 0; i < izler.length; i++) {
        var z = izler[i], a = (i / izler.length) * 0.5 + 0.06;
        g.beginPath(); g.arc(z.x, z.y, 1.5, 0, 6.2832);
        g.fillStyle = 'rgba(201,210,220,' + a.toFixed(3) + ')'; g.fill();
      }

      // en iyi deneme
      var eY = yukseklik(enIyi);
      if (eY !== null) {
        g.strokeStyle = 'rgba(46,196,182,0.55)'; g.lineWidth = 1;
        g.setLineDash([3, 3]);
        g.beginPath(); g.moveTo(0, eY); g.lineTo(W, eY); g.stroke();
        g.setLineDash([]);
      }

      // DUVAR
      var kor = carpma > 0 ? Math.min(carpma, 1) : 0;
      g.strokeStyle = NC; g.lineWidth = 2.5;
      g.shadowColor = 'rgba(240,179,90,' + (0.5 + kor * 0.5).toFixed(2) + ')';
      g.shadowBlur = 10 + kor * 16;
      g.beginPath(); g.moveTo(0, duvarY); g.lineTo(W, duvarY); g.stroke();
      g.shadowBlur = 0;
      if (carpma > 0) carpma -= 0.02;

      // SEN
      var sY = yukseklik(oran);
      if (sY !== null) {
        g.fillStyle = NC2;
        g.beginPath();
        g.moveTo(W, sY); g.lineTo(W - 9, sY - 5); g.lineTo(W - 9, sY + 5);
        g.closePath(); g.fill();
        g.strokeStyle = 'rgba(255,208,138,0.8)'; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(0, sY); g.lineTo(W - 9, sY); g.stroke();
      }

      // olcek isaretleri: koyu zemin uzerine, taramayla karismasin
      g.font = '300 9.5px JetBrains Mono, monospace';
      g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      [1, 2, 5, 10, 30].forEach(function (o) {
        var y = yukseklik(o); if (y === null) return;
        var et = o + '\u00d7', gen = g.measureText(et).width;
        g.fillStyle = 'rgba(9,12,18,0.82)';
        g.fillRect(3, y - 11, gen + 7, 12);
        g.fillStyle = o === 1 ? NC : DIM;
        g.fillText(et, 6, y - 2.5);
      });
      // duvar yazisi: yasak bandin ortasinda
      var tr = document.documentElement.lang === 'tr';
      g.font = '300 9px JetBrains Mono, monospace';
      g.textAlign = 'center';
      g.fillStyle = 'rgba(240,179,90,0.92)';
      g.fillText(tr ? 'DUVAR' : 'WALL', W / 2, duvarY + 20);
      g.font = '200 7.5px JetBrains Mono, monospace';
      g.fillStyle = 'rgba(111,127,144,0.85)';
      g.fillText(tr ? 'inilemez' : 'unreachable', W / 2, duvarY + 34);
      g.textAlign = 'left';
      requestAnimationFrame(ciz);
    }
    requestAnimationFrame(ciz);

    window.addEventListener('yokluk:guncelle', function (ev) {
      var d = ev.detail; oran = d.oran;
      if (d.deneme !== sonDeneme) {
        sonDeneme = d.deneme;
        var y = yukseklik(d.oran);
        if (y !== null) {
          izler.push({ x: 12 + Math.random() * (W - 30), y: y });
          if (izler.length > 320) izler.shift();
        }
      }
      if (isFinite(d.enYakinOran)) {
        if (!isFinite(enIyi) || d.enYakinOran < enIyi) { enIyi = d.enYakinOran; carpma = 1; }
      }
    });

    window.addEventListener('resize', function () {
      var y = olcekle(c); if (!y) return; g = y.g; W = y.w; H = y.h;
    });
  }

  /* ---------------------------------------------- 3. MERDIVEN (kasa)
     23 deger, azalan. Her biri bir basamak. Tiklayinca o n secilir.      */
  function merdiven(id, degerler, secHedef) {
    var h = document.getElementById(id); if (!h || !degerler) return;
    var enBuyuk = Math.max.apply(null, degerler.map(function (d) { return parseFloat(d.L); }));
    // GUVENLIK: veri dosyasindan gelen metin textContent ile girer
    while (h.firstChild) h.removeChild(h.firstChild);
    degerler.forEach(function (d) {
      var v = parseFloat(d.L), yuzde = (v / enBuyuk * 100).toFixed(1);
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'basamak';
      b.setAttribute('data-n', String(d.n));
      b.setAttribute('aria-label', 'n = ' + String(d.n));
      var s1 = document.createElement('span'); s1.className = 'bas-n'; s1.textContent = String(d.n);
      var s2 = document.createElement('span'); s2.className = 'bas-cubuk';
      var ii = document.createElement('i'); ii.style.width = yuzde + '%'; s2.appendChild(ii);
      var s3 = document.createElement('span'); s3.className = 'bas-v';
      s3.textContent = String(d.L).slice(0, 7);
      b.appendChild(s1); b.appendChild(s2); b.appendChild(s3);
      h.appendChild(b);
    });
    h.addEventListener('click', function (ev) {
      var b = ev.target.closest('.basamak'); if (!b) return;
      var s = document.getElementById(secHedef);
      if (s) { s.value = b.dataset.n; s.dispatchEvent(new Event('change')); }
      Array.prototype.forEach.call(h.children, function (x) { x.classList.remove('secili'); });
      b.classList.add('secili');
    });
    window.addEventListener('yokluk:guncelle', function (ev) {
      Array.prototype.forEach.call(h.children, function (x) {
        x.classList.toggle('secili', +x.dataset.n === ev.detail.n);
      });
    });
  }

  /* ---------------------------------------------- 4. DEV HUKUM YAZISI
     Dev oranin altindaki tek cumle. Kriptik isaret yerine duz soz.
     Duvar kirilirsa (oran < 1) bunu acikca soyler.                        */
  function devHukum() {
    var e = document.getElementById('k-hukum'); if (!e) return;
    window.addEventListener('yokluk:guncelle', function (ev) {
      var tr = document.documentElement.lang === 'tr', o = ev.detail.oran;
      if (!isFinite(o)) { e.textContent = ''; e.className = 'dev-et'; return; }
      if (o >= 1) {
        e.textContent = tr ? 'duvarın üstündesin' : 'above the wall';
        e.className = 'dev-et';
      } else {
        e.textContent = tr ? 'DUVAR KIRILDI' : 'WALL BROKEN';
        e.className = 'dev-et kirildi';
      }
    });
  }

  window.YoklukGorsel = {
    devHukum: devHukum,
    duvarCanlandirmasi: duvarCanlandirmasi,
    carpmaGostergesi: carpmaGostergesi,
    merdiven: merdiven
  };
})();
