// Template video teks animasi (Mode 2). Pengguna hanya mengisi data; teks tetap
// di template sengaja netral agar tidak menambah klaim yang tidak ada di data.
const path = require('path');
const ff = require('./ffmpeg');
const musik = require('./musik');
const { RENDER_W: W, RENDER_H: H, FPS } = require('./config');
const kp = require('./agents/kakPotong');
const efek = require('./efek');
const { bungkus } = require('./agents/mbakSuara');
const { rupiah, kalimat } = require('./agents/masKreasi');

const F = (key, label, tipe = 'teks', wajib = false, contoh = '') => ({ key, label, tipe, wajib, contoh });

function tanggalId(s) {
  const d = new Date(`${s}T00:00:00`);
  if (Number.isNaN(d.getTime())) return s;
  return d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

function sisaHari(s, hariIni = new Date()) {
  const target = new Date(`${s}T00:00:00`);
  const a = new Date(hariIni.getFullYear(), hariIni.getMonth(), hariIni.getDate());
  return Math.round((target - a) / 86400000);
}

const baris = (x) => String(x || '').split(/\n+/).map((s) => s.trim()).filter(Boolean);

// Setiap kartu: {isi:[{t, s, c, f, maks, angka?}], kata} — durasi dihitung dari jumlah kata.
const TEMPLATE = {
  promo: {
    nama: 'Promo Produk',
    deskripsi: 'Kenalkan produk dengan nama, deskripsi singkat, harga, dan cara pesan.',
    warna: ['#FF7A59', '#7B2CBF'], aksen: '#FFE066', suasana: 'ceria',
    field: [F('nama', 'Nama produk', 'teks', true, 'Klepon Bu Sari'), F('deskripsi', 'Deskripsi singkat', 'area', false, 'Klepon kenyal isi gula merah cair.'),
      F('harga', 'Harga (Rp)', 'angka', false, '25000'), F('cara_pesan', 'Cara pesan', 'teks', true, 'WA 0812-0000-0000')],
    kartu: (d, A) => [
      { isi: [{ t: 'PROMO', s: 40, c: A }, { t: d.nama, s: 74, maks: 14 }] },
      ...kalimat(d.deskripsi).slice(0, 2).map((k) => ({ isi: [{ t: k, s: 46, maks: 20 }] })),
      Number(d.harga) > 0 ? { isi: [{ t: 'Harga', s: 38, c: A }, { t: rupiah(d.harga), s: 88 }] } : null,
      { isi: [{ t: 'Pesan sekarang', s: 56, c: A }, { t: d.cara_pesan, s: 42, maks: 22 }] },
    ],
  },
  diskon: {
    nama: 'Diskon',
    deskripsi: 'Tampilkan harga awal, harga promo, persentase potongan, dan periode promo.',
    warna: ['#E63946', '#F77F00'], aksen: '#FFFFFF', suasana: 'energik',
    field: [F('nama', 'Nama produk', 'teks', true, 'Sarung Tenun Sengkang'), F('harga_awal', 'Harga awal (Rp)', 'angka', true, '350000'),
      F('harga', 'Harga promo (Rp)', 'angka', true, '299000'), F('periode_promo', 'Periode promo', 'teks', false, '1–7 April'), F('cara_pesan', 'Cara pesan', 'teks', false, 'DM Instagram @tenun.contoh')],
    validasi: (d) => (Number(d.harga_awal) > Number(d.harga) && Number(d.harga) > 0 ? null : 'Harga awal harus lebih besar dari harga promo'),
    kartu: (d, A) => {
      const persen = Math.round(((d.harga_awal - d.harga) / d.harga_awal) * 100);
      return [
        { isi: [{ t: 'DISKON', s: 64, c: A }, { t: `${persen}%`, s: 170 }] },
        { isi: [{ t: d.nama, s: 58, maks: 16 }] },
        { isi: [{ t: `Dari ${rupiah(d.harga_awal)}`, s: 44, c: '#FFE3E0' }, { t: `Jadi ${rupiah(d.harga)}`, s: 72 }] },
        d.periode_promo ? { isi: [{ t: 'Berlaku', s: 38, c: '#FFE3E0' }, { t: d.periode_promo, s: 56, maks: 18 }] } : null,
        d.cara_pesan ? { isi: [{ t: 'Pesan sekarang', s: 54 }, { t: d.cara_pesan, s: 40, maks: 22 }] } : null,
      ];
    },
  },
  hitung_mundur: {
    nama: 'Hitung Mundur',
    deskripsi: 'Hitung mundur menuju tanggal acara atau peluncuran (angka bergerak).',
    warna: ['#0B132B', '#3A506B'], aksen: '#5BC0BE', suasana: 'energik',
    field: [F('acara', 'Nama acara', 'teks', true, 'Pembukaan Toko Baru'), F('tanggal', 'Tanggal acara', 'tanggal', true, '2025-12-31'),
      F('nama', 'Nama toko/produk', 'teks', false, 'Pinisi Craft'), F('cara_pesan', 'Info/cara pesan', 'teks', false, 'Cek profil kami')],
    validasi: (d) => (Number.isNaN(new Date(`${d.tanggal}T00:00:00`).getTime()) ? 'Tanggal tidak valid' : sisaHari(d.tanggal) < 0 ? 'Tanggal acara sudah lewat' : null),
    kartu: (d, A) => {
      const n = sisaHari(d.tanggal);
      const mulaiDari = n + 9;
      return [
        { isi: [{ t: d.nama || 'Hitung mundur', s: 44, c: A, maks: 20 }, { t: d.acara, s: 64, maks: 16 }] },
        n === 0
          ? { isi: [{ t: 'HARI INI!', s: 120, c: A }] }
          : { isi: [{ t: `%{eif:max(${n},${mulaiDari}-floor((t-{A})*8)):d}`, s: 220, c: A, angka: true }, { t: 'HARI LAGI', s: 64 }], kata: 7 },
        { isi: [{ t: tanggalId(d.tanggal), s: 44, maks: 22 }] },
        d.cara_pesan ? { isi: [{ t: d.cara_pesan, s: 46, maks: 20 }] } : null,
      ];
    },
  },
  testimoni: {
    nama: 'Testimoni',
    deskripsi: 'Kutipan testimoni asli pelanggan (wajib ada izin pemberi testimoni).',
    warna: ['#2D6A4F', '#95D5B2'], aksen: '#FFE8A3', suasana: 'tenang',
    field: [F('nama', 'Nama produk', 'teks', true, 'Klepon Bu Sari'), F('testimoni_teks', 'Teks testimoni (asli)', 'area', true, 'Kleponnya lembut, gula merahnya pas.'),
      F('testimoni_nama', 'Nama pemberi testimoni', 'teks', true, 'Ibu Rina'), F('izin_testimoni', 'Pemberi testimoni sudah mengizinkan', 'centang', true, 'true'), F('cara_pesan', 'Cara pesan', 'teks', false, 'WA 0812-0000-0000')],
    validasi: (d) => (d.izin_testimoni === true || d.izin_testimoni === 'true' || d.izin_testimoni === 'on' ? null : 'Testimoni wajib sudah diizinkan pemberinya'),
    kartu: (d, A) => [
      { isi: [{ t: 'Kata pelanggan', s: 46, c: A }, { t: d.nama, s: 60, maks: 16 }] },
      { isi: [{ t: `"${d.testimoni_teks}"`, s: 44, maks: 22, f: kp.FONT_SEMI }, { t: `— ${d.testimoni_nama}`, s: 38, c: A }], kata: Math.max(6, String(d.testimoni_teks).split(/\s+/).length) },
      d.cara_pesan ? { isi: [{ t: 'Pesan sekarang', s: 54, c: A }, { t: d.cara_pesan, s: 40, maks: 22 }] } : null,
    ],
  },
  cara_pesan: {
    nama: 'Cara Pesan',
    deskripsi: 'Langkah-langkah memesan (1–5 langkah), satu langkah per kartu.',
    warna: ['#3A0CA3', '#4CC9F0'], aksen: '#F9F871', suasana: 'ceria',
    field: [F('nama', 'Nama toko/produk', 'teks', true, 'Tenun Sengkang'), F('langkah', 'Langkah (satu per baris)', 'area', true, 'Pilih motif\nKirim pesan WA\nTransfer\nPesanan dikirim'),
      F('kontak', 'Kontak', 'teks', true, 'WA 0812-0000-0000')],
    validasi: (d) => (baris(d.langkah).length >= 1 && baris(d.langkah).length <= 5 ? null : 'Isi 1 sampai 5 langkah'),
    kartu: (d, A) => [
      { isi: [{ t: 'Cara pesan', s: 50, c: A }, { t: d.nama, s: 64, maks: 16 }] },
      ...baris(d.langkah).map((l, i) => ({ isi: [{ t: String(i + 1), s: 150, c: A }, { t: l, s: 50, maks: 18 }] })),
      { isi: [{ t: 'Hubungi', s: 44, c: A }, { t: d.kontak, s: 50, maks: 20 }] },
    ],
  },
  pengumuman: {
    nama: 'Pengumuman',
    deskripsi: 'Info toko: libur, jam buka, produk baru, dan sebagainya.',
    warna: ['#264653', '#2A9D8F'], aksen: '#E9C46A', suasana: 'tenang',
    field: [F('judul', 'Judul', 'teks', true, 'Toko Libur'), F('isi', 'Isi pengumuman', 'area', true, 'Toko libur tanggal 10–12 April. Pesanan diproses kembali tanggal 13 April.'),
      F('tanggal', 'Tanggal (opsional)', 'tanggal', false, ''), F('nama', 'Nama toko', 'teks', false, 'Klepon Bu Sari')],
    kartu: (d, A) => [
      { isi: [{ t: 'PENGUMUMAN', s: 50, c: A }, { t: d.judul, s: 70, maks: 14 }] },
      ...kalimat(d.isi).slice(0, 4).map((k) => ({ isi: [{ t: k, s: 44, maks: 22 }] })),
      d.tanggal ? { isi: [{ t: tanggalId(d.tanggal), s: 44, maks: 22 }] } : null,
      d.nama ? { isi: [{ t: d.nama, s: 54, c: A, maks: 18 }] } : null,
    ],
  },
};

function daftar() {
  const nanti = new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10);
  return Object.entries(TEMPLATE).map(([id, t]) => ({ id, nama: t.nama, deskripsi: t.deskripsi, field: t.field.map((f) => (f.tipe === 'tanggal' ? { ...f, contoh: nanti } : f)), warna: t.warna, suasana: t.suasana }));
}

