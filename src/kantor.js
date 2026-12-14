// Status kantor virtual: siapa sedang apa, di ruangan mana. Semua perubahan dikirim ke
// browser lewat Server-Sent Events agar animasi mengikuti proses nyata.
const { EventEmitter } = require('events');
const db = require('./db');

const bus = new EventEmitter();
bus.setMaxListeners(100);

const RUANG_ASAL = {
  'kak-alur': 'koordinasi',
  'mas-kreasi': 'studio-kreasi',
  'mbak-suara': 'ruang-suara',
  'kak-potong': 'ruang-edit',
  'mbak-kata': 'meja-naskah',
  'pak-nilai': 'ruang-mutu',
};

const status = {};
for (const [agen, ruang] of Object.entries(RUANG_ASAL)) {
  status[agen] = { agen, status: 'santai', aksi: 'santai', bubble: '', ruang, proyek: null, sejak: db.now() };
}

function emit(type, data) {
  bus.emit('event', { type, data, waktu: db.now() });
}

function setAgen(agen, patch) {
  if (!status[agen]) return;
  Object.assign(status[agen], patch, { sejak: db.now() });
  if (!patch.ruang && patch.status === 'santai') status[agen].ruang = RUANG_ASAL[agen];
  emit('agen', status[agen]);
}

function kerja(agen, bubble, aksi = 'bekerja', extra = {}) {
  setAgen(agen, { status: 'bekerja', bubble, aksi, ruang: extra.ruang || RUANG_ASAL[agen], ...extra });
}
function tunggu(agen, bubble, extra = {}) {
  setAgen(agen, { status: 'menunggu', bubble, aksi: 'menunggu', ruang: RUANG_ASAL[agen], ...extra });
}
function santai(agen) {
  setAgen(agen, { status: 'santai', bubble: '', aksi: 'santai', ruang: RUANG_ASAL[agen], proyek: null });
}

// ---- Papan Tugas ----
function buatTugas({ proyek_id, agen, judul, jenis, status: st = 'antre', meta = {} }) {
  const t = db.insert('tugas', { proyek_id, agen, judul, jenis, status: st, progres: 0, pesan: '', meta });
  emit('tugas', t);
  return t;
}
function ubahTugas(id, patch) {
  const t = db.update('tugas', id, patch);
  if (t) emit('tugas', t);
  return t;
}

// ---- Log agent & pemakaian (dipakai halaman Laporan) ----
function catat({ agen, aksi, proyek_id = null, detail = '', biaya = 0, mata_uang = 'USD', satuan = null, jumlah = 0, contoh = false }) {
  const row = db.insert('log', { agen, aksi, proyek_id, detail, biaya: Math.round(biaya * 10000) / 10000, mata_uang, satuan, jumlah, contoh });
  emit('log', row);
  return row;
}

function proyekBerubah(p) {
  emit('proyek', { id: p.id, status: p.status, judul: p.judul, jenis: p.jenis, progres: p.progres || 0, pesan: p.pesan || '' });
}

module.exports = { bus, status, setAgen, kerja, tunggu, santai, buatTugas, ubahTugas, catat, emit, proyekBerubah, RUANG_ASAL };
