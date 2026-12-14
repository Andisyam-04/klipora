// Akun pengguna: daftar, masuk, keluar. Sandi di-hash dengan scrypt (salt acak),
// sesi disimpan sebagai hash SHA-256 dari token acak dan dikirim lewat cookie HttpOnly.
const crypto = require('crypto');
const express = require('express');
const db = require('./db');

const COOKIE = 'sk_sesi';
const UMUR_SESI_MS = 7 * 24 * 60 * 60 * 1000;
const BATAS_GAGAL = 10;
const JENDELA_GAGAL_MS = 15 * 60 * 1000;
const RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const wajibLogin = () => !/^(0|false|tidak|no)$/i.test(process.env.STUDIO_WAJIB_LOGIN || '');

function hashSandi(sandi) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(sandi, salt, 64);
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
}

function cocokSandi(sandi, simpanan) {
  const [alg, saltHex, hashHex] = String(simpanan || '').split('$');
  if (alg !== 'scrypt' || !saltHex || !hashHex) return false;
  const harap = Buffer.from(hashHex, 'hex');
  const hasil = crypto.scryptSync(sandi, Buffer.from(saltHex, 'hex'), harap.length);
  return crypto.timingSafeEqual(harap, hasil);
}

const hashToken = (t) => crypto.createHash('sha256').update(t).digest('hex');

function bacaCookie(req) {
  const out = {};
  for (const bagian of String(req.headers.cookie || '').split(';')) {
    const i = bagian.indexOf('=');
    if (i > 0) out[bagian.slice(0, i).trim()] = decodeURIComponent(bagian.slice(i + 1).trim());
  }
  return out;
}

function pasangCookie(req, res, token, maxAgeMs) {
  const bagian = [`${COOKIE}=${token}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${Math.floor(maxAgeMs / 1000)}`];
  if (req.secure) bagian.push('Secure');
  res.setHeader('Set-Cookie', bagian.join('; '));
}

const publik = (u) => ({ id: u.id, nama: u.nama, email: u.email, dibuat: u.dibuat });

function bersihkanSesi() {
  const kini = Date.now();
  for (const s of db.all('sesi').filter((x) => x.kedaluwarsa < kini)) db.remove('sesi', s.id);
}

function buatSesi(req, res, pengguna) {
  bersihkanSesi();
  const token = crypto.randomBytes(32).toString('base64url');
  db.insert('sesi', { id: hashToken(token), pengguna_id: pengguna.id, kedaluwarsa: Date.now() + UMUR_SESI_MS });
  pasangCookie(req, res, token, UMUR_SESI_MS);
}

function penggunaDariReq(req) {
  const token = bacaCookie(req)[COOKIE];
  if (!token) return null;
  const sesi = db.get('sesi', hashToken(token));
  if (!sesi) return null;
  if (sesi.kedaluwarsa < Date.now()) { db.remove('sesi', sesi.id); return null; }
  return db.get('pengguna', sesi.pengguna_id);
}

// Pembatas percobaan masuk yang gagal per IP (di memori).
const gagal = new Map();
function cekBatas(req) {
  const k = req.ip;
  const g = gagal.get(k);
  if (g && g.sampai > Date.now() && g.n >= BATAS_GAGAL) {
    const menit = Math.ceil((g.sampai - Date.now()) / 60000);
    throw Object.assign(new Error(`Terlalu banyak percobaan masuk. Coba lagi dalam ${menit} menit.`), { status: 429 });
  }
}
function catatGagal(req) {
  const k = req.ip;
  const g = gagal.get(k);
  if (!g || g.sampai < Date.now()) gagal.set(k, { n: 1, sampai: Date.now() + JENDELA_GAGAL_MS });
  else g.n += 1;
}

const salah = (status, pesan) => Object.assign(new Error(pesan), { status });

function validasiNama(v) {
  const nama = String(v || '').trim().replace(/\s+/g, ' ');
  if (nama.length < 2 || nama.length > 60) throw salah(400, 'Nama harus 2 sampai 60 karakter.');
  return nama;
}

function validasiSandi(v) {
  const sandi = String(v || '');
  if (sandi.length < 8 || sandi.length > 128) throw salah(400, 'Kata sandi minimal 8 karakter.');
  if (!/[a-zA-Z]/.test(sandi) || !/\d/.test(sandi)) throw salah(400, 'Kata sandi harus memuat huruf dan angka.');
  return sandi;
}

