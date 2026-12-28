#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
dogrula_yokluk_v1.py - YOKLUK ISPATI MOTORU BAGIMSIZ DOGRULAYICI
Mehmet Akif Oltulu, 2026. PolyForm Noncommercial 1.0.0

Tek dosya. Sifir harici bagimlilik (yalniz Python standart kutuphanesi).
Tarayiciya hic guvenmeden, kendi makinenizde calistirin:

    python3 dogrula_yokluk_v1.py makbuz.json

Bu dosya motoru HIC kullanmaz. Her sayiyi kendi aritmetigiyle, bastan kurar:
  * yokluk-deneme/v1  -> tam kesir (Fraction) ile kuvvet toplamlari, IKI AYRI
                         yoldan (yinelemeli carpma + kare-al-carp) hesaplanir
                         ve ikisinin ayni cikmasi ayrica sinanir.
  * yokluk-ispat/v1   -> bolme agaci yeniden oynatilir, her yaprak kutusu
                         disa yuvarlamali aralik aritmetigiyle sinanir.

Cikis kodu: 0 = GECERLI, 1 = RED, 2 = kullanim/okuma hatasi.
"""
import sys, json, hashlib, math
from fractions import Fraction

SURUM = "dogrula_yokluk_v1.0"

# ----------------------------------------------------------------- kanonik JSON
def _sayi_yaz(x):
    """JS JSON.stringify ile ayni sayi metni."""
    if isinstance(x, bool):
        return "true" if x else "false"
    if isinstance(x, int):
        return str(x)
    if x != x or x in (float("inf"), float("-inf")):
        return "null"
    if x == int(x) and abs(x) < 1e21:
        return str(int(x))
    r = repr(float(x))
    return r

def kanonik(x):
    if x is None:
        return "null"
    if isinstance(x, bool):
        return "true" if x else "false"
    if isinstance(x, (int, float)):
        return _sayi_yaz(x)
    if isinstance(x, str):
        return json.dumps(x, ensure_ascii=False)
    if isinstance(x, list):
        return "[" + ",".join(kanonik(v) for v in x) + "]"
    if isinstance(x, dict):
        return "{" + ",".join(json.dumps(k, ensure_ascii=False) + ":" + kanonik(x[k])
                              for k in sorted(x.keys())) + "}"
    raise ValueError("kanoniklestirilemeyen tur: %r" % type(x))

def sha256(metin):
    return hashlib.sha256(metin.encode("utf-8")).hexdigest()

# ----------------------------------------------------------------- kesir okuma
def kesir(s):
    s = str(s).strip()
    if "/" in s:
        p, q = s.split("/", 1)
        return Fraction(int(p), int(q))
    return Fraction(int(s), 1)

def ondalik_kesir(s):
    """'0.1467...' -> tam Fraction. Kayan noktaya HIC donusturulmez."""
    s = str(s).strip().replace("\u2212", "-").replace("\u2013", "-")
    isaret = 1
    if s[:1] in "+-":
        if s[0] == "-":
            isaret = -1
        s = s[1:]
    if "." in s:
        tam, kesirli = s.split(".", 1)
    else:
        tam, kesirli = s, ""
    tam = tam or "0"
    if not (tam + kesirli).isdigit():
        raise ValueError("ondalik okunamadi: " + s[:40])
    return isaret * Fraction(int(tam + (kesirli or "0")) if kesirli else int(tam),
                             10 ** len(kesirli)) if kesirli else isaret * Fraction(int(tam), 1)

# ----------------------------------------------------------------- Gauss kesir
class G(object):
    """a + b*i, a ve b tam kesir."""
    __slots__ = ("a", "b")
    def __init__(self, a, b):
        self.a = a; self.b = b
    def __mul__(self, o):
        return G(self.a * o.a - self.b * o.b, self.a * o.b + self.b * o.a)
    def __add__(self, o):
        return G(self.a + o.a, self.b + o.b)
    def norm_kare(self):
        return self.a * self.a + self.b * self.b
    def __eq__(self, o):
        return self.a == o.a and self.b == o.b

BIR = G(Fraction(1), Fraction(0))

def us_yineli(z, k):
    """YOL 1: z^k, k kez carparak."""
    r = BIR
    for _ in range(k):
        r = r * z
    return r

def us_kare_carp(z, k):
    """YOL 2: z^k, kare-al-carp. Yol 1'den BAGIMSIZ."""
    r = BIR; t = z; e = k
    while e > 0:
        if e & 1:
            r = r * t
        t = t * t
        e >>= 1
    return r

