// Memori bersama: basis pengetahuan + catatan per proyek yang dapat dibaca/ditulis semua agent.
const db = require('./db');

function bacaKb(topik) {
  const kb = db.all('kb');
  return topik ? kb.find((k) => k.topik === topik) || null : kb;
}

function tulis(agen, proyek_id, catatan) {
  return db.insert('memori', { agen, proyek_id, catatan });
}

function bacaProyek(proyek_id) {
  return db.all('memori').filter((m) => m.proyek_id === proyek_id);
}

module.exports = { bacaKb, tulis, bacaProyek };