function validasi(jenis, data) {
  const t = TEMPLATE[jenis];
  if (!t) return ['Template tidak dikenal'];
  const galat = [];
  for (const f of t.field) {
    const v = data[f.key];
    if (f.wajib && (v == null || String(v).trim() === '' || v === false)) galat.push(`${f.label} wajib diisi`);
  }
  if (!galat.length && t.validasi) {
    const g = t.validasi(data);
    if (g) galat.push(g);
  }
  return galat;
}

// Ubah data template ke bentuk "produk" agar bisa diperiksa Teguh Wibowo (aturan klaim).
function sebagaiProduk(jenis, d) {
  return {
    nama: d.nama || d.judul || d.acara, harga: d.harga, harga_awal: d.harga_awal, periode_promo: d.periode_promo,
    deskripsi: [d.deskripsi, d.isi, d.acara, d.judul, d.tanggal, d.tanggal ? tanggalId(d.tanggal) : ''].filter(Boolean).join('. '),
    cara_pesan: d.cara_pesan || d.kontak, langkah: baris(d.langkah),
    testimoni: d.testimoni_teks ? { teks: d.testimoni_teks, nama: d.testimoni_nama, izin: true } : null,
    info_tambahan: jenis === 'hitung_mundur' ? `${Math.max(0, sisaHari(d.tanggal))} hari lagi` : '',
  };
}