# ----------------------------------------------------------------- aralik aritmetigi
def asagi(x):
    return math.nextafter(x, -math.inf)

def yukari(x):
    return math.nextafter(x, math.inf)

class I(object):
    __slots__ = ("a", "b")
    def __init__(self, a, b=None):
        self.a = a; self.b = a if b is None else b
    def __repr__(self):
        return "[%r,%r]" % (self.a, self.b)

def i_topla(x, y): return I(asagi(x.a + y.a), yukari(x.b + y.b))
def i_cikar(x, y): return I(asagi(x.a - y.b), yukari(x.b - y.a))
def i_eksi(x):     return I(-x.b, -x.a)

def i_carp(x, y):
    p = (x.a * y.a, x.a * y.b, x.b * y.a, x.b * y.b)
    if any(v != v for v in p):
        return None
    return I(asagi(min(p)), yukari(max(p)))

def i_bol(x, y):
    if y.a <= 0 <= y.b:
        return I(-math.inf, math.inf)
    p = (x.a / y.a, x.a / y.b, x.b / y.a, x.b / y.b)
    if any(v != v for v in p):
        return None
    return I(asagi(min(p)), yukari(max(p)))

def i_kuvvet(x, n):
    if n == 0: return I(1.0, 1.0)
    if n < 0:
        d = i_kuvvet(x, -n)
        return None if d is None else i_bol(I(1.0, 1.0), d)
    if n % 2 == 1:
        return I(asagi(x.a ** n), yukari(x.b ** n))
    if x.a >= 0: return I(asagi(x.a ** n), yukari(x.b ** n))
    if x.b <= 0: return I(asagi(x.b ** n), yukari(x.a ** n))
    return I(0.0, yukari(max(-x.a, x.b) ** n))

def i_karekok(x):
    if x.b < 0: return None
    return I(asagi(math.sqrt(max(x.a, 0.0))), yukari(math.sqrt(x.b)))

def i_exp(x):  return I(asagi(math.exp(x.a)), yukari(math.exp(x.b)))
def i_abs(x):
    if x.a >= 0: return I(x.a, x.b)
    if x.b <= 0: return I(-x.b, -x.a)
    return I(0.0, max(-x.a, x.b))

IKIPI = 6.283185307179586

def _trig(x, fn, tepeler):
    if (x.b - x.a) >= IKIPI:
        return I(-1.0, 1.0)
    lo = min(fn(x.a), fn(x.b)); hi = max(fn(x.a), fn(x.b))
    for faz, deger in tepeler:
        k0 = math.floor((x.a - faz) / IKIPI) - 1
        for k in range(k0, k0 + 4):
            t = k * IKIPI + faz
            if x.a <= t <= x.b:
                lo = min(lo, deger); hi = max(hi, deger)
    return I(max(asagi(lo), -1.0), min(yukari(hi), 1.0))

def i_sin(x): return _trig(x, math.sin, ((math.pi / 2, 1.0), (-math.pi / 2, -1.0)))
def i_cos(x): return _trig(x, math.cos, ((0.0, 1.0), (math.pi, -1.0)))

# ----------------------------------------------------------------- guvenli ayristirici
FONK = ("sin", "cos", "exp", "sqrt", "abs")
SABIT = {"pi": math.pi, "e": math.e}

