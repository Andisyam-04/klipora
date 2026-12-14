// Raka Pratama — Koordinator. Mengarahkan permintaan ke agent yang tepat.
const ANGKA = { satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9, sepuluh: 10 };

function arahkanPermintaan(teks) {
  const t = String(teks || '').toLowerCase();
  const mAngka = /(\d+)\s*(video|klip|konten)/.exec(t) || new RegExp(`(${Object.keys(ANGKA).join('|')})\\s*(video|klip|konten)`).exec(t);
  const jumlah = mAngka ? Number(mAngka[1]) || ANGKA[mAngka[1]] : 1;
  const temaM = /(lebaran|ramadan|ramadhan|natal|tahun baru|imlek|kemerdekaan|17 agustus|harbolnas|akhir tahun|gajian)/.exec(t);
  const tema = temaM ? temaM[1].replace(/\b\w/g, (c) => c.toUpperCase()) : null;

  if (/template|hitung mundur|countdown|pengumuman|cara pesan/.test(t) && !/potong|klip|youtube/.test(t)) {
    return { jenis: 'template', rute: '#/template', agen: ['kak-alur', 'kak-potong', 'mbak-kata'], jumlah, tema, balasan: 'Saya teruskan ke Arjuna Hidayat untuk merender template teks animasi, lalu Sekar Ayuningtyas menulis caption-nya.' };
  }
  if (/potong|klip|subtitle|teks terjemah|video|youtube|podcast|vlog|shorts|reels|tiktok|sorotan|highlight|momen|pangkas|trim|konten/.test(t)) {
    const banyak = jumlah > 1 ? ` Untuk ${jumlah} klip, pakai "Pilihkan otomatis" agar Bima Santoso mencarikan ${jumlah} momen terbaik.` : '';
    return { jenis: 'potong', rute: '#/potong', agen: ['kak-alur', 'mas-kreasi', 'mbak-suara', 'kak-potong', 'mbak-kata', 'pak-nilai'], jumlah, tema, balasan: `Siap! Bima Santoso memilih momen terbaik, Laras Wulandari menyelaraskan subtitle, Arjuna Hidayat memotong ke 9:16, Sekar Ayuningtyas menulis caption, dan Teguh Wibowo memeriksa hasilnya.${banyak}` };
  }
  return { jenis: 'tidak_jelas', rute: null, agen: ['kak-alur'], jumlah, tema, balasan: 'Maaf, saya belum paham. Coba: "potong podcast ini jadi 3 klip" atau "buat klip dari link YouTube".' };
}

module.exports = { arahkanPermintaan };