/** Rencana kartu + waktu (dipakai untuk pratinjau di UI dan untuk render). */
function rencana(jenis, data, aksen) {
  const t = TEMPLATE[jenis];
  const kartu = t.kartu(data, aksen || t.aksen).filter(Boolean);
  let mulai = 0;
  return kartu.map((k, i) => {
    const kata = k.kata || k.isi.reduce((s, x) => s + String(x.t).split(/\s+/).length, 0);
    const durasi = Math.round(Math.min(5, Math.max(2.4, 1.2 + kata * 0.33)) * 100) / 100;
    const r = { no: i + 1, mulai, durasi, isi: k.isi };
    mulai = Math.round((mulai + durasi) * 100) / 100;
    return r;
  });
}

function teksRencana(r) {
  return r.map((k) => k.isi.filter((x) => !x.angka).map((x) => x.t).join(' ')).join(' \n ');
}

/** buat_video_template(jenis, data). merek: hasil merek.untukRender() atau null. sinematik: tambah efek sinematik (bawaan aktif). */
async function render({ jenis, data, dir, out, contoh = false, merek = null, sinematik = true, onProgress }) {
  const t = TEMPLATE[jenis];
  const p = merek && merek.palet;
  const kartu = rencana(jenis, data, p ? p.aksen : null);
  const D = kartu.reduce((s, k) => s + k.durasi, 0);
  const sin = sinematik ? efek.rencanaTemplate(kartu, t.suasana) : null;
  kp.salinFont(dir, merek);
  const fB = merek ? merek.font.bold : kp.FONT_BOLD;
  const fS = merek ? merek.font.semi : kp.FONT_SEMI;
  const tx = kp.pembuatTeks(dir);
  for (const k of kartu) {
    const a = k.mulai + (k.no === 1 ? 0.1 : 0.15);
    const b = k.mulai + k.durasi - 0.05;
    // Teks pop: elemen terbesar di tiap kartu (judul/angka/harga) muncul membesar-memantul.
    const utama = sin && sin.pop ? k.isi.reduce((m, x) => (x.s > m.s ? x : m), k.isi[0]) : null;
    const blok = k.isi.map((x) => {
      const lines = x.angka ? [x.t.replace('{A}', a.toFixed(2))] : bungkus(x.t, x.maks || 24);
      return { x, lines, h: kp.px(x.s * 1.3) };
    });
    const gap = kp.px(22);
    const total = blok.reduce((s, bl) => s + bl.lines.length * bl.h, 0) + gap * (blok.length - 1);
    let y = Math.round(H * 0.47 - total / 2);
    blok.forEach((bl, j) => {
      bl.lines.forEach((l, li) => {
        tx.baris(l, { y, a: a + j * 0.18 + li * 0.06, b, size: bl.x.s, font: bl.x.f === kp.FONT_SEMI ? fS : bl.x.f || fB, color: bl.x.c || '#FFFFFF', box: null, slide: 26, bayangan: true, ekspansi: !!bl.x.angka, pop: bl.x === utama });
        y += bl.h;
      });
      y += gap;
    });
  }
  if (contoh) tx.baris('DATA CONTOH', { y: kp.px(24), x: String(kp.px(24)), a: 0, b: D + 1, size: 20, font: kp.FONT_SEMI, box: '#C2414B', boxA: 0.9, border: 8, slide: 0, alphaTetap: true });
  // Merek di dalam bingkai putih (inset 40px) agar tidak menabrak garis bingkai & bilah progres.
  const zona = await kp.lapisanMerek(merek, tx, { durasi: D, samping: kp.px(64), bawah: kp.px(64) });

  const [c0, c1] = (p ? p.latar : t.warna).map((c) => '0x' + c.replace('#', ''));
  const lagu = musik.pilih(t.suasana);
  const fileMusik = await musik.render(lagu, D);
  const args = [
    '-f', 'lavfi', '-i', `gradients=s=${W}x${H}:c0=${c0}:c1=${c1}:nb_colors=2:speed=0.012:rate=${FPS}:duration=${D.toFixed(2)}`,
    '-f', 'lavfi', '-i', `color=c=white:s=${W}x${kp.px(10)}:r=${FPS}:d=${D.toFixed(2)}`,
    '-i', fileMusik,
  ];
  const fc = [];
  let logoIdx = null;
  let idx = 3;
  if (zona && zona.logo) {
    args.push('-i', zona.logo.file);
    logoIdx = idx;
    idx += 1;
  }
  let dasar = '[0:v]';
  if (sin) {
    idx = await efek.lapisanSinematik({ sin, dir, durasi: D, args, fc, idx });
    dasar = '[sin]';
  }
  fc.push(`${dasar}drawbox=x=${kp.px(40)}:y=${kp.px(40)}:w=iw-${kp.px(80)}:h=ih-${kp.px(80)}:color=white@0.18:t=${kp.px(3)},${tx.filter.join(',')}[bg]`);
  if (logoIdx != null) {
    fc.push(`[bg][1:v]overlay=x='-W+W*t/${D.toFixed(2)}':y=H-h:shortest=1[bar]`, ...kp.filterLogo(zona.logo, logoIdx, 'bar', 'vout', ',format=yuv420p'));
  } else {
    fc.push(`[bg][1:v]overlay=x='-W+W*t/${D.toFixed(2)}':y=H-h:shortest=1,format=yuv420p[vout]`);
  }
  fc.push(`[2:a]atrim=0:${D.toFixed(2)},volume=0.8,afade=t=out:st=${Math.max(0, D - 1.2).toFixed(2)}:d=1.2[aout]`);
  require('fs').writeFileSync(path.join(dir, 'filter.txt'), fc.join(';\n'), 'utf8');
  args.push('-filter_complex_script', 'filter.txt', '-map', '[vout]', '-map', '[aout]', ...kp.ENC, '-c:a', 'aac', '-b:a', '160k', '-t', D.toFixed(2), '-movflags', '+faststart', out);
  await ff.run(args, { cwd: dir, onProgress, total: D });
  return { file: out, durasi: D, kartu, musik: lagu, sinematik: sin };
}

module.exports = { TEMPLATE, daftar, validasi, rencana, render, sebagaiProduk, teksRencana, sisaHari, tanggalId };