def belirtecle(metin):
    bel = []; i = 0; n = len(metin)
    if n > 2000:
        raise ValueError("ifade cok uzun")
    while i < n:
        c = metin[i]
        if c in " \t\n\r":
            i += 1; continue
        if c.isdigit() or (c == "." and i + 1 < n and metin[i + 1].isdigit()):
            j = i
            while j < n and (metin[j].isdigit() or metin[j] == "."):
                j += 1
            if j < n and metin[j] in "eE":
                k = j + 1
                if k < n and metin[k] in "+-":
                    k += 1
                if k < n and metin[k].isdigit():
                    while k < n and metin[k].isdigit():
                        k += 1
                    j = k
            bel.append(("sayi", float(metin[i:j]), metin[i:j])); i = j; continue
        if c.isalpha() or c == "_":
            j = i
            while j < n and (metin[j].isalnum() or metin[j] == "_"):
                j += 1
            bel.append(("ad", metin[i:j].lower(), None)); i = j; continue
        if c in "+-*/^(),":
            bel.append((c, None, None)); i += 1; continue
        raise ValueError("izin verilmeyen karakter: %r" % c)
    bel.append(("son", None, None))
    return bel

class Ayristirici(object):
    def __init__(self, metin, degiskenler):
        self.bel = belirtecle(metin); self.p = 0
        self.izin = set(d.lower() for d in degiskenler)
    def bak(self): return self.bel[self.p][0]
    def al(self, t):
        if self.bak() != t:
            raise ValueError('beklenen "%s", bulunan "%s"' % (t, self.bak()))
        self.p += 1
    def ifade(self):
        d = self.terim()
        while self.bak() in ("+", "-"):
            op = self.bel[self.p][0]; self.p += 1
            d = ("topla" if op == "+" else "cikar", d, self.terim())
        return d
    def terim(self):
        d = self.us()
        while self.bak() in ("*", "/"):
            op = self.bel[self.p][0]; self.p += 1
            d = ("carp" if op == "*" else "bol", d, self.us())
        return d
    def us(self):
        t = self.birli()
        if self.bak() == "^":
            self.p += 1
            s = self.us()
            n = self.sabit_katla(s)
            if n is None or n != int(n):
                raise ValueError("kuvvet tam sayi olmali")
            return ("kuvvet", t, int(n))
        return t
    def birli(self):
        if self.bak() == "-":
            self.p += 1; return ("eksi", self.birli(), None)
        if self.bak() == "+":
            self.p += 1; return self.birli()
        return self.atom()
    def atom(self):
        t, v, s = self.bel[self.p]
        if t == "sayi":
            self.p += 1; return ("sayi", v, s)
        if t == "(":
            self.p += 1; d = self.ifade(); self.al(")"); return d
        if t == "ad":
            self.p += 1
            if v in FONK:
                self.al("("); d = self.ifade(); self.al(")")
                return ("fonk", d, v)
            if v in SABIT:
                return ("sayi", SABIT[v], v)
            if v in self.izin:
                return ("degisken", v, None)
            raise ValueError("bilinmeyen ad: " + v)
        raise ValueError('beklenmeyen "%s"' % t)
    def sabit_katla(self, d):
        t = d[0]
        if t == "sayi":   return d[1]
        if t == "eksi":
            v = self.sabit_katla(d[1]); return None if v is None else -v
        if t == "kuvvet":
            v = self.sabit_katla(d[1]); return None if v is None else v ** d[2]
        if t in ("topla", "cikar", "carp", "bol"):
            x = self.sabit_katla(d[1]); y = self.sabit_katla(d[2])
            if x is None or y is None: return None
            return x + y if t == "topla" else x - y if t == "cikar" else x * y if t == "carp" else x / y
        return None
    def coz(self):
        d = self.ifade()
        if self.bak() != "son":
            raise ValueError("ifadenin sonunda fazlalik var")
        return d

def degerlendir(d, kutu):
    t = d[0]
    if t == "sayi":     return I(d[1], d[1])
    if t == "degisken":
        if d[1] not in kutu: raise ValueError("degiskenin degeri yok: " + d[1])
        return kutu[d[1]]
    if t == "eksi":     return i_eksi(degerlendir(d[1], kutu))
    if t == "kuvvet":   return i_kuvvet(degerlendir(d[1], kutu), d[2])
    if t == "fonk":
        v = degerlendir(d[1], kutu)
        if v is None: return None
        return {"sin": i_sin, "cos": i_cos, "exp": i_exp, "sqrt": i_karekok, "abs": i_abs}[d[2]](v)
    x = degerlendir(d[1], kutu); y = degerlendir(d[2], kutu)
    if x is None or y is None: return None
    return {"topla": i_topla, "cikar": i_cikar, "carp": i_carp, "bol": i_bol}[t](x, y)

