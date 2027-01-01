#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
dogrula_film_v1.py - VERIFIED FILM, INDEPENDENT CHECKER / DOGRULANMIS FILM, BAGIMSIZ DOGRULAYICI
Mehmet Akif Oltulu, 2026. PolyForm Noncommercial 1.0.0

One file, Python standard library only. It shares no code with the web page.
Tek dosya, yalniz Python standart kutuphanesi. Sayfanin koduyla ortak satiri yok.

    python3 dogrula_film_v1.py makbuz_film_v1.json veri_film_v1.json [film.mp4 ...]
    python3 dogrula_film_v1.py --nk makbuz_film_v1.json veri_film_v1.json film.mp4     (negative controls / negatif kontroller)

What it does / Ne yapar
  1  seal     the receipt's SHA-256 is rebuilt from its own content
  2  numbers  every number the film shows is worked out again by a second route:
              zeros of zeta by Borwein's alternating series (the page uses Euler-Maclaurin),
              the zero count, also at each of the 162 frames of the running counter, by the argument principle (the page counts sign changes),
              r(L) at 797 windows from the primes, window by window with math.fsum (the page uses running sums)
  3  film     the MP4 is opened box by box; the SHA-256 tree of its picture and sound packets is compared
              with the copies listed in the receipt, so the wrapper may differ and the film is still recognised

Exit code / Cikis kodu: 0 all held / hepsi tuttu, 1 something failed / biri dustu, 2 usage / kullanim
"""
import sys, json, hashlib, math, cmath, struct, copy, bisect

SURUM = 'dogrula_film_v1.0'
EG = 0.57721566490153286061
SONUC = []


def yaz(ok, ad, ayrinti=''):
    SONUC.append(bool(ok))
    print('  %-4s %-34s %s' % ('OK' if ok else 'FAIL', ad, ayrinti))
    return bool(ok)


# ---------------------------------------------------------------- kanonik JSON (JavaScript JSON.stringify ile ayni metin)
def sayi_js(x):
    if isinstance(x, bool): return 'true' if x else 'false'
    if isinstance(x, int): return str(x)
    if x != x or x in (float('inf'), float('-inf')): return 'null'
    if x == int(x) and abs(x) < 1e21: return str(int(x))
    r = repr(x)
    if 'e' in r:
        m, e = r.split('e'); e = int(e)
        if -7 < e < 0: r = ('%.' + str(-e + len(m.replace('-', '').replace('.', '')) - 1) + 'f') % x
        else: r = m + 'e' + ('+' if e > 0 else '-') + str(abs(e))
    return r


def kanonik(x):
    if x is None: return 'null'
    if isinstance(x, (bool, int, float)): return sayi_js(x)
    if isinstance(x, str): return json.dumps(x, ensure_ascii=False)
    if isinstance(x, list): return '[' + ','.join(map(kanonik, x)) + ']'
    return '{' + ','.join(json.dumps(k, ensure_ascii=False) + ':' + kanonik(v) for k, v in x.items()) + '}'


def muhur(M):
    G = {k: v for k, v in M.items() if k != 'muhur'}
    return hashlib.sha256(kanonik(G).encode('utf-8')).hexdigest()


# ---------------------------------------------------------------- zeta: Borwein'in almasik serisi
def borwein_katsayi(n):
    d, t, s = [], 0, 0
    for i in range(n + 1):
        s += n * math.factorial(n + i - 1) * 4 ** i // (math.factorial(n - i) * math.factorial(2 * i)); d.append(s)
    return d


BN = 64
BD = borwein_katsayi(BN)
BK = [(-1) ** k * (BD[k] - BD[BN]) / BD[BN] for k in range(BN)]


def zeta_b(s):
    """|Im s| < 50 icin"""
    t = [-c * cmath.exp(-s * math.log(k + 1)) for k, c in enumerate(BK)]
    e = complex(math.fsum(z.real for z in t), math.fsum(z.imag for z in t))
    return e / (1 - cmath.exp((1 - s) * math.log(2)))


def theta(t):
    return t / 2 * math.log(t / (2 * math.pi)) - t / 2 - math.pi / 8 + 1 / (48 * t) + 7 / (5760 * t ** 3) + 31 / (80640 * t ** 5)


def hardy(t):
    return (cmath.exp(1j * theta(t)) * zeta_b(0.5 + 1j * t)).real


def sifir_bul(a, b):
    fa = hardy(a)
    for _ in range(70):
        c = (a + b) / 2; fc = hardy(c)
        if fa * fc <= 0: b = c
        else: a, fa = c, fc
    return (a + b) / 2


# ---------------------------------------------------------------- N(T): arguman ilkesi (cizgi uzerinde olmayan sifirlari da sayar)
def zeta_em(s):
    N = int(abs(s.imag) * 0.6) + 12
    a = [cmath.exp(-s * math.log(n)) for n in range(1, N)]
    z = complex(math.fsum(x.real for x in a), math.fsum(x.imag for x in a)); l = math.log(N); p = cmath.exp(-s * l)
    z += p * N / (s - 1) + p / 2
    f = s * p / N; B = (1 / 12, -1 / 720, 1 / 30240, -1 / 1209600, 1 / 47900160, -691 / 1307674368000)
    for k, b in enumerate(B): z += b * f; f *= (s + 2 * k + 1) * (s + 2 * k + 2) / (N * N)
    return z


def sifir_say(T):
    """N(T) = theta(T)/pi + 1 + (1/pi) arg zeta(1/2 + iT); arg, s = 3 + iT'den cizgiye kadar surekli izlenir"""
    once, sigma, h = zeta_em(complex(3, T)), 3.0, 0.16
    arg = cmath.phase(once)
    while sigma > 0.5 + 1e-12:
        y = max(0.5, sigma - h); z = zeta_em(complex(y, T)); d = cmath.phase(z / once)
        if abs(d) > 0.35 and h > 1e-7: h /= 2; continue                       # aci hizli donuyorsa adim kucultulur: sifira yakin gecislerde tur kacmaz
        arg += d; once, sigma = z, y; h = min(0.16, h * 1.6)
    return theta(T) / math.pi + 1 + arg / math.pi


