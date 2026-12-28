// dogrula_yokluk_v1.rs — YOKLUK ISPATI MOTORU BAGIMSIZ DOGRULAYICI (Rust)
// Mehmet Akif Oltulu, 2026. PolyForm Noncommercial 1.0.0
//
// Tek dosya. SIFIR harici kasa (yalniz Rust standart kutuphanesi).
// Derle:  rustc -O dogrula_yokluk_v1.rs -o dogrula_yokluk
// Kos  :  ./dogrula_yokluk makbuz.json
//
// Bu dosya motoru HIC kullanmaz. SHA-256, buyuk sayi aritmetigi, JSON ve
// aralik aritmetigi burada bastan yazilmistir.
#![allow(dead_code, non_snake_case)]

// ===================================================================== BIGNUM
// Taban 1e9 uzuvlar (en dusuk once). Isaret ayri tutulur.
const TABAN: u64 = 1_000_000_000;

#[derive(Clone, Debug, PartialEq, Eq)]
struct Buyuk { pub eksi: bool, pub u: Vec<u32> }   // u bos => sifir

impl Buyuk {
    pub fn sifir() -> Self { Buyuk { eksi: false, u: vec![] } }
    pub fn bir() -> Self { Buyuk { eksi: false, u: vec![1] } }
    pub fn sifir_mi(&self) -> bool { self.u.is_empty() }
    fn kirp(mut v: Vec<u32>) -> Vec<u32> { while v.last() == Some(&0) { v.pop(); } v }

    pub fn oku(s: &str) -> Option<Buyuk> {
        let s = s.trim();
        let (eksi, hane) = if let Some(k) = s.strip_prefix('-') { (true, k) }
                           else if let Some(k) = s.strip_prefix('+') { (false, k) } else { (false, s) };
        if hane.is_empty() || !hane.bytes().all(|b| b.is_ascii_digit()) { return None; }
        let mut u: Vec<u32> = vec![];
        let b = hane.as_bytes();
        let mut i = b.len();
        while i > 0 {
            let bas = if i >= 9 { i - 9 } else { 0 };
            let parca = std::str::from_utf8(&b[bas..i]).ok()?;
            u.push(parca.parse::<u32>().ok()?);
            i = bas;
        }
        let u = Buyuk::kirp(u);
        Some(Buyuk { eksi: eksi && !u.is_empty(), u })
    }

    pub fn yaz(&self) -> String {
        if self.u.is_empty() { return "0".into(); }
        let mut s = String::new();
        if self.eksi { s.push('-'); }
        s.push_str(&self.u[self.u.len() - 1].to_string());
        for i in (0..self.u.len() - 1).rev() { s.push_str(&format!("{:09}", self.u[i])); }
        s
    }

    fn mut_kiyas(a: &[u32], b: &[u32]) -> std::cmp::Ordering {
        if a.len() != b.len() { return a.len().cmp(&b.len()); }
        for i in (0..a.len()).rev() { if a[i] != b[i] { return a[i].cmp(&b[i]); } }
        std::cmp::Ordering::Equal
    }
    fn mut_topla(a: &[u32], b: &[u32]) -> Vec<u32> {
        let mut r = Vec::with_capacity(a.len().max(b.len()) + 1);
        let mut elde: u64 = 0;
        for i in 0..a.len().max(b.len()) {
            let x = *a.get(i).unwrap_or(&0) as u64 + *b.get(i).unwrap_or(&0) as u64 + elde;
            r.push((x % TABAN) as u32); elde = x / TABAN;
        }
        if elde > 0 { r.push(elde as u32); }
        Buyuk::kirp(r)
    }
    fn mut_cikar(a: &[u32], b: &[u32]) -> Vec<u32> {   // a >= b varsayilir
        let mut r = Vec::with_capacity(a.len());
        let mut borc: i64 = 0;
        for i in 0..a.len() {
            let mut x = a[i] as i64 - *b.get(i).unwrap_or(&0) as i64 - borc;
            if x < 0 { x += TABAN as i64; borc = 1; } else { borc = 0; }
            r.push(x as u32);
        }
        Buyuk::kirp(r)
    }
    fn mut_carp(a: &[u32], b: &[u32]) -> Vec<u32> {
        if a.is_empty() || b.is_empty() { return vec![]; }
        let mut r = vec![0u64; a.len() + b.len()];
        for i in 0..a.len() {
            let mut elde: u64 = 0;
            for j in 0..b.len() {
                let x = r[i + j] + a[i] as u64 * b[j] as u64 + elde;
                r[i + j] = x % TABAN; elde = x / TABAN;
            }
            let mut k = i + b.len();
            while elde > 0 { let x = r[k] + elde; r[k] = x % TABAN; elde = x / TABAN; k += 1; }
        }
        Buyuk::kirp(r.into_iter().map(|x| x as u32).collect())
    }
    /// a / b ve a % b (b != 0). Basit okul yontemi, uzuv uzuv ikili arama.
    fn mut_bol(a: &[u32], b: &[u32]) -> (Vec<u32>, Vec<u32>) {
        if Buyuk::mut_kiyas(a, b) == std::cmp::Ordering::Less { return (vec![], a.to_vec()); }
        let mut bolum = vec![0u32; a.len()];
        let mut kalan: Vec<u32> = vec![];
        for i in (0..a.len()).rev() {
            kalan.insert(0, a[i]);
            kalan = Buyuk::kirp(kalan);
            // kalan / b  (0..TABAN-1 arasinda) ikili arama
            let (mut lo, mut hi) = (0u64, TABAN - 1);
            while lo < hi {
                let orta = (lo + hi + 1) / 2;
                let c = Buyuk::mut_carp(b, &[(orta % TABAN) as u32,
                                             (orta / TABAN) as u32]);
                let c = Buyuk::kirp(c);
                if Buyuk::mut_kiyas(&c, &kalan) != std::cmp::Ordering::Greater { lo = orta; } else { hi = orta - 1; }
            }
            bolum[i] = lo as u32;
            if lo > 0 {
                let c = Buyuk::mut_carp(b, &[(lo % TABAN) as u32, (lo / TABAN) as u32]);
                kalan = Buyuk::mut_cikar(&kalan, &Buyuk::kirp(c));
            }
        }
        (Buyuk::kirp(bolum), kalan)
    }

