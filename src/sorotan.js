// Pilih bagian terbaik video panjang untuk dijadikan beberapa klip pendek, tanpa mengunduh videonya.
// Sinyal: grafik "paling sering diputar ulang" YouTube (heatmap), kepadatan ucapan, pembuka yang memancing
// rasa penasaran, kalimat yang tuntas, serta menghindari intro/outro. Fungsi murni (mudah dites).

const normal = (k) => String(k).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}?!]/gu, '');

// Kata pemancing rasa penasaran di awal klip (Indonesia + Inggris).
const KAIT = new Set(['ternyata', 'rahasia', 'kenapa', 'mengapa', 'gimana', 'bagaimana', 'cara', 'tips', 'trik', 'jangan', 'wajib', 'harus', 'pertama', 'penting', 'masalahnya', 'sebenarnya', 'sebenernya', 'jujur', 'bayangin', 'bayangkan', 'siapa', 'why', 'how', 'secret', 'never', 'stop', 'imagine', 'actually', 'truth']);
// Kata penekanan/emosi di sepanjang klip.
const TEKAN = new Set(['banget', 'paling', 'gila', 'sumpah', 'parah', 'luar', 'biasa', 'keren', 'mantap', 'murah', 'mahal', 'gratis', 'hemat', 'terbaik', 'terburuk', 'beda', 'langsung', 'serius', 'wow', 'anjir', 'astaga', 'best', 'worst', 'crazy', 'amazing', 'insane', 'free']);
const SAPA = ['halo', 'hai', 'assalamualaikum', 'selamat', 'welcome', 'hello', 'hi', 'guys'];
const PENUTUP = ['subscribe', 'langganan', 'like', 'komen', 'komentar', 'lonceng', 'notifikasi', 'jumpa', 'video', 'channel', 'bye', 'dadah'];