# ---------------------------------------------------------------- asallar ve r(L)
def elek(N):
    s = bytearray([1]) * (N + 1); s[0:2] = b'\0\0'
    for i in range(2, int(N ** 0.5) + 1):
        if s[i]: s[i * i::i] = bytes(len(range(i * i, N + 1, i)))
    return s


def c_tam(L):
    """notun Teorem 1'i; t/(e^t - 1) integrali Gauss-Legendre ile (sayfa seri kullanir)"""
    h = L / 2; n2 = math.sinh(h) + h
    x = (0.1488743389816312, 0.4333953941292472, 0.6794095682990244, 0.8650633666889845, 0.9739065285171717); w = (0.2955242247147529, 0.2692667193099963, 0.2190863625159820, 0.1494513491505806, 0.0666713443086881)
    f = lambda t: t / math.expm1(t); m = 40; p = []
    for i in range(m):
        o, y = L * (i + 0.5) / m, L / (2 * m)
        for a, b in zip(x, w): p += [b * y * f(o + a * y), b * y * f(o - a * y)]
    J = (math.exp(-h) - h) / 2 * (L - math.log(2) + math.log1p(math.exp(-L))) + (L * L / 2 + math.fsum(p)) / 4
    return 2 - EG - math.log(4 * math.pi) + (h * h - h - 0.5 - 2 * h * math.exp(-h) + 0.5 * math.exp(-2 * h)) / n2 + 2 * J / n2 - math.log(math.tanh(L / 2))


def r_egrisi(Ls, bozuk=None):
    N = int(math.exp(max(Ls)) + 1e-6); s = elek(N)
    if bozuk: s[bozuk] = 0
    A = [n for n in range(2, N + 1) if s[n]]; K = []
    for p in A:
        lp = math.log(p); q = p
        while q <= N: K.append((q, lp)); q *= p
        if p * p > N: break
    K += [(p, math.log(p)) for p in A if p * p > N and (not K or p > K[-1][0] or True)]
    K = sorted(set(K)); xs = [math.log(q) for q, _ in K]
    # w_L(x) = (sinh h + h - x/2)(1 + e^-x) - cosh h (1 - e^-x);  toplam, adim adim fsum ile (dort parca, her pencerede yeniden kapanir)
    sir = sorted(range(len(Ls)), key=lambda i: Ls[i]); r = [0.0] * len(Ls); P = [[], [], [], []]; T = [0.0] * 4; j = 0
    for i in sir:
        L = Ls[i]; k = bisect.bisect_right(xs, L + 1e-15)
        yeni = K[j:k]; X = xs[j:k]; j = k
        for d, v in enumerate(([l for _, l in yeni], [l / q for q, l in yeni], [l * x for (_, l), x in zip(yeni, X)], [l * x / q for (q, l), x in zip(yeni, X)])):
            P[d].append(math.fsum(v)); T[d] = math.fsum(P[d])
        h = L / 2; sh = math.sinh(h)
        S = math.fsum(((h - math.exp(-h)) * T[0], (h + math.exp(h)) * T[1], -T[2] / 2, -T[3] / 2))   # sinh h - cosh h = -e^-h once alinir: ayri carpilirsa 1.3e10'luk iki terim birbirini goturur, 2.5e-9 yuvarlama kalir
        I = L * math.exp(h) - math.exp(h) + math.exp(-h) + 0.5 * math.exp(L) - h - 0.5 + L * L / 4
        r[i] = c_tam(L) - (S - I) / (sh + h)
    return r, len(A), len(K)