function validasiDaftar(b) {
  const nama = validasiNama(b.nama);
  const email = String(b.email || '').trim().toLowerCase();
  if (!RE_EMAIL.test(email) || email.length > 120) throw salah(400, 'Format email tidak valid.');
  const sandi = validasiSandi(b.sandi);
  if (b.setuju !== true) throw salah(400, 'Anda harus menyetujui ketentuan penggunaan.');
  return { nama, email, sandi };
}

function router() {
  const r = express.Router();
  const bungkus = (fn) => (req, res) => {
    try {
      const out = fn(req, res);
      if (out !== undefined) res.json(out);
    } catch (e) {
      if (!e.status) console.error(e);
      res.status(e.status || 500).json({ galat: e.message });
    }
  };

  r.post('/daftar', bungkus((req, res) => {
    const { nama, email, sandi } = validasiDaftar(req.body || {});
    if (db.all('pengguna').some((u) => u.email === email)) throw salah(409, 'Email sudah terdaftar. Silakan masuk.');
    const u = db.insert('pengguna', { id: db.id('usr'), nama, email, sandi: hashSandi(sandi) });
    buatSesi(req, res, u);
    res.status(201);
    return { pengguna: publik(u) };
  }));

  r.post('/masuk', bungkus((req, res) => {
    cekBatas(req);
    const email = String((req.body || {}).email || '').trim().toLowerCase();
    const sandi = String((req.body || {}).sandi || '');
    if (!email || !sandi) throw salah(400, 'Email dan kata sandi wajib diisi.');
    const u = db.all('pengguna').find((x) => x.email === email);
    if (!u || !cocokSandi(sandi, u.sandi)) {
      catatGagal(req);
      throw salah(401, 'Email atau kata sandi salah.');
    }
    gagal.delete(req.ip);
    buatSesi(req, res, u);
    return { pengguna: publik(u) };
  }));

  r.post('/keluar', bungkus((req, res) => {
    const token = bacaCookie(req)[COOKIE];
    if (token) db.remove('sesi', hashToken(token));
    pasangCookie(req, res, '', 0);
    return { ok: true };
  }));

  r.get('/saya', bungkus((req) => {
    const u = penggunaDariReq(req);
    return { pengguna: u ? publik(u) : null, wajib_login: wajibLogin() };
  }));

  const wajibMasuk = (req) => {
    const u = penggunaDariReq(req);
    if (!u) throw Object.assign(salah(401, 'Silakan masuk terlebih dahulu.'), { perlu_login: true });
    return u;
  };

  r.patch('/profil', bungkus((req) => {
    const u = wajibMasuk(req);
    return { pengguna: publik(db.update('pengguna', u.id, { nama: validasiNama((req.body || {}).nama) })) };
  }));

  // Ganti sandi: sesi lain milik pengguna ini dicabut, sesi yang sedang dipakai tetap aktif.
  r.post('/sandi', bungkus((req) => {
    const u = wajibMasuk(req);
    const b = req.body || {};
    cekBatas(req);
    if (!cocokSandi(String(b.sandi_lama || ''), u.sandi)) {
      catatGagal(req);
      throw salah(400, 'Kata sandi lama salah.');
    }
    const baru = validasiSandi(b.sandi_baru);
    if (baru === String(b.sandi_lama)) throw salah(400, 'Kata sandi baru harus berbeda dari yang lama.');
    db.update('pengguna', u.id, { sandi: hashSandi(baru) });
    const kini = hashToken(bacaCookie(req)[COOKIE]);
    for (const s of db.all('sesi').filter((x) => x.pengguna_id === u.id && x.id !== kini)) db.remove('sesi', s.id);
    return { ok: true };
  }));

  return r;
}

// Melindungi seluruh /api kecuali endpoint akun dan webhook penyedia video.
function lindungi(req, res, next) {
  if (!wajibLogin() || req.path.startsWith('/auth/') || req.path === '/webhook/video') return next();
  const u = penggunaDariReq(req);
  if (!u) return res.status(401).json({ galat: 'Silakan masuk terlebih dahulu.', perlu_login: true });
  req.pengguna = u;
  return next();
}

module.exports = { router, lindungi, hashSandi, cocokSandi };
