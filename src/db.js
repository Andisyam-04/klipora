const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { DATA_DIR } = require('./config');

const DB_FILE = path.join(DATA_DIR, 'db.json');
const COLLECTIONS = ['proyek', 'tugas', 'log', 'template', 'kb', 'storyboard_contoh', 'memori', 'rapat', 'pengguna', 'sesi', 'merek'];
const TETAP_SAAT_RESET = ['pengguna', 'sesi', 'merek'];

let state = null;
let timer = null;

function empty() {
  const s = {};
  for (const c of COLLECTIONS) s[c] = [];
  return s;
}

function load() {
  if (state) return state;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(DB_FILE)) {
    try {
      state = Object.assign(empty(), JSON.parse(fs.readFileSync(DB_FILE, 'utf8')));
    } catch (e) {
      console.error('db.json rusak, membuat baru:', e.message);
      state = empty();
    }
  } else {
    state = empty();
  }
  return state;
}

function flush() {
  if (!state) return;
  const tmp = DB_FILE + '.tmp';
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(tmp, JSON.stringify(state, null, 1));
  fs.renameSync(tmp, DB_FILE);
}

function save() {
  clearTimeout(timer);
  timer = setTimeout(flush, 150);
}

function id(prefix) {
  return `${prefix}_${Date.now().toString(36)}${crypto.randomBytes(3).toString('hex')}`;
}

const now = () => new Date().toISOString();

function all(col) {
  return load()[col];
}
function get(col, idv) {
  return load()[col].find((x) => x.id === idv) || null;
}
function insert(col, obj) {
  const row = { id: obj.id || id(col.slice(0, 3)), dibuat: now(), diperbarui: now(), ...obj };
  load()[col].push(row);
  save();
  return row;
}
function update(col, idv, patch) {
  const row = get(col, idv);
  if (!row) return null;
  Object.assign(row, typeof patch === 'function' ? patch(row) || {} : patch, { diperbarui: now() });
  save();
  return row;
}
function remove(col, idv) {
  const s = load();
  s[col] = s[col].filter((x) => x.id !== idv);
  save();
}
// Mengosongkan data kerja; akun pengguna dan sesi tetap disimpan.
function reset() {
  const lama = load();
  state = empty();
  for (const c of TETAP_SAAT_RESET) state[c] = lama[c] || [];
  flush();
}

process.on('exit', () => {
  try { flush(); } catch (_) { /* abaikan */ }
});

module.exports = { all, get, insert, update, remove, flush, reset, id, now, DB_FILE };