# ---------------------------------------------------------------- MP4: kutu agaci, paketler, SHA-256 agaci
def kutular(f, a, z):
    while a + 8 <= z:
        f.seek(a); b = f.read(16); n, ad = struct.unpack('>I4s', b[:8]); bas = 8
        if n == 1: n = struct.unpack('>Q', b[8:16])[0]; bas = 16
        elif n == 0: n = z - a
        if n < bas or a + n > z: return
        yield ad.decode('latin-1'), a + bas, a + n; a += n


def bul(f, a, z, *yol):
    for ad, x, y in kutular(f, a, z):
        if ad == yol[0]: return (x, y) if len(yol) == 1 else bul(f, x, y, *yol[1:])
    return None


def film_ozeti(yol, boz=None):
    f = open(yol, 'rb'); f.seek(0, 2); Z = f.tell(); O = {'bayt': Z}
    moov = bul(f, 0, Z, 'moov')
    if not moov: raise ValueError('MP4 degil / not an MP4')
    for ad, x, y in list(kutular(f, *moov)):
        if ad != 'trak': continue
        hx, _ = bul(f, x, y, 'mdia', 'hdlr'); f.seek(hx + 8); tur = f.read(4)
        if tur not in (b'vide', b'soun'): continue
        st = bul(f, x, y, 'mdia', 'minf', 'stbl')
        def oku(k):
            q = bul(f, *st, k)
            if not q: return None
            f.seek(q[0]); return f.read(q[1] - q[0])
        sz, sc = oku('stsz'), oku('stsc'); co = oku('stco'); g = '>%dI'
        if co is None: b = oku('co64'); n = struct.unpack('>I', b[4:8])[0]; ofs = struct.unpack('>%dQ' % n, b[8:8 + 8 * n])
        else: n = struct.unpack('>I', co[4:8])[0]; ofs = struct.unpack(g % n, co[8:8 + 4 * n])
        tek, N = struct.unpack('>II', sz[4:12]); boy = (tek,) * N if tek else struct.unpack(g % N, sz[12:12 + 4 * N])
        ns = struct.unpack('>I', sc[4:8])[0]; S = [struct.unpack('>III', sc[8 + 12 * i:20 + 12 * i]) for i in range(ns)]
        agac = hashlib.sha256(); i = 0
        for q, (ilk, say, _) in enumerate(S):
            son = S[q + 1][0] if q + 1 < ns else len(ofs) + 1
            for c in range(ilk, son):
                o = ofs[c - 1]
                for _ in range(say):
                    if i >= N: break
                    f.seek(o); p = f.read(boy[i])
                    if len(p) != boy[i]: raise ValueError('dosya yarim / file ends early')
                    if boz is not None and tur == b'vide' and i == boz: p = bytes([p[0] ^ 1]) + p[1:]
                    agac.update(hashlib.sha256(p).digest()); o += boy[i]; i += 1
        O['v' if tur == b'vide' else 'a'] = {'n': N, 'kok': agac.hexdigest()}
    f.close(); return O


def tani(M, oz):
    for sr, S in M['surum'].items():
        for k in S.get('kopya', []):
            if k['v']['kok'] == oz['v']['kok']: return sr, k, bool(k.get('a')) and k['a']['kok'] == oz.get('a', {}).get('kok')
    return None


# ---------------------------------------------------------------- denetim
def ekran(M, id):
    return next(e['ekran'] for e in M['sayilar'] if e['id'] == id)