    pub fn topla(&self, o: &Buyuk) -> Buyuk {
        if self.eksi == o.eksi {
            Buyuk { eksi: self.eksi, u: Buyuk::mut_topla(&self.u, &o.u) }
        } else {
            match Buyuk::mut_kiyas(&self.u, &o.u) {
                std::cmp::Ordering::Equal => Buyuk::sifir(),
                std::cmp::Ordering::Greater => {
                    let u = Buyuk::mut_cikar(&self.u, &o.u);
                    Buyuk { eksi: self.eksi && !u.is_empty(), u }
                }
                std::cmp::Ordering::Less => {
                    let u = Buyuk::mut_cikar(&o.u, &self.u);
                    Buyuk { eksi: o.eksi && !u.is_empty(), u }
                }
            }
        }
    }
    pub fn eksile(&self) -> Buyuk {
        if self.sifir_mi() { return Buyuk::sifir(); }
        Buyuk { eksi: !self.eksi, u: self.u.clone() }
    }
    pub fn cikar(&self, o: &Buyuk) -> Buyuk { self.topla(&o.eksile()) }
    pub fn carp(&self, o: &Buyuk) -> Buyuk {
        let u = Buyuk::mut_carp(&self.u, &o.u);
        Buyuk { eksi: (self.eksi != o.eksi) && !u.is_empty(), u }
    }
    pub fn bol(&self, o: &Buyuk) -> (Buyuk, Buyuk) {
        let (q, r) = Buyuk::mut_bol(&self.u, &o.u);
        (Buyuk { eksi: (self.eksi != o.eksi) && !q.is_empty(), u: q },
         Buyuk { eksi: self.eksi && !r.is_empty(), u: r })
    }
    pub fn kiyas(&self, o: &Buyuk) -> std::cmp::Ordering {
        use std::cmp::Ordering::*;
        match (self.eksi, o.eksi) {
            (false, true) => Greater, (true, false) => Less,
            (false, false) => Buyuk::mut_kiyas(&self.u, &o.u),
            (true, true) => Buyuk::mut_kiyas(&o.u, &self.u),
        }
    }
    pub fn obeb(a: &Buyuk, b: &Buyuk) -> Buyuk {
        let mut x = Buyuk { eksi: false, u: a.u.clone() };
        let mut y = Buyuk { eksi: false, u: b.u.clone() };
        while !y.sifir_mi() { let (_, r) = x.bol(&y); x = y; y = Buyuk { eksi: false, u: r.u }; }
        x
    }
    pub fn on_us(k: usize) -> Buyuk {   // 10^k
        let mut s = String::from("1"); for _ in 0..k { s.push('0'); }
        Buyuk::oku(&s).unwrap()
    }
}