const akhirKalimat = (w) => /[.!?…]["'”’)]*$/.test(String(w));
// Subtitle dengan kata sesedikit ini tidak cukup untuk menilai isi video.
const MIN_KATA = 10;

/** Rata-rata nilai heatmap (0..1) pada [a, b]. */
function panasRata(heat, a, b) {
  if (!heat || !heat.length) return null;
  let jumlah = 0;
  let panjang = 0;
  for (const h of heat) {
    const x = Math.max(a, h.a);
    const y = Math.min(b, h.b);
    if (y > x) { jumlah += h.v * (y - x); panjang += y - x; }
  }
  return panjang ? jumlah / panjang : 0;
}

/** Titik mulai calon: awal kalimat (setelah tanda baca akhir atau jeda ≥ 0,9 dtk). */
function awalKalimat(kata) {
  const idx = [];
  kata.forEach((k, i) => { if (i === 0 || akhirKalimat(kata[i - 1].w) || k.a - kata[i - 1].a >= 0.9) idx.push(i); });
  return idx;
}

/**
 * Nilai satu jendela [s, s+durasi]. kata = [{w, a}] waktu absolut, heat = [{a, b, v}] (v 0..1).
 * Mengembalikan { skor, alasan: [teks pendek], cuplikan }.
 */
function nilaiJendela({ kata, heat, s, durasi, durasiVideo }) {
  const e = s + durasi;
  const isi = kata ? kata.filter((k) => k.a >= s && k.a < e) : [];
  const alasan = [];
  let skor = 0;
  const panas = panasRata(heat, s, e);
  const rataPanas = heat && heat.length ? heat.reduce((t, h) => t + h.v, 0) / heat.length : 0;
  let nIsi = 0;
  let nKait = 0;
  let nTekan = 0;
  let nAkhir = 0;
  if (kata) {
    const laju = isi.length / durasi;
    const detikBersuara = new Set(isi.map((k) => Math.floor(k.a - s))).size / Math.ceil(durasi);
    nIsi = 0.5 * Math.min(1, laju / 2.2) + 0.5 * detikBersuara;
    const awal = isi.slice(0, 12).map((k) => normal(k.w));
    nKait = awal.some((w) => w.includes('?')) || awal.slice(0, 6).some((w) => KAIT.has(w.replace(/[?!]/g, ''))) ? 1 : awal.some((w) => KAIT.has(w.replace(/[?!]/g, ''))) ? 0.5 : 0;
    nTekan = Math.min(1, isi.filter((k) => TEKAN.has(normal(k.w).replace(/[?!]/g, '')) || /!/.test(k.w)).length / 4);
    nAkhir = isi.some((k) => akhirKalimat(k.w) && k.a >= e - 3.5) ? 1 : 0;
    if (nIsi >= 0.75) alasan.push('Padat ucapan');
    if (nKait === 1) alasan.push('Pembuka memancing rasa penasaran');
    if (nTekan >= 0.5) alasan.push('Banyak penekanan/emosi');
    if (nAkhir) alasan.push('Berakhir di ujung kalimat');
  }
  if (panas != null) {
    skor = 0.45 * panas + 0.25 * nIsi + 0.12 * nKait + 0.08 * nTekan + 0.1 * nAkhir;
    if (panas >= Math.max(0.5, rataPanas * 1.4)) alasan.unshift('Paling sering diputar ulang penonton');
  } else if (kata) {
    skor = 0.45 * nIsi + 0.2 * nKait + 0.15 * nTekan + 0.2 * nAkhir;
  }
  // Intro (sapaan/pembuka channel) dan outro (ajakan subscribe) jarang menarik sebagai klip.
  if (s < Math.max(8, durasiVideo * 0.03)) skor -= 0.15;
  if (isi.slice(0, 10).some((k) => SAPA.includes(normal(k.w)))) skor -= 0.15;
  if (e > durasiVideo - 15) skor -= 0.1;
  skor -= Math.min(0.3, 0.1 * isi.filter((k) => PENUTUP.includes(normal(k.w))).length);
  const cuplikan = isi.slice(0, 14).map((k) => k.w).join(' ');
  return { skor: +skor.toFixed(4), alasan, cuplikan };
}

/**
 * Pilih `jumlah` bagian berdurasi `durasi` dtk yang tidak saling tumpang tindih.
 * kata: [{w, a}] dari subtitle (boleh null), heat: heatmap YouTube (boleh null).
 * Hasil (urut skor tertinggi): [{ mulai, durasi, skor, alasan, cuplikan }].
 */
function pilihSorotan({ durasiVideo, durasi = 30, jumlah = 3, kata = null, heat = null }) {
  const D = Math.min(durasi, durasiVideo);
  if (D >= durasiVideo - 0.5) return [{ mulai: 0, durasi: +durasiVideo.toFixed(2), skor: 0, alasan: ['Seluruh video'], cuplikan: kata ? kata.slice(0, 14).map((k) => k.w).join(' ') : '' }];
  const adaKata = kata && kata.length >= MIN_KATA;
  const adaPanas = heat && heat.length;
  const batasMulai = durasiVideo - D;
  if (!adaKata && !adaPanas) {
    // Tanpa data apa pun: sebar merata di 10–90% video (hindari intro & outro).
    const n = Math.max(1, Math.min(jumlah, Math.floor(durasiVideo / D)));
    const awal = Math.min(batasMulai, durasiVideo * 0.1);
    const akhir = Math.max(awal, Math.min(batasMulai, durasiVideo * 0.9 - D));
    return Array.from({ length: n }, (_, i) => ({
      mulai: +(n === 1 ? (awal + akhir) / 2 : awal + ((akhir - awal) * i) / (n - 1)).toFixed(2),
      durasi: +D.toFixed(2), skor: 0, alasan: ['Dibagi merata (video tanpa subtitle & data penonton)'], cuplikan: '',
    }));
  }
  let calon = [];
  const awalBersih = new Set();
  if (adaKata) {
    // Mulai sedikit sebelum kata pertama agar suku kata awal tidak terpotong.
    calon = awalKalimat(kata).map((i) => Math.max(0, kata[i].a - 0.25));
    calon.forEach((t) => awalBersih.add(+Math.min(t, batasMulai).toFixed(2)));
    if (calon.length < jumlah * 4) for (let i = 0; i < kata.length; i += 8) calon.push(Math.max(0, kata[i].a - 0.25));
  }
  if (adaPanas) for (let t = 0; t <= batasMulai; t += 2) calon.push(t);
  calon = [...new Set(calon.map((t) => +Math.min(t, batasMulai).toFixed(2)))];
  // Klip yang dimulai di awal kalimat lebih enak ditonton daripada yang mulai di tengah kalimat.
  const dinilai = calon.map((s) => {
    const n = nilaiJendela({ kata: adaKata ? kata : null, heat: adaPanas ? heat : null, s, durasi: D, durasiVideo });
    return { mulai: s, durasi: +D.toFixed(2), ...n, skor: +(n.skor + (awalBersih.has(s) ? 0.06 : 0)).toFixed(4) };
  }).sort((x, y) => y.skor - x.skor || x.mulai - y.mulai);
  const terpilih = [];
  const jarak = 2;
  for (const c of dinilai) {
    if (terpilih.length >= jumlah) break;
    if (terpilih.every((t) => c.mulai >= t.mulai + t.durasi + jarak || c.mulai + c.durasi + jarak <= t.mulai)) terpilih.push(c);
  }
  return terpilih;
}

module.exports = { pilihSorotan, nilaiJendela, awalKalimat, panasRata, MIN_KATA };