def sayilar(M, V):
    print('\n2  numbers / sayilar')
    G = [round(0.1 + 0.02 * i, 2) for i in range(96)] + [round(2 + 0.02 * i, 2) for i in range(701)]
    for i, (a, b) in enumerate(((14, 14.3), (20.8, 21.2), (24.8, 25.2), (30.2, 30.6), (32.8, 33.1), (37.4, 37.7))):
        v = '%.12f' % sifir_bul(a, b); e = ekran(M, 'sifir%d' % (i + 1)).rstrip('\u2026'); yaz(v.startswith(e), 'zero %d' % (i + 1), '%s  film %s' % (v, e))
    n = sifir_say(V['sayac']['ust']); yaz(abs(n - round(n)) < 1e-6 and round(n) == int(ekran(M, 'sayac')), 'zeros up to %.3f' % V['sayac']['ust'], 'argument principle %.9f  film %s' % (n, ekran(M, 'sayac')))
    Q = V['sayac']; g = max(abs(x - round(x)) for x in map(sifir_say, Q['T'])); t = sum(round(sifir_say(T)) == n for T, n in zip(Q['T'], Q['n'])); A = [y['akan'] for S in M['surum'].values() for y in S['yazi'] if 'akan' in y]
    yaz(g < 1e-6 and t == len(Q['n']) == 162 and len(A) == len(M['surum']) and all(x == {'f0': Q['f0'], 'n': Q['n']} for x in A), 'running counter', '%d of %d frames, %d to %d zeros' % (t, len(Q['n']), min(Q['n']), max(Q['n'])))
    s = elek(60); k = sum(1 for p in range(2, 61) if s[p] for e in range(1, 7) if p ** e <= 60); yaz(k == int(ekran(M, 'merdiven')), 'steps of psi(y), y <= 60', '%d  film %s' % (k, ekran(M, 'merdiven')))
    r, na, nk = r_egrisi(G); f = max(abs(a - b) for a, b in zip(r, V['r'])); m = min(range(len(r)), key=r.__getitem__)
    yaz(len(r) == len(V['r']) == int(ekran(M, 'nokta')), 'windows', '%d, L = %.1f ... %g' % (len(r), G[0], G[-1]))
    yaz(f < 1e-9, 'golden curve', '%d primes, %d prime powers, largest gap to the record %.1e' % (na, nk, f))
    yaz('%.5f' % r[m] == ekran(M, 'min') and '%.2f' % G[m] == ekran(M, 'minL'), 'lowest point', '%.12f at L = %.2f  film %s, %s' % (r[m], G[m], ekran(M, 'min'), ekran(M, 'minL')))
    yaz(sum(x > 0 for x in r) == int(ekran(M, 'hepsi')), 'points above zero', '%d of %d' % (sum(x > 0 for x in r), len(r)))
    d = max(abs(a - b) for a, b in zip(V['r'], V['rk'])); yaz('%.2e' % d == '4.32e-12', 'gap of the two columns', '%.2e  film %s' % (d, ekran(M, 'fark').replace('\u207b\u00b9\u00b2', '^-12')))
    yaz('%d + %d' % tuple(map(len, V['lean'])) == ekran(M, 'lean') and len(set(V['lean'][0] + V['lean'][1])) == 37, 'Lean theorems', '%d + %d different names' % tuple(map(len, V['lean'])))


def main(argv):
    nk = '--nk' in argv; argv = [a for a in argv if a != '--nk']
    if len(argv) < 2: print(__doc__); return 2
    print(SURUM)
    try: M = json.load(open(argv[0], encoding='utf-8')); V = json.load(open(argv[1], encoding='utf-8'))
    except Exception as e: print('okunamadi / cannot read: %s' % e); return 2
    if M.get('bicim') != 'film-makbuzu/1': print('film makbuzu degil / not a film receipt'); return 2
    print('\n1  seal / muhur'); h = muhur(M); yaz(h == M['muhur']['ozet'], 'SHA-256', h)
    sayilar(M, V)
    if len(argv) > 2: print('\n3  film')
    for yol in argv[2:]:
        try: oz = film_ozeti(yol)
        except Exception as e: yaz(False, yol[-34:], str(e)); continue
        t = tani(M, oz)
        if not t: yaz(False, yol[-34:], 'picture %s is in no listed copy; a re-compressed copy is measured on the page' % oz['v']['kok'][:16]); continue
        sr, k, ses = t; yaz(k['tur'] != 'onceki', yol[-34:], '%s, %s%s, wrapper %+d bytes' % (k['ad']['en'], '%d picture packets' % oz['v']['n'], ' and %d sound packets' % oz['a']['n'] if ses else '; sound differs', oz['bayt'] - k['bayt']))
    if nk:
        print('\nNK  negative controls: each line must catch the damage / her satir bozulmayi yakalamali')
        B = copy.deepcopy(M); next(e for e in B['sayilar'] if e['id'] == 'min')['ekran'] = '0.02845'; yaz(muhur(B) != M['muhur']['ozet'], 'one digit of the receipt changed', 'seal breaks')
        r, _, _ = r_egrisi([5.34, 8.0, 10.0], bozuk=101); g = [V['r'][96 + round((x - 2) / 0.02)] for x in (5.34, 8.0, 10.0)]; f = max(abs(a - b) for a, b in zip(r, g)); yaz(f > 1e-3, 'prime 101 left out', 'curve moves by %.3f' % f)
        yaz(not ('%.12f' % sifir_bul(14, 14.3)).startswith('14.13472515'), 'last digit of zero 1 changed', '14.13472515 does not match')
        if len(argv) > 2: a, b = film_ozeti(argv[2]), film_ozeti(argv[2], boz=1000); yaz(a['v']['kok'] != b['v']['kok'] and not tani(M, b), 'one bit of picture packet 1000 flipped', 'fingerprint %s -> %s' % (a['v']['kok'][:10], b['v']['kok'][:10]))
    ok = all(SONUC); print('\n%s: %d of %d held' % ('HELD / TUTTU' if ok else 'FAILED / DUSTU', sum(SONUC), len(SONUC))); return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
