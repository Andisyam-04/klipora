// Uji akun: daftar, masuk, keluar, dan perlindungan /api untuk pengguna yang belum masuk.
const os = require('os');
const path = require('path');
const fs = require('fs');

process.env.STUDIO_ENV_FILE = path.join(__dirname, 'tidak-ada.env');
process.env.STUDIO_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-klip-auth-'));
process.env.STUDIO_PACE = '0';
delete process.env.STUDIO_WAJIB_LOGIN;

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { mulai } = require('../server');

let server;
let B;
async function j(method, url, body, cookie) {
  const headers = {};
  if (body) headers['content-type'] = 'application/json';
  if (cookie) headers.cookie = cookie;
  const r = await fetch(B + url, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const set = r.headers.get('set-cookie');
  return { s: r.status, b: await r.json().catch(() => null), cookie: set ? set.split(';')[0] : null };
}

before(async () => {
  server = await mulai(0);
  B = `http://localhost:${server.address().port}/api`;
});
after(() => server.close());

test('API terkunci sebelum masuk, kecuali endpoint akun', async () => {
  const r = await j('GET', '/proyek');
  assert.equal(r.s, 401);
  assert.equal(r.b.perlu_login, true);
  const saya = await j('GET', '/auth/saya');
  assert.equal(saya.s, 200);
  assert.equal(saya.b.pengguna, null);
});

test('daftar → sesi aktif → keluar mencabut sesi → masuk lagi', async () => {
  const data = { nama: 'Bu Sari', email: 'Sari@Contoh.id', sandi: 'rahasia123', setuju: true };
  const d = await j('POST', '/auth/daftar', data);
  assert.equal(d.s, 201);
  assert.equal(d.b.pengguna.email, 'sari@contoh.id');
  assert.equal(d.b.pengguna.sandi, undefined);
  assert.match(d.cookie, /^sk_sesi=.+/);

  assert.equal((await j('GET', '/proyek', null, d.cookie)).s, 200);
  assert.equal((await j('POST', '/auth/daftar', data)).s, 409);

  assert.equal((await j('POST', '/auth/keluar', {}, d.cookie)).s, 200);
  assert.equal((await j('GET', '/proyek', null, d.cookie)).s, 401);

  assert.equal((await j('POST', '/auth/masuk', { email: 'sari@contoh.id', sandi: 'salah1234' })).s, 401);
  const m = await j('POST', '/auth/masuk', { email: ' SARI@contoh.id ', sandi: 'rahasia123' });
  assert.equal(m.s, 200);
  assert.equal((await j('GET', '/auth/saya', null, m.cookie)).b.pengguna.nama, 'Bu Sari');
});

test('validasi daftar menolak sandi lemah, email salah, dan tanpa persetujuan', async () => {
  const dasar = { nama: 'Pak Budi', email: 'budi@contoh.id', sandi: 'rahasia123', setuju: true };
  assert.equal((await j('POST', '/auth/daftar', { ...dasar, sandi: 'pendek1' })).s, 400);
  assert.equal((await j('POST', '/auth/daftar', { ...dasar, sandi: 'hanyahuruf' })).s, 400);
  assert.equal((await j('POST', '/auth/daftar', { ...dasar, email: 'bukan-email' })).s, 400);
  assert.equal((await j('POST', '/auth/daftar', { ...dasar, setuju: false })).s, 400);
});

test('ubah nama & ganti sandi: sandi lama wajib benar, sesi lain dicabut', async () => {
  const d = await j('POST', '/auth/daftar', { nama: 'Mbak Rani', email: 'rani@contoh.id', sandi: 'rahasia123', setuju: true });
  const lain = await j('POST', '/auth/masuk', { email: 'rani@contoh.id', sandi: 'rahasia123' });
  assert.equal((await j('PATCH', '/auth/profil', { nama: 'Rani Puspita' })).s, 401);
  assert.equal((await j('PATCH', '/auth/profil', { nama: 'R' }, d.cookie)).s, 400);
  const p = await j('PATCH', '/auth/profil', { nama: '  Rani   Puspita ' }, d.cookie);
  assert.equal(p.b.pengguna.nama, 'Rani Puspita');

  assert.equal((await j('POST', '/auth/sandi', { sandi_lama: 'salah9999', sandi_baru: 'barusekali1' }, d.cookie)).s, 400);
  assert.equal((await j('POST', '/auth/sandi', { sandi_lama: 'rahasia123', sandi_baru: 'lemah' }, d.cookie)).s, 400);
  assert.equal((await j('POST', '/auth/sandi', { sandi_lama: 'rahasia123', sandi_baru: 'barusekali1' }, d.cookie)).s, 200);
  assert.equal((await j('GET', '/proyek', null, d.cookie)).s, 200, 'sesi yang dipakai tetap aktif');
  assert.equal((await j('GET', '/proyek', null, lain.cookie)).s, 401, 'sesi lain dicabut');
  assert.equal((await j('POST', '/auth/masuk', { email: 'rani@contoh.id', sandi: 'rahasia123' })).s, 401);
  assert.equal((await j('POST', '/auth/masuk', { email: 'rani@contoh.id', sandi: 'barusekali1' })).s, 200);
});