// ===================================================================== SHA-256
fn sha256(veri: &[u8]) -> String {
    const K: [u32; 64] = [
        0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
        0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
        0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
        0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
        0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
        0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
        0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
        0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
    let mut h: [u32; 8] = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,
                           0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    let mut m = veri.to_vec();
    let bit = (veri.len() as u64) * 8;
    m.push(0x80);
    while m.len() % 64 != 56 { m.push(0); }
    m.extend_from_slice(&bit.to_be_bytes());
    for blok in m.chunks(64) {
        let mut w = [0u32; 64];
        for i in 0..16 {
            w[i] = u32::from_be_bytes([blok[4*i], blok[4*i+1], blok[4*i+2], blok[4*i+3]]);
        }
        for i in 16..64 {
            let s0 = w[i-15].rotate_right(7) ^ w[i-15].rotate_right(18) ^ (w[i-15] >> 3);
            let s1 = w[i-2].rotate_right(17) ^ w[i-2].rotate_right(19) ^ (w[i-2] >> 10);
            w[i] = w[i-16].wrapping_add(s0).wrapping_add(w[i-7]).wrapping_add(s1);
        }
        let (mut a, mut b, mut c, mut d) = (h[0], h[1], h[2], h[3]);
        let (mut e, mut f, mut g, mut hh) = (h[4], h[5], h[6], h[7]);
        for i in 0..64 {
            let s1 = e.rotate_right(6) ^ e.rotate_right(11) ^ e.rotate_right(25);
            let ch = (e & f) ^ ((!e) & g);
            let t1 = hh.wrapping_add(s1).wrapping_add(ch).wrapping_add(K[i]).wrapping_add(w[i]);
            let s0 = a.rotate_right(2) ^ a.rotate_right(13) ^ a.rotate_right(22);
            let maj = (a & b) ^ (a & c) ^ (b & c);
            let t2 = s0.wrapping_add(maj);
            hh = g; g = f; f = e; e = d.wrapping_add(t1);
            d = c; c = b; b = a; a = t1.wrapping_add(t2);
        }
        h[0]=h[0].wrapping_add(a); h[1]=h[1].wrapping_add(b); h[2]=h[2].wrapping_add(c); h[3]=h[3].wrapping_add(d);
        h[4]=h[4].wrapping_add(e); h[5]=h[5].wrapping_add(f); h[6]=h[6].wrapping_add(g); h[7]=h[7].wrapping_add(hh);
    }
    h.iter().map(|x| format!("{:08x}", x)).collect()
}

// ===================================================================== JSON
#[derive(Clone, Debug)]
enum J { Yok, Dogru, Yanlis, Sayi(f64, String), Metin(String), Dizi(Vec<J>), Nesne(Vec<(String, J)>) }

impl J {
    pub fn al(&self, k: &str) -> Option<&J> {
        if let J::Nesne(v) = self { v.iter().find(|(a, _)| a == k).map(|(_, b)| b) } else { None }
    }
    pub fn metin(&self) -> Option<&str> { if let J::Metin(s) = self { Some(s) } else { None } }
    pub fn dizi(&self) -> Option<&Vec<J>> { if let J::Dizi(v) = self { Some(v) } else { None } }
    pub fn sayi(&self) -> Option<f64> { if let J::Sayi(x, _) = self { Some(*x) } else { None } }
}

struct Ayr<'a> { b: &'a [u8], i: usize }
impl<'a> Ayr<'a> {
    pub fn yeni(s: &'a str) -> Self { Ayr { b: s.as_bytes(), i: 0 } }
    fn bosluk(&mut self) { while self.i < self.b.len() && (self.b[self.i] as char).is_whitespace() { self.i += 1; } }
    pub fn deger(&mut self) -> Result<J, String> {
        self.bosluk();
        if self.i >= self.b.len() { return Err("beklenmeyen son".into()); }
        match self.b[self.i] {
            b'{' => { self.i += 1; let mut v = vec![]; self.bosluk();
                if self.b.get(self.i) == Some(&b'}') { self.i += 1; return Ok(J::Nesne(v)); }
                loop { self.bosluk();
                    let k = match self.deger()? { J::Metin(s) => s, _ => return Err("anahtar metin degil".into()) };
                    self.bosluk();
                    if self.b.get(self.i) != Some(&b':') { return Err("':' bekleniyor".into()); } self.i += 1;
                    v.push((k, self.deger()?)); self.bosluk();
                    match self.b.get(self.i) { Some(b',') => { self.i += 1; }
                        Some(b'}') => { self.i += 1; break; } _ => return Err("',' ya da '}' bekleniyor".into()) } }
                Ok(J::Nesne(v)) }
            b'[' => { self.i += 1; let mut v = vec![]; self.bosluk();
                if self.b.get(self.i) == Some(&b']') { self.i += 1; return Ok(J::Dizi(v)); }
                loop { v.push(self.deger()?); self.bosluk();
                    match self.b.get(self.i) { Some(b',') => { self.i += 1; }
                        Some(b']') => { self.i += 1; break; } _ => return Err("',' ya da ']' bekleniyor".into()) } }
                Ok(J::Dizi(v)) }
            b'"' => { self.i += 1; let mut s = String::new();
                loop { if self.i >= self.b.len() { return Err("metin kapanmadi".into()); }
                    let c = self.b[self.i];
                    if c == b'"' { self.i += 1; break; }
                    if c == b'\\' { self.i += 1;
                        let e = *self.b.get(self.i).ok_or("kacis eksik")?; self.i += 1;
                        match e { b'"' => s.push('"'), b'\\' => s.push('\\'), b'/' => s.push('/'),
                            b'b' => s.push('\u{8}'), b'f' => s.push('\u{c}'), b'n' => s.push('\n'),
                            b'r' => s.push('\r'), b't' => s.push('\t'),
                            b'u' => { let h = std::str::from_utf8(&self.b[self.i..self.i+4]).map_err(|_| "u kacisi")?;
                                let n = u32::from_str_radix(h, 16).map_err(|_| "u kacisi")?; self.i += 4;
                                s.push(char::from_u32(n).unwrap_or('\u{fffd}')); }
                            _ => return Err("bilinmeyen kacis".into()) }
                        continue; }
                    // UTF-8 bayt bayt kopyala
                    let uz = if c < 0x80 {1} else if c >> 5 == 0b110 {2} else if c >> 4 == 0b1110 {3} else {4};
                    s.push_str(std::str::from_utf8(&self.b[self.i..self.i+uz]).map_err(|_| "utf8")?);
                    self.i += uz; }
                Ok(J::Metin(s)) }
            b't' => { self.bekle("true")?; Ok(J::Dogru) }
            b'f' => { self.bekle("false")?; Ok(J::Yanlis) }
            b'n' => { self.bekle("null")?; Ok(J::Yok) }
            _ => { let bas = self.i;
                if self.b[self.i] == b'-' { self.i += 1; }
                while self.i < self.b.len() && (self.b[self.i].is_ascii_digit()
                    || self.b[self.i] == b'.' || self.b[self.i] == b'e' || self.b[self.i] == b'E'
                    || self.b[self.i] == b'+' || self.b[self.i] == b'-') { self.i += 1; }
                let t = std::str::from_utf8(&self.b[bas..self.i]).map_err(|_| "sayi")?;
                let x: f64 = t.parse().map_err(|_| format!("sayi okunamadi: {}", t))?;
                Ok(J::Sayi(x, t.to_string())) } }
    }
    fn bekle(&mut self, s: &str) -> Result<(), String> {
        if self.b.len() >= self.i + s.len() && &self.b[self.i..self.i+s.len()] == s.as_bytes()
            { self.i += s.len(); Ok(()) } else { Err(format!("'{}' bekleniyor", s)) }
    }
}

/// JS JSON.stringify ile ayni sayi metni
fn sayi_yaz(x: f64) -> String {
    if !x.is_finite() { return "null".into(); }
    if x == x.trunc() && x.abs() < 1e21 { return format!("{}", x as i64); }
    let mut s = format!("{}", x);
    if s.contains('e') && !s.contains("e-") { s = s.replace('e', "e+"); }
    s
}
fn metin_yaz(s: &str) -> String {
    let mut o = String::from("\"");
    for c in s.chars() {
        match c { '"' => o.push_str("\\\""), '\\' => o.push_str("\\\\"), '\n' => o.push_str("\\n"),
            '\r' => o.push_str("\\r"), '\t' => o.push_str("\\t"),
            c if (c as u32) < 0x20 => o.push_str(&format!("\\u{:04x}", c as u32)),
            c => o.push(c) } }
    o.push('"'); o
}
/// Kanonik JSON — motor_yokluk_v1.js ile AYNI kural (sirali anahtar)
fn kanonik(j: &J) -> String {
    match j {
        J::Yok => "null".into(), J::Dogru => "true".into(), J::Yanlis => "false".into(),
        J::Sayi(x, _) => sayi_yaz(*x),
        J::Metin(s) => metin_yaz(s),
        J::Dizi(v) => format!("[{}]", v.iter().map(kanonik).collect::<Vec<_>>().join(",")),
        J::Nesne(v) => { let mut a: Vec<&(String, J)> = v.iter().collect();
            a.sort_by(|x, y| x.0.cmp(&y.0));
            format!("{{{}}}", a.iter().map(|(k, d)| format!("{}:{}", metin_yaz(k), kanonik(d)))
                .collect::<Vec<_>>().join(",")) }
    }
}

// ================================================================ KESIR / GAUSS
#[derive(Clone)]
struct Kes { pub p: Buyuk, pub q: Buyuk }     // q > 0, indirgenmis
impl Kes {
    pub fn yeni(p: Buyuk, q: Buyuk) -> Kes {
        let mut p = p; let mut q = q;
        if q.eksi { p = p.eksile(); q = q.eksile(); }
        if p.sifir_mi() { return Kes { p: Buyuk::sifir(), q: Buyuk::bir() }; }
        let g = Buyuk::obeb(&p, &q);
        if !g.sifir_mi() && g.kiyas(&Buyuk::bir()) != std::cmp::Ordering::Equal {
            p = p.bol(&g).0; q = q.bol(&g).0;
        }
        Kes { p, q }
    }
    pub fn tam(n: i64) -> Kes { Kes { p: Buyuk::oku(&n.to_string()).unwrap(), q: Buyuk::bir() } }
    pub fn oku(s: &str) -> Option<Kes> {
        let s = s.trim();
        if let Some(i) = s.find('/') {
            Some(Kes::yeni(Buyuk::oku(&s[..i])?, Buyuk::oku(&s[i+1..])?))
        } else { Some(Kes::yeni(Buyuk::oku(s)?, Buyuk::bir())) }
    }
    /// "0.1467…" -> tam kesir (kayan noktaya HIC donusturulmez)
    pub fn ondalik(s: &str) -> Option<Kes> {
        let s = s.trim().replace('\u{2212}', "-").replace('\u{2013}', "-");
        let (eksi, g) = if let Some(k) = s.strip_prefix('-') { (true, k.to_string()) } else { (false, s.clone()) };
        let (tam, kes) = match g.find('.') { Some(i) => (g[..i].to_string(), g[i+1..].to_string()),
                                             None => (g.clone(), String::new()) };
        let tam = if tam.is_empty() { "0".to_string() } else { tam };
        if !tam.bytes().all(|b| b.is_ascii_digit()) || !kes.bytes().all(|b| b.is_ascii_digit()) { return None; }
        let mut p = Buyuk::oku(&format!("{}{}", tam, kes))?;
        if eksi { p = p.eksile(); }
        Some(Kes::yeni(p, Buyuk::on_us(kes.len())))
    }
    pub fn topla(&self, o: &Kes) -> Kes {
        Kes::yeni(self.p.carp(&o.q).topla(&o.p.carp(&self.q)), self.q.carp(&o.q))
    }
    pub fn carp(&self, o: &Kes) -> Kes { Kes::yeni(self.p.carp(&o.p), self.q.carp(&o.q)) }
    pub fn cikar(&self, o: &Kes) -> Kes { self.topla(&Kes { p: o.p.eksile(), q: o.q.clone() }) }
    pub fn kiyas(&self, o: &Kes) -> std::cmp::Ordering { self.p.carp(&o.q).kiyas(&o.p.carp(&self.q)) }
    pub fn esit(&self, o: &Kes) -> bool { self.kiyas(o) == std::cmp::Ordering::Equal }
    pub fn yaz(&self) -> String {
        if self.q.kiyas(&Buyuk::bir()) == std::cmp::Ordering::Equal { self.p.yaz() }
        else { format!("{}/{}", self.p.yaz(), self.q.yaz()) }
    }
}

#[derive(Clone)]
struct Gaus { pub a: Kes, pub b: Kes }
impl Gaus {
    pub fn bir() -> Gaus { Gaus { a: Kes::tam(1), b: Kes::tam(0) } }
    pub fn sifir() -> Gaus { Gaus { a: Kes::tam(0), b: Kes::tam(0) } }
    pub fn carp(&self, o: &Gaus) -> Gaus {
        Gaus { a: self.a.carp(&o.a).cikar(&self.b.carp(&o.b)),
               b: self.a.carp(&o.b).topla(&self.b.carp(&o.a)) }
    }
    pub fn topla(&self, o: &Gaus) -> Gaus { Gaus { a: self.a.topla(&o.a), b: self.b.topla(&o.b) } }
    pub fn norm_kare(&self) -> Kes { self.a.carp(&self.a).topla(&self.b.carp(&self.b)) }
    pub fn esit(&self, o: &Gaus) -> bool { self.a.esit(&o.a) && self.b.esit(&o.b) }
}
/// YOL 1: yinelemeli carpma
fn us_yineli(z: &Gaus, k: usize) -> Gaus { let mut r = Gaus::bir(); for _ in 0..k { r = r.carp(z); } r }
/// YOL 2: kare-al-carp (YOL 1'den BAGIMSIZ)
fn us_kare(z: &Gaus, k: usize) -> Gaus {
    let (mut r, mut t, mut e) = (Gaus::bir(), z.clone(), k);
    while e > 0 { if e & 1 == 1 { r = r.carp(&t); } t = t.carp(&t); e >>= 1; }
    r
}

// ================================================================ ARALIK (f64)
fn asagi(x: f64) -> f64 {
    if x.is_nan() { return x; } if x == f64::NEG_INFINITY { return x; }
    if x == 0.0 { return -f64::MIN_POSITIVE * f64::EPSILON; }
    let b = x.to_bits() as i64;
    f64::from_bits((if x > 0.0 { b - 1 } else { b + 1 }) as u64)
}
fn yukari(x: f64) -> f64 {
    if x.is_nan() { return x; } if x == f64::INFINITY { return x; }
    if x == 0.0 { return f64::MIN_POSITIVE * f64::EPSILON; }
    let b = x.to_bits() as i64;
    f64::from_bits((if x > 0.0 { b + 1 } else { b - 1 }) as u64)
}
#[derive(Clone, Copy, Debug)]
struct Ar { pub a: f64, pub b: f64 }
impl Ar {
    pub fn t(x: f64) -> Ar { Ar { a: x, b: x } }
    fn dort(p: [f64; 4]) -> Option<Ar> {
        if p.iter().any(|x| x.is_nan()) { return None; }
        let lo = p.iter().cloned().fold(f64::INFINITY, f64::min);
        let hi = p.iter().cloned().fold(f64::NEG_INFINITY, f64::max);
        Some(Ar { a: asagi(lo), b: yukari(hi) })
    }
    pub fn topla(x: Ar, y: Ar) -> Ar { Ar { a: asagi(x.a + y.a), b: yukari(x.b + y.b) } }
    pub fn cikar(x: Ar, y: Ar) -> Ar { Ar { a: asagi(x.a - y.b), b: yukari(x.b - y.a) } }
    pub fn eksi(x: Ar) -> Ar { Ar { a: -x.b, b: -x.a } }
    pub fn carp(x: Ar, y: Ar) -> Option<Ar> { Ar::dort([x.a*y.a, x.a*y.b, x.b*y.a, x.b*y.b]) }
    pub fn bol(x: Ar, y: Ar) -> Option<Ar> {
        if y.a <= 0.0 && y.b >= 0.0 { return Some(Ar { a: f64::NEG_INFINITY, b: f64::INFINITY }); }
        Ar::dort([x.a/y.a, x.a/y.b, x.b/y.a, x.b/y.b])
    }
    pub fn kuvvet(x: Ar, n: i64) -> Option<Ar> {
        if n == 0 { return Some(Ar::t(1.0)); }
        if n < 0 { let d = Ar::kuvvet(x, -n)?; return Ar::bol(Ar::t(1.0), d); }
        let n = n as i32;
        if n % 2 == 1 { return Some(Ar { a: asagi(x.a.powi(n)), b: yukari(x.b.powi(n)) }); }
        if x.a >= 0.0 { return Some(Ar { a: asagi(x.a.powi(n)), b: yukari(x.b.powi(n)) }); }
        if x.b <= 0.0 { return Some(Ar { a: asagi(x.b.powi(n)), b: yukari(x.a.powi(n)) }); }
        Some(Ar { a: 0.0, b: yukari((-x.a).max(x.b).powi(n)) })
    }
    pub fn karekok(x: Ar) -> Option<Ar> {
        if x.b < 0.0 { return None; }
        Some(Ar { a: asagi(x.a.max(0.0).sqrt()), b: yukari(x.b.sqrt()) })
    }
    pub fn us(x: Ar) -> Ar { Ar { a: asagi(x.a.exp()), b: yukari(x.b.exp()) } }
    pub fn mutlak(x: Ar) -> Ar {
        if x.a >= 0.0 { x } else if x.b <= 0.0 { Ar { a: -x.b, b: -x.a } }
        else { Ar { a: 0.0, b: (-x.a).max(x.b) } }
    }
}
const IKIPI: f64 = 6.283185307179586;
fn trig(x: Ar, f: fn(f64) -> f64, tepe: &[(f64, f64)]) -> Ar {
    if x.b - x.a >= IKIPI { return Ar { a: -1.0, b: 1.0 }; }
    let (mut lo, mut hi) = (f(x.a).min(f(x.b)), f(x.a).max(f(x.b)));
    for (faz, deg) in tepe {
        let k0 = ((x.a - faz) / IKIPI).floor() as i64 - 1;
        for k in k0..k0 + 4 {
            let t = k as f64 * IKIPI + faz;
            if t >= x.a && t <= x.b { lo = lo.min(*deg); hi = hi.max(*deg); }
        }
    }
    Ar { a: asagi(lo).max(-1.0), b: yukari(hi).min(1.0) }
}
fn sinus(x: Ar) -> Ar { trig(x, f64::sin, &[(std::f64::consts::FRAC_PI_2, 1.0), (-std::f64::consts::FRAC_PI_2, -1.0)]) }
fn kosinus(x: Ar) -> Ar { trig(x, f64::cos, &[(0.0, 1.0), (std::f64::consts::PI, -1.0)]) }

// ================================================================ IFADE AGACI
#[derive(Clone, Debug)]
enum D { Sayi(f64), Deg(String), Eksi(Box<D>), Kuv(Box<D>, i64),
             Iki(char, Box<D>, Box<D>), Fonk(String, Box<D>) }

struct IAyr { t: Vec<(char, String, f64)>, i: usize, izin: Vec<String> }
impl IAyr {
    pub fn yeni(m: &str, izin: Vec<String>) -> Result<IAyr, String> {
        if m.len() > 2000 { return Err("ifade cok uzun".into()); }
        let b: Vec<char> = m.chars().collect();
        let mut t = vec![]; let mut i = 0;
        while i < b.len() {
            let c = b[i];
            if c.is_whitespace() { i += 1; continue; }
            if c.is_ascii_digit() || (c == '.' && i + 1 < b.len() && b[i+1].is_ascii_digit()) {
                let mut j = i;
                while j < b.len() && (b[j].is_ascii_digit() || b[j] == '.') { j += 1; }
                if j < b.len() && (b[j] == 'e' || b[j] == 'E') {
                    let mut k = j + 1;
                    if k < b.len() && (b[k] == '+' || b[k] == '-') { k += 1; }
                    if k < b.len() && b[k].is_ascii_digit() { while k < b.len() && b[k].is_ascii_digit() { k += 1; } j = k; }
                }
                let s: String = b[i..j].iter().collect();
                let v: f64 = s.parse().map_err(|_| format!("sayi: {}", s))?;
                t.push(('n', s, v)); i = j; continue;
            }
            if c.is_alphabetic() || c == '_' {
                let mut j = i;
                while j < b.len() && (b[j].is_alphanumeric() || b[j] == '_') { j += 1; }
                let s: String = b[i..j].iter().collect::<String>().to_lowercase();
                t.push(('a', s, 0.0)); i = j; continue;
            }
            if "+-*/^(),".contains(c) { t.push((c, String::new(), 0.0)); i += 1; continue; }
            return Err(format!("izin verilmeyen karakter: {:?}", c));
        }
        t.push(('$', String::new(), 0.0));
        Ok(IAyr { t, i: 0, izin })
    }
    fn bak(&self) -> char { self.t[self.i].0 }
    pub fn coz(&mut self) -> Result<D, String> {
        let d = self.ifade()?;
        if self.bak() != '$' { return Err("ifadenin sonunda fazlalik var".into()); }
        Ok(d)
    }
    fn ifade(&mut self) -> Result<D, String> {
        let mut d = self.terim()?;
        while self.bak() == '+' || self.bak() == '-' {
            let o = self.bak(); self.i += 1;
            d = D::Iki(o, Box::new(d), Box::new(self.terim()?));
        } Ok(d)
    }
    fn terim(&mut self) -> Result<D, String> {
        let mut d = self.us()?;
        while self.bak() == '*' || self.bak() == '/' {
            let o = self.bak(); self.i += 1;
            d = D::Iki(o, Box::new(d), Box::new(self.us()?));
        } Ok(d)
    }
    fn us(&mut self) -> Result<D, String> {
        let t = self.birli()?;
        if self.bak() == '^' { self.i += 1;
            let s = self.us()?;
            let n = katla(&s).ok_or("kuvvet sabit degil")?;
            if n.fract() != 0.0 { return Err("kuvvet tam sayi olmali".into()); }
            return Ok(D::Kuv(Box::new(t), n as i64)); }
        Ok(t)
    }
    fn birli(&mut self) -> Result<D, String> {
        if self.bak() == '-' { self.i += 1; return Ok(D::Eksi(Box::new(self.birli()?))); }
        if self.bak() == '+' { self.i += 1; return self.birli(); }
        self.atom()
    }
    fn atom(&mut self) -> Result<D, String> {
        let (c, s, v) = self.t[self.i].clone();
        if c == 'n' { self.i += 1; return Ok(D::Sayi(v)); }
        if c == '(' { self.i += 1; let d = self.ifade()?;
            if self.bak() != ')' { return Err("')' bekleniyor".into()); } self.i += 1; return Ok(d); }
        if c == 'a' { self.i += 1;
            if ["sin","cos","exp","sqrt","abs"].contains(&s.as_str()) {
                if self.bak() != '(' { return Err("'(' bekleniyor".into()); } self.i += 1;
                let d = self.ifade()?;
                if self.bak() != ')' { return Err("')' bekleniyor".into()); } self.i += 1;
                return Ok(D::Fonk(s, Box::new(d))); }
            if s == "pi" { return Ok(D::Sayi(std::f64::consts::PI)); }
            if s == "e" { return Ok(D::Sayi(std::f64::consts::E)); }
            if self.izin.contains(&s) { return Ok(D::Deg(s)); }
            return Err(format!("bilinmeyen ad: {}", s)); }
        Err(format!("beklenmeyen simge: {:?}", c))
    }
}
fn katla(d: &D) -> Option<f64> {
    match d {
        D::Sayi(v) => Some(*v),
        D::Eksi(x) => katla(x).map(|v| -v),
        D::Kuv(x, n) => katla(x).map(|v| v.powi(*n as i32)),
        D::Iki(o, x, y) => { let a = katla(x)?; let b = katla(y)?;
            Some(match o { '+' => a + b, '-' => a - b, '*' => a * b, _ => a / b }) }
        _ => None }
}
fn degerlendir(d: &D, kutu: &Vec<(String, Ar)>) -> Option<Ar> {
    Some(match d {
        D::Sayi(v) => Ar::t(*v),
        D::Deg(a) => kutu.iter().find(|(k, _)| k == a)?.1,
        D::Eksi(x) => Ar::eksi(degerlendir(x, kutu)?),
        D::Kuv(x, n) => Ar::kuvvet(degerlendir(x, kutu)?, *n)?,
        D::Fonk(f, x) => { let v = degerlendir(x, kutu)?;
            match f.as_str() { "sin" => sinus(v), "cos" => kosinus(v), "exp" => Ar::us(v),
                "sqrt" => Ar::karekok(v)?, "abs" => Ar::mutlak(v), _ => return None } }
        D::Iki(o, x, y) => { let a = degerlendir(x, kutu)?; let b = degerlendir(y, kutu)?;
            match o { '+' => Ar::topla(a, b), '-' => Ar::cikar(a, b),
                '*' => Ar::carp(a, b)?, _ => Ar::bol(a, b)? } }
    })
}

// ===================================================================== KAPILAR
pub struct Kapi { pub satir: Vec<(String, bool, String)>, pub hepsi: bool }
impl Kapi {
    pub fn yeni() -> Kapi { Kapi { satir: vec![], hepsi: true } }
    pub fn k(&mut self, ad: &str, s: bool, n: &str) {
        self.satir.push((ad.into(), s, n.into())); if !s { self.hepsi = false; }
    }
    pub fn bas(&self) {
        for (a, s, n) in &self.satir { println!("  {:<4} {:<16} {}", if *s {"OK"} else {"RED"}, a, n); }
    }
}

// ============================================================ yokluk-deneme/v1
fn denetle_deneme(g: &J, muhur: &str, K: &mut Kapi) {
    let h = sha256(kanonik(g).as_bytes());
    K.k("muhur", h == muhur, "SHA-256 govde uzerinden yeniden hesaplandi");
    if h != muhur { return; }

    let n = match g.al("n").and_then(|x| x.sayi()) { Some(v) => v as usize, None => { K.k("bicim", false, "n yok"); return; } };
    let diz = match g.al("dizilis").and_then(|x| x.dizi()) { Some(v) => v, None => { K.k("bicim", false, "dizilis yok"); return; } };
    let olc = match g.al("olcum") { Some(v) => v, None => { K.k("bicim", false, "olcum yok"); return; } };
    let nk_j = olc.al("norm_kare").and_then(|x| x.dizi());
    let sk_j = olc.al("S_kare").and_then(|x| x.dizi());
    let bicim = diz.len() == n && n >= 1 && n <= 64
        && nk_j.map(|v| v.len() == n).unwrap_or(false) && sk_j.map(|v| v.len() == n).unwrap_or(false);
    K.k("bicim", bicim, &format!("n={}, dizilis={}, norm={}, S={}", n, diz.len(),
        nk_j.map(|v| v.len()).unwrap_or(0), sk_j.map(|v| v.len()).unwrap_or(0)));
    if !bicim { return; }

    let mut z: Vec<Gaus> = vec![];
    for p in diz {
        let a = p.al("a").and_then(|x| x.metin()).and_then(Kes::oku);
        let b = p.al("b").and_then(|x| x.metin()).and_then(Kes::oku);
        match (a, b) { (Some(a), Some(b)) => z.push(Gaus { a, b }),
                       _ => { K.k("cozumleme", false, "kesir okunamadi"); return; } }
    }
    let nk: Vec<Kes> = z.iter().map(|x| x.norm_kare()).collect();
    let nk_b: Vec<Kes> = nk_j.unwrap().iter().filter_map(|x| x.metin().and_then(Kes::oku)).collect();
    K.k("norm_kare", nk_b.len() == n && (0..n).all(|j| nk[j].esit(&nk_b[j])),
        "|z_j|^2 bagimsiz yeniden hesaplandi");

    let disarida: Vec<usize> = (0..n).filter(|&j| nk[j].kiyas(&Kes::tam(1)) == std::cmp::Ordering::Less).collect();
    let bildirilen: Vec<usize> = olc.al("duvar_disi").and_then(|x| x.dizi())
        .map(|v| v.iter().filter_map(|x| x.sayi()).map(|x| x as usize).collect()).unwrap_or_default();
    let kisit_b = g.al("hukum").and_then(|x| x.al("kisit_saglandi"))
        .map(|x| matches!(x, J::Dogru)).unwrap_or(false);
    K.k("kisit", disarida == bildirilen && (disarida.is_empty() == kisit_b),
        if disarida.is_empty() { "ihlal yok" } else { "ihlal var" });
    K.k("z1_sabit", z[0].esit(&Gaus::bir()), "z_1 = 1 olmali");

    let mut s_yin: Vec<Kes> = vec![]; let mut s_kar: Vec<Kes> = vec![];
    for k in 2..=(n + 1) {
        let mut a = Gaus::sifir(); let mut b = Gaus::sifir();
        for zz in &z { a = a.topla(&us_yineli(zz, k)); b = b.topla(&us_kare(zz, k)); }
        s_yin.push(a.norm_kare()); s_kar.push(b.norm_kare());
    }
    K.k("iki_yol", (0..n).all(|i| s_yin[i].esit(&s_kar[i])),
        "yinelemeli carpma ve kare-al-carp ayni sonucu verdi");
    let s_b: Vec<Kes> = sk_j.unwrap().iter().filter_map(|x| x.metin().and_then(Kes::oku)).collect();
    K.k("S_kare", s_b.len() == n && (0..n).all(|i| s_yin[i].esit(&s_b[i])), "k = 2..n+1 icin |S_k|^2 tuttu");

    let mut en = 0usize;
    for i in 1..n { if s_yin[i].kiyas(&s_yin[en]) == std::cmp::Ordering::Greater { en = i; } }
    let f2 = s_yin[en].clone();
    let f2_b = olc.al("F_kare").and_then(|x| x.metin()).and_then(Kes::oku);
    K.k("deger", f2_b.as_ref().map(|x| f2.esit(x)).unwrap_or(false), "F^2 = max_k |S_k|^2");
    let enk_b = olc.al("en_buyuk_k").and_then(|x| x.sayi()).unwrap_or(-1.0) as usize;
    K.k("en_buyuk_k", en + 2 == enk_b, &format!("k = {}", en + 2));

    let duv = g.al("duvar");
    let l = duv.and_then(|d| d.al("L")).and_then(|x| x.metin()).and_then(Kes::ondalik);
    let us = duv.and_then(|d| d.al("genislik_us")).and_then(|x| x.sayi()).unwrap_or(-1.0);
    match (l, us >= 0.0) {
        (Some(l), true) => {
            let u = l.topla(&Kes::yeni(Buyuk::bir(), Buyuk::on_us(us as usize)));
            let kirildi = f2.kiyas(&l.carp(&l)) == std::cmp::Ordering::Less;
            let ustunde = f2.kiyas(&u.carp(&u)) == std::cmp::Ordering::Greater;
            let pay = f2.cikar(&u.carp(&u));
            let pay_b = g.al("hukum").and_then(|x| x.al("pay_F2_eksi_U2")).and_then(|x| x.metin()).and_then(Kes::oku);
            K.k("duvar_payi", pay_b.as_ref().map(|x| pay.esit(x)).unwrap_or(false), "F^2 - U^2 tuttu");
            let hk = g.al("hukum");
            let kb = hk.and_then(|x| x.al("duvar_kirildi")).map(|x| matches!(x, J::Dogru)).unwrap_or(true);
            let ub = hk.and_then(|x| x.al("duvarin_ustunde_kesin")).map(|x| matches!(x, J::Dogru)).unwrap_or(false);
            K.k("hukum", kirildi == kb && ustunde == ub,
                if !kirildi && ustunde { "duvar kirilmadi, deger duvarin KESIN ustunde" } else { "hukum satirlari tuttu" });
        }
        _ => K.k("duvar_payi", false, "duvar kaydi okunamadi"),
    }
}

// ============================================================= yokluk-ispat/v1
fn denetle_ispat(g: &J, muhur: &str, K: &mut Kapi) {
    let h = sha256(kanonik(g).as_bytes());
    K.k("muhur", h == muhur, "SHA-256 govde uzerinden yeniden hesaplandi");
    if h != muhur { return; }
    let karar = g.al("karar").and_then(|x| x.metin()).unwrap_or("");
    K.k("karar", karar == "YOK", karar);
    if karar != "YOK" { return; }

    let mut adlar: Vec<String> = match g.al("degiskenler").and_then(|x| x.dizi()) {
        Some(v) => v.iter().filter_map(|x| x.metin().map(|s| s.to_string())).collect(),
        None => { K.k("bicim", false, "degiskenler yok"); return; } };
    adlar.sort();
    let ifade = g.al("ifade").and_then(|x| x.metin()).unwrap_or("");
    let agac = match IAyr::yeni(ifade, adlar.clone()).and_then(|mut a| a.coz()) {
        Ok(d) => d, Err(e) => { K.k("cozumleme", false, &e); return; } };
    let esik = Ar::t(g.al("esik").and_then(|x| x.sayi()).unwrap_or(0.0));
    let kod: Vec<char> = g.al("agac").and_then(|x| x.metin()).unwrap_or("").chars().collect();

    let alan = g.al("alan");
    let mut kok: Vec<(String, Ar)> = vec![];
    for a in &adlar {
        match alan.and_then(|x| x.al(a)).and_then(|x| x.dizi()) {
            Some(v) if v.len() == 2 => kok.push((a.clone(),
                Ar { a: v[0].sayi().unwrap_or(f64::NAN), b: v[1].sayi().unwrap_or(f64::NAN) })),
            _ => { K.k("bicim", false, &format!("alan yok: {}", a)); return; } }
    }

    let mut yigin = vec![(kok, 0usize)]; let mut p = 0usize; let mut en_derin = 0usize;
    let (mut yaprak, mut dugum) = (0usize, 0usize);
    let mut gecerli = true; let mut sebep = String::new();
    while let Some((kutu, derin)) = yigin.pop() {
        if derin > en_derin { en_derin = derin; }
        if p >= kod.len() { gecerli = false; sebep = "agac kodu erken bitti".into(); break; }
        let c = kod[p]; p += 1; dugum += 1;
        if c == 'L' {
            match degerlendir(&agac, &kutu).map(|v| Ar::cikar(v, esik)) {
                Some(v) if v.a > 0.0 => { yaprak += 1; }
                _ => { gecerli = false; sebep = format!("yaprak #{} kesin pozitif degil", yaprak + 1); break; } }
            continue;
        }
        let eks = match c.to_digit(10) { Some(d) if (d as usize) < adlar.len() => d as usize,
            _ => { gecerli = false; sebep = format!("gecersiz eksen kodu: {:?}", c); break; } };
        let d = kutu[eks].1;
        let mut m = (d.a + d.b) / 2.0;
        if !(d.a <= m && m <= d.b) { m = d.a; }
        let mut sol = kutu.clone(); let mut sag = kutu.clone();
        sol[eks].1 = Ar { a: d.a, b: m }; sag[eks].1 = Ar { a: m, b: d.b };
        yigin.push((sag, derin + 1)); yigin.push((sol, derin + 1));
    }
    if gecerli && p != kod.len() { gecerli = false; sebep = "agac kodunda fazlalik var".into(); }
    let agac_not = if gecerli { format!("{} dugum, {} yaprak yeniden oynatildi", dugum, yaprak) }
                   else { sebep.clone() };
    K.k("agac", gecerli, &agac_not);
    let y_b = g.al("yaprak_sayisi").and_then(|x| x.sayi()).unwrap_or(-1.0) as usize;
    K.k("yaprak_sayisi", yaprak == y_b, &format!("bildirilen {}, bulunan {}", y_b, yaprak));
    let k_b = g.al("kutu_sayisi").and_then(|x| x.sayi()).unwrap_or(-1.0) as usize;
    K.k("kutu_sayisi", dugum == k_b, &format!("bildirilen {}, bulunan {}", k_b, dugum));
    let d_b = g.al("derinlik").and_then(|x| x.sayi()).unwrap_or(-1.0) as usize;
    K.k("derinlik", en_derin == d_b, &format!("bildirilen {}, bulunan {}", d_b, en_derin));
    K.k("kapsama", gecerli, "yapraklar kok kutuyu bosluksuz kapliyor (agacin yapisindan)");
}

// ======================================================================== ANA
fn main() {
    let arg: Vec<String> = std::env::args().collect();
    if arg.len() != 2 {
        println!("dogrula_yokluk_v1 — Yokluk Ispati Motoru bagimsiz dogrulayici (Rust, sifir harici kasa)");
        println!("kullanim: dogrula_yokluk_v1 <sertifika.json>");
        println!("cikis kodu: 0 = GECERLI, 1 = RED, 2 = okuma hatasi");
        std::process::exit(2);
    }
    let ham = match std::fs::read_to_string(&arg[1]) {
        Ok(s) => s, Err(e) => { println!("okunamadi: {}", e); std::process::exit(2); } };
    let j = match Ayr::yeni(&ham).deger() {
        Ok(v) => v, Err(e) => { println!("JSON okunamadi: {}", e); std::process::exit(2); } };
    let govde = match j.al("govde") { Some(v) => v, None => { println!("  RED  govde yok"); std::process::exit(1); } };
    let muhur = j.al("muhur").and_then(|x| x.metin()).unwrap_or("");
    let tur = govde.al("tur").and_then(|x| x.metin()).unwrap_or("");
    println!("\ndogrula_yokluk_v1.0 (Rust)");
    println!("dosya : {}", arg[1]);
    println!("tur   : {}\n", tur);
    let mut K = Kapi::yeni();
    match tur {
        "yokluk-deneme/v1" => denetle_deneme(govde, muhur, &mut K),
        "yokluk-ispat/v1"  => denetle_ispat(govde, muhur, &mut K),
        _ => { println!("  RED  bilinmeyen sertifika turu: {:?}", tur); std::process::exit(1); } }
    K.bas();
    println!("\nHUKUM: {}\n", if K.hepsi { "GECERLI" } else { "RED" });
    std::process::exit(if K.hepsi { 0 } else { 1 });
}