# ----------------------------------------------------------------- kapilar
class Kapi(object):
    def __init__(self):
        self.satir = []; self.hepsi = True
    def __call__(self, ad, sonuc, not_=""):
        self.satir.append((ad, bool(sonuc), not_))
        if not sonuc:
            self.hepsi = False
    def bas(self):
        for ad, s, n in self.satir:
            print("  %-4s %-16s %s" % ("OK" if s else "RED", ad, n))

# ----------------------------------------------------------------- yokluk-deneme/v1
def denetle_deneme(sert, K):
    govde = sert.get("govde"); muhur = sert.get("muhur")
    K("muhur", sha256(kanonik(govde)) == muhur, "SHA-256 govde uzerinden yeniden hesaplandi")
    if sha256(kanonik(govde)) != muhur:
        return
    n = govde["n"]; diz = govde["dizilis"]; olc = govde["olcum"]
    K("bicim", len(diz) == n and len(olc["norm_kare"]) == n and len(olc["S_kare"]) == n,
      "n=%d, dizilis=%d, norm=%d, S=%d" % (n, len(diz), len(olc["norm_kare"]), len(olc["S_kare"])))

    z = [G(kesir(p["a"]), kesir(p["b"])) for p in diz]

    nk = [zz.norm_kare() for zz in z]
    K("norm_kare", all(nk[j] == kesir(olc["norm_kare"][j]) for j in range(n)),
      "|z_j|^2 bagimsiz yeniden hesaplandi")

    disarida = [j for j in range(n) if nk[j] < 1]
    K("kisit", disarida == list(olc["duvar_disi"]) and (len(disarida) == 0) == govde["hukum"]["kisit_saglandi"],
      "ihlal yok" if not disarida else "ihlal: %s" % disarida)

    K("z1_sabit", z[0] == BIR, "z_1 = 1 olmali")

    # kuvvet toplamlari: IKI AYRI YOLDAN
    S_yineli = []; S_kare = []
    for k in range(2, n + 2):
        s1 = G(Fraction(0), Fraction(0)); s2 = G(Fraction(0), Fraction(0))
        for zz in z:
            s1 = s1 + us_yineli(zz, k)
            s2 = s2 + us_kare_carp(zz, k)
        S_yineli.append(s1.norm_kare()); S_kare.append(s2.norm_kare())
    K("iki_yol", S_yineli == S_kare, "yinelemeli carpma ve kare-al-carp ayni sonucu verdi")

    bildirilen = [kesir(x) for x in olc["S_kare"]]
    K("S_kare", S_yineli == bildirilen, "k = 2..n+1 icin |S_k|^2 tuttu")

    F2 = max(S_yineli)
    K("deger", F2 == kesir(olc["F_kare"]), "F^2 = max_k |S_k|^2")
    en_k = 2 + S_yineli.index(F2)
    K("en_buyuk_k", en_k == olc["en_buyuk_k"], "k = %d" % en_k)

    # duvar
    L = ondalik_kesir(govde["duvar"]["L"])
    U = L + Fraction(1, 10 ** int(govde["duvar"]["genislik_us"]))
    kirildi = F2 < L * L
    ustunde = F2 > U * U
    pay = F2 - U * U
    K("duvar_payi", pay == kesir(govde["hukum"]["pay_F2_eksi_U2"]), "F^2 - U^2 tuttu")
    K("hukum", kirildi == govde["hukum"]["duvar_kirildi"] and ustunde == govde["hukum"]["duvarin_ustunde_kesin"],
      "duvar kirilmadi, deger duvarin KESIN ustunde" if (not kirildi and ustunde) else "hukum satirlari tuttu")

# ----------------------------------------------------------------- yokluk-ispat/v1
def denetle_ispat(sert, K):
    govde = sert.get("govde"); muhur = sert.get("muhur")
    K("muhur", sha256(kanonik(govde)) == muhur, "SHA-256 govde uzerinden yeniden hesaplandi")
    if sha256(kanonik(govde)) != muhur:
        return
    K("karar", govde.get("karar") == "YOK", govde.get("karar"))
    adlar = sorted(govde["degiskenler"])
    agac = Ayristirici(govde["ifade"], adlar).coz()
    esik = I(float(govde["esik"]), float(govde["esik"]))
    kod = govde["agac"]

    kok = {}
    for ad in adlar:
        a, b = govde["alan"][ad]
        kok[ad] = I(float(a), float(b))

    yigin = [(kok, 0)]; p = 0; yaprak = 0; dugum = 0; en_derin = 0; sebep = ""
    gecerli = True
    while yigin:
        if p >= len(kod):
            gecerli = False; sebep = "agac kodu erken bitti"; break
        kutu, derin = yigin.pop(); c = kod[p]; p += 1; dugum += 1
        if derin > en_derin: en_derin = derin
        if c == "L":
            v = degerlendir(agac, kutu)
            if v is None:
                v2 = None
            else:
                v2 = i_cikar(v, esik)
            if v2 is None or not (v2.a > 0):
                gecerli = False
                sebep = "yaprak #%d kesin pozitif degil" % (yaprak + 1); break
            yaprak += 1
            continue
        try:
            eks = int(c)
        except ValueError:
            gecerli = False; sebep = "gecersiz eksen kodu: %r" % c; break
        if not (0 <= eks < len(adlar)):
            gecerli = False; sebep = "eksen araligi disinda: %r" % c; break
        ad = adlar[eks]; d = kutu[ad]
        m = (d.a + d.b) / 2.0
        if not (d.a <= m <= d.b):
            m = d.a
        sol = dict(kutu); sag = dict(kutu)
        sol[ad] = I(d.a, m); sag[ad] = I(m, d.b)
        yigin.append((sag, derin + 1)); yigin.append((sol, derin + 1))
    if gecerli and p != len(kod):
        gecerli = False; sebep = "agac kodunda fazlalik var"
    K("agac", gecerli, sebep if not gecerli else "%d dugum, %d yaprak yeniden oynatildi" % (dugum, yaprak))
    K("yaprak_sayisi", yaprak == govde.get("yaprak_sayisi"),
      "bildirilen %s, bulunan %d" % (govde.get("yaprak_sayisi"), yaprak))
    K("kutu_sayisi", dugum == govde.get("kutu_sayisi"),
      "bildirilen %s, bulunan %d" % (govde.get("kutu_sayisi"), dugum))
    K("derinlik", en_derin == govde.get("derinlik"),
      "bildirilen %s, bulunan %d" % (govde.get("derinlik"), en_derin))
    K("kapsama", gecerli, "yapraklar kok kutuyu bosluksuz kapliyor (agacin yapisindan)")

# ----------------------------------------------------------------- ana
def main(argv):
    if len(argv) != 2:
        print(__doc__)
        return 2
    try:
        with open(argv[1], "r", encoding="utf-8") as f:
            sert = json.load(f)
    except Exception as e:
        print("okunamadi: %s" % e)
        return 2
    tur = (sert.get("govde") or {}).get("tur")
    print("\n%s" % SURUM)
    print("dosya : %s" % argv[1])
    print("tur   : %s\n" % tur)
    K = Kapi()
    try:
        if tur == "yokluk-deneme/v1":
            denetle_deneme(sert, K)
        elif tur == "yokluk-ispat/v1":
            denetle_ispat(sert, K)
        else:
            print("  RED  bilinmeyen sertifika turu: %r" % tur)
            return 1
    except Exception as e:
        print("  RED  denetim hatasi: %s" % e)
        return 1
    K.bas()
    print("\nHUKUM: %s\n" % ("GECERLI" if K.hepsi else "RED"))
    return 0 if K.hepsi else 1

if __name__ == "__main__":
    sys.exit(main(sys.argv))
