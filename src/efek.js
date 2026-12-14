// Efek video yang membuat hasil lebih menarik: intro/outro merek, subtitle karaoke, stiker promo, dan tampilan sinematik.
// Semuanya lapisan di atas video (durasi video tidak berubah).
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const { RENDER_W: W, RENDER_H: H, FPS, ASSETS_DIR } = require('./config');

const S = W / 720;
const px = (n) => Math.round(n * S);

// ---------- Pengukur lebar teks (TTF: cmap format 4 + hmtx) ----------
const fontCache = new Map();
function muatFont(file) {
  if (fontCache.has(file)) return fontCache.get(file);
  const b = fs.readFileSync(file);
  const tab = {};
  for (let i = 0; i < b.readUInt16BE(4); i++) {
    const o = 12 + 16 * i;
    tab[b.toString('latin1', o, o + 4)] = b.readUInt32BE(o + 8);
  }
  const upem = b.readUInt16BE(tab.head + 18);
  const asc = b.readInt16BE(tab.hhea + 4);
  const desc = b.readInt16BE(tab.hhea + 6);
  const nH = b.readUInt16BE(tab.hhea + 34);
  let sub = null;
  for (let i = 0; i < b.readUInt16BE(tab.cmap + 2); i++) {
    const o = tab.cmap + 4 + 8 * i;
    const pid = b.readUInt16BE(o);
    const eid = b.readUInt16BE(o + 2);
    const off = tab.cmap + b.readUInt32BE(o + 4);
    if (((pid === 3 && eid === 1) || pid === 0) && b.readUInt16BE(off) === 4) { sub = off; break; }
  }
  const seg2 = sub ? b.readUInt16BE(sub + 6) : 0;
  const endO = sub + 14;
  const startO = endO + seg2 + 2;
  const deltaO = startO + seg2;
  const roO = deltaO + seg2;
  function glyph(cp) {
    if (!sub || cp > 0xffff) return 0;
    for (let i = 0; i < seg2; i += 2) {
      if (cp > b.readUInt16BE(endO + i)) continue;
      const start = b.readUInt16BE(startO + i);
      if (cp < start) return 0;
      const delta = b.readInt16BE(deltaO + i);
      const ro = b.readUInt16BE(roO + i);
      if (!ro) return (cp + delta) & 0xffff;
      const g = b.readUInt16BE(roO + i + ro + 2 * (cp - start));
      return g ? (g + delta) & 0xffff : 0;
    }
    return 0;
  }
  const adv = (g) => b.readUInt16BE(tab.hmtx + 4 * Math.min(g, nH - 1));
  // tinggi = ascent − descent per 1 px ukuran font (tinggi kotak drawtext dengan y_align=font).
  const f = { upem, tinggi: (asc - desc) / upem, lebar: (teks, size) => [...String(teks)].reduce((s, ch) => s + adv(glyph(ch.codePointAt(0))), 0) * size / upem };
  fontCache.set(file, f);
  return f;
}
const fileFont = (nama) => path.join(ASSETS_DIR, 'fonts', nama);
/** Lebar teks dalam piksel untuk font (nama berkas di assets/fonts) dan ukuran piksel. */
const ukurTeks = (teks, font, size) => muatFont(fileFont(font)).lebar(teks, size);
/** Tinggi baris font (ascent − descent) dalam piksel untuk ukuran tertentu. */
const tinggiFont = (font, size) => muatFont(fileFont(font)).tinggi * size;

// ---------- Subtitle karaoke ----------
/**
 * Tiap kata digambar terpisah; kata yang sedang diucapkan diberi kotak warna merek.
 * Waktu tiap kata sebanding panjangnya di dalam rentang cue.
 * tx = pembuatTeks(), y = baris pertama, g = {kotak, teksKotak}.
 */
function subtitleKaraoke(tx, cues, { y, font, g, size = 38, tinggiBaris = 58 }) {
  const maksLebar = W - px(56);
  for (const c of cues) {
    const baris = String(c.teks).split('\n').map((l) => l.split(/\s+/).filter(Boolean)).filter((l) => l.length);
    const semua = baris.flat();
    const bobot = semua.reduce((s, k) => s + k.length + 1, 0) || 1;
    const durasi = Math.max(0.1, c.selesai - c.mulai);
    let t = c.mulai;
    let n = 0;
    baris.forEach((kata, bi) => {
      let fs_ = px(size);
      const spasi = () => ukurTeks(' ', font, fs_);
      const total = () => kata.reduce((s, k) => s + ukurTeks(k, font, fs_), 0) + spasi() * (kata.length - 1);
      if (total() > maksLebar) fs_ = Math.floor((fs_ * maksLebar) / total());
      let x = (W - total()) / 2;
      const yb = y + bi * px(tinggiBaris);
      for (const k of kata) {
        const a = t;
        const b = n === semua.length - 1 ? c.selesai : t + (durasi * (k.length + 1)) / bobot;
        const umum = { y: yb, x: String(Math.round(x)), size: fs_ / S, font, slide: 0, yAlign: 'font' };
        tx.baris(k, { ...umum, a: c.mulai, b: c.selesai, color: '#FFFFFF', box: null, fade: 0.08, garis: px(4), bayangan: true });
        tx.baris(k, { ...umum, a, b: Math.min(b, c.selesai), color: g.teksKotak, box: g.kotak, boxA: 1, border: `${px(4)}|${px(8)}`, alphaTetap: true });
        x += ukurTeks(k, font, fs_) + spasi();
        t = b;
        n += 1;
      }
    });
  }
}

// ---------- Subtitle gaya reel ----------
// Gaya reel/TikTok: potongan pendek satu baris, huruf tebal putih bergaris hitam tanpa kotak,
// kata yang sedang diucapkan disorot kotak bulat berwarna.
const UKURAN_REEL = 38;
const MAKS_KATA_REEL = 4;
const jarakReel = (font, fs_) => ukurTeks(' ', font, fs_) + px(8);
const lebarReel = (kata, font, fs_) => kata.reduce((s, k) => s + ukurTeks(k, font, fs_), 0) + jarakReel(font, fs_) * (kata.length - 1);

/**
 * Pecah cue subtitle menjadi potongan reel: ≤ maksKata kata, muat satu baris, dibagi seimbang
 * (tanpa kata yatim, angka tetap bersama satuannya). Waktu sebanding panjang teks di dalam cue.
 * Mengembalikan [{mulai, selesai, kata: [...]}].
 */
function pecahReel(cues, { font, size = UKURAN_REEL, maksLebar = W - 2 * px(48), maksKata = MAKS_KATA_REEL } = {}) {
  const { bagiRata } = require('./agents/mbakSuara');
  const fs_ = px(size);
  const ukur = (t) => lebarReel(t.split(' '), font, fs_);
  const hasil = [];
  for (const c of cues) {
    const kata = String(c.teks).split(/\s+/).filter(Boolean);
    if (!kata.length) continue;
    let grup = [];
    for (let n = Math.ceil(kata.length / maksKata); n <= kata.length; n++) {
      grup = bagiRata(kata, n, ukur, px(30));
      if (grup.every((g) => ukur(g) <= maksLebar && g.split(' ').length <= maksKata)) break;
    }
    const total = grup.reduce((s, g) => s + g.length + 1, 0);
    // Cue hasil sinkron.susunCues membawa waktu tiap kata: potongan mulai tepat saat kata pertamanya diucapkan.
    const waktu = Array.isArray(c.kata) && c.kata.length === kata.length ? c.kata.map((k) => k.a) : null;
    let t = c.mulai;
    let n = 0;
    grup.forEach((g, i) => {
      const jml = g.split(' ').length;
      let b = i === grup.length - 1 ? c.selesai : t + ((c.selesai - c.mulai) * (g.length + 1)) / total;
      if (waktu) {
        t = Math.max(t, waktu[n]);
        if (i < grup.length - 1) b = waktu[n + jml];
      }
      hasil.push({ mulai: +t.toFixed(3), selesai: +b.toFixed(3), kata: g.split(' '), ...(waktu ? { waktu: waktu.slice(n, n + jml).map((x) => +Math.max(x, t).toFixed(3)) } : {}) });
      t = b;
      n += jml;
    });
  }
  return hasil;
}

/**
 * Gambar subtitle reel. Teks memakai drawtext (tx = pembuatTeks()); kotak sorot bulat digambar sebagai
 * deret PNG transparan yang diputar lewat satu input concat (ditaruh di bawah teks oleh rangkaiVideo).
 * y = batas atas baris. Mengembalikan {daftar, y} atau null bila tidak ada potongan.
 */
async function subtitleReel(tx, potongan, { y, font, dir, durasi, size = UKURAN_REEL, sorot = '#22C55E', teksSorot = '#FFFFFF', maksLebar = W - 2 * px(48) }) {
  if (!potongan.length) return null;
  const fsDasar = px(size);
  const tinggi = Math.ceil(tinggiFont(font, fsDasar));
  const padV = px(2);
  const padH = px(10);
  const hS = Math.ceil((tinggi + 2 * padV) / 2) * 2;
  const kosong = 'sorot_kosong.png';
  await sharp({ create: { width: W, height: hS, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).png().toFile(path.join(dir, kosong));
  const daftar = [];
  let t = 0;
  const jeda = (sampai) => { if (sampai - t > 0.001) daftar.push([kosong, sampai - t]); t = Math.max(t, sampai); };
  for (const [i, c] of potongan.entries()) {
    let fs_ = fsDasar;
    if (lebarReel(c.kata, font, fs_) > maksLebar) fs_ = Math.floor((fs_ * maksLebar) / lebarReel(c.kata, font, fs_));
    const tC = Math.ceil(tinggiFont(font, fs_));
    const yT = y + Math.round((tinggi - tC) / 2);
    const jarak = jarakReel(font, fs_);
    let x = (W - lebarReel(c.kata, font, fs_)) / 2;
    const bobot = c.kata.reduce((s, k) => s + k.length + 1, 0);
    let tk = c.mulai;
    jeda(c.mulai);
    for (const [j, k] of c.kata.entries()) {
      const lw = ukurTeks(k, font, fs_);
      const a = c.waktu ? Math.max(tk, c.waktu[j]) : tk;
      const b = j === c.kata.length - 1 ? c.selesai : c.waktu ? Math.max(a, c.waktu[j + 1]) : tk + ((c.selesai - c.mulai) * (k.length + 1)) / bobot;
      jeda(a);
      const umum = { y: yT, x: String(Math.round(x)), size: fs_ / S, font, slide: 0, yAlign: 'font' };
      tx.baris(k, { ...umum, a: c.mulai, b: c.selesai, color: '#FFFFFF', box: null, fade: 0.05, garis: px(5), bayangan: true });
      if (teksSorot.toUpperCase() !== '#FFFFFF') tx.baris(k, { ...umum, a, b, color: teksSorot, box: null, alphaTetap: true });
      const nama = `sorot_${i}_${j}.png`;
      const kw = Math.round(lw + 2 * padH);
      const kh = tC + 2 * padV;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${hS}"><rect x="${Math.round(x - padH)}" y="${yT - y}" width="${kw}" height="${kh}" rx="${px(14)}" fill="${sorot}"/></svg>`;
      await sharp(Buffer.from(svg)).png().toFile(path.join(dir, nama));
      daftar.push([nama, b - a]);
      t = b;
      x += lw + jarak;
      tk = b;
    }
  }
  jeda(durasi + 1);
  daftar.push([kosong, 1]);
  const isi = daftar.map(([f, d]) => `file '${f}'\nduration ${d.toFixed(3)}`).join('\n') + `\nfile '${kosong}'\n`;
  fs.writeFileSync(path.join(dir, 'sorot.txt'), isi, 'utf8');
  return { daftar: 'sorot.txt', y: y - padV };
}

// ---------- Subtitle gaya estetik ----------
// Gaya lirik/estetik: kata-kata awal italic serif kecil, kata terakhir besar & tebal tepat di bawahnya.
// Huruf kecil, putih dengan bayangan lembut, di tengah layar. Kedua font berlisensi SIL OFL.
const ESTETIK = { kecil: 'DMSerifDisplay-Italic.ttf', besar: 'Inter-Bold.ttf', ukuranKecil: 30, ukuranBesar: 44, maksKata: 3 };
const rapikanEstetik = (k) => k.toLowerCase().replace(/^["'“‘(]+|[.,;:)"'”’]+$/g, '');

/**
 * Pecah cue menjadi potongan estetik (≤ maksKata kata): {mulai, selesai, atas: [kata...], besar: 'kata', waktu?: [detik per kata]}.
 * Kata besar = kata terakhir; kata sangat pendek ("ya", "di") ikut membawa kata sebelumnya.
 */
function pecahEstetik(cues, { maksKata = ESTETIK.maksKata } = {}) {
  return pecahReel(cues, { font: ESTETIK.kecil, size: ESTETIK.ukuranKecil, maksKata }).map((c) => {
    const isi = c.kata.map((k, i) => [rapikanEstetik(k), c.waktu ? c.waktu[i] : null]).filter(([k]) => k);
    if (!isi.length) return null;
    const kata = isi.map(([k]) => k);
    const nBesar = kata.length >= 2 && kata[kata.length - 1].length <= 2 ? 2 : 1;
    return { mulai: c.mulai, selesai: c.selesai, atas: kata.slice(0, -nBesar), besar: kata.slice(-nBesar).join(' '), ...(c.waktu ? { waktu: isi.map(([, t]) => t) } : {}) };
  }).filter(Boolean);
}

// Palet aksen pastel (terbaca di atas video berkat bayangan). Satu palet dipilih per video.
const PALET_ESTETIK = [['#FFD166', '#FF9F68'], ['#FF8FB1', '#B8A4FF'], ['#7EE8C8', '#8EC5FF'], ['#FFB4A2', '#FFE08A']];
const VARIASI_ESTETIK = ['klasik', 'terbalik', 'sebaris', 'serif'];
const hashTeks = (s) => [...String(s)].reduce((h, ch) => (Math.imul(h, 31) + ch.codePointAt(0)) >>> 0, 7);
const terangnya = (hex) => {
  const n = parseInt(String(hex).slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
};

/**
 * Beri tiap potongan variasi tata letak dan warna kata besar agar subtitle tidak monoton.
 * Variasi tidak pernah sama dua kali berturut-turut; warna berputar [aksen1, putih, aksen2].
 * Deterministik (dari isi teks). aksen = warna merek: dipakai bila cukup terang agar tetap terbaca.
 */
function rencanaEstetik(potongan, { aksen = null } = {}) {
  const [a1, a2] = PALET_ESTETIK[hashTeks(potongan.map((c) => `${c.atas.join(' ')} ${c.besar}`).join('|')) % PALET_ESTETIK.length];
  const warnaMerek = aksen && /^#[0-9a-f]{6}$/i.test(aksen) && terangnya(aksen) >= 0.45 ? aksen : null;
  const putaran = [warnaMerek || a1, '#FFFFFF', warnaMerek ? a1 : a2];
  let sebelum = null;
  return potongan.map((c, i) => {
    const nKata = c.atas.length + c.besar.split(' ').length;
    const boleh = VARIASI_ESTETIK.filter((v) => v !== sebelum && (v === 'klasik' || v === 'serif' || (nKata >= 2 && (v !== 'sebaris' || c.atas.length))));
    const variasi = boleh[hashTeks(`${c.besar}#${i}`) % boleh.length];
    sebelum = variasi;
    return { ...c, variasi, warna: putaran[i % putaran.length] };
  });
}

/**
 * Gambar subtitle estetik (potongan dari pecahEstetik, opsional diperkaya rencanaEstetik).
 * y = garis dasar (baseline) baris utama di tengah layar. Teks kecil selalu putih; kata besar memakai `warna`.
 *  - klasik  : italic serif kecil di atas, kata besar Inter Bold di bawah.
 *  - terbalik: kata pertama besar di atas, sisa kata italic kecil di bawah (urutan baca tetap).
 *  - sebaris : italic serif + kata tebal berwarna dalam satu baris.
 *  - serif   : label kapital kecil di atas, kata besar italic serif di bawah.
 */
function subtitleEstetik(tx, potongan, { y = Math.round(H * 0.58), maksLebar = W - 2 * px(48) } = {}) {
  const { kecil: SERIF, besar: TEBAL } = ESTETIK;
  const muat = (teks, font, size) => {
    const l = ukurTeks(teks, font, size);
    return l > maksLebar ? Math.floor((size * maksLebar) / l) : size;
  };
  for (const c of potongan) {
    const umum = { b: c.selesai, box: null, yAlign: 'baseline', bayangan: 0.5, fade: 0.12 };
    const tunda = (n = 1) => +(c.mulai + Math.min(0.15 * n, (c.selesai - c.mulai) * 0.2 * n)).toFixed(3);
    // Waktu ucapan kata ke-i (dari sinkron suara); tanpa data waktu, kata berikutnya menyusul sesaat kemudian.
    const saat = (i) => (c.waktu && c.waktu[i] != null ? +Math.min(Math.max(c.waktu[i], c.mulai), c.selesai - 0.1).toFixed(3) : tunda());
    const tulis = (teks, font, size, opsi) => tx.baris(teks, { ...umum, size: size / S, font, color: '#FFFFFF', ...opsi });
    const aksen = c.warna || '#FFFFFF';
    const atas = c.atas.join(' ');
    let variasi = c.variasi || 'klasik';

    if (variasi === 'sebaris') {
      const fsS = px(42);
      const fsT = px(46);
      const spasi = ukurTeks(' ', SERIF, fsS);
      const total = ukurTeks(atas, SERIF, fsS) + spasi + ukurTeks(c.besar, TEBAL, fsT);
      const skala = Math.min(1, maksLebar / total);
      if (skala >= 0.7) {
        const x0 = Math.round((W - total * skala) / 2);
        const x1 = Math.round(x0 + (ukurTeks(atas, SERIF, fsS) + spasi) * skala);
        tulis(atas, SERIF, Math.floor(fsS * skala), { y, x: String(x0), a: c.mulai, slide: 8 });
        tulis(c.besar, TEBAL, Math.floor(fsT * skala), { y, x: String(x1), a: saat(c.atas.length), slide: 8, color: aksen });
        continue;
      }
      variasi = 'klasik';
    }
    if (variasi === 'terbalik') {
      const kata = [...c.atas, ...c.besar.split(' ')];
      const nDepan = kata.length >= 3 && kata[0].length <= 2 ? 2 : 1;
      const depan = kata.slice(0, nDepan).join(' ');
      const sisa = kata.slice(nDepan).join(' ');
      const fsB = muat(depan, TEBAL, px(ESTETIK.ukuranBesar));
      const fsK = muat(sisa, SERIF, px(ESTETIK.ukuranKecil));
      const yB = y - Math.round(fsK * 0.55);
      tulis(depan, TEBAL, fsB, { y: yB, a: c.mulai, slide: 0, pop: true, color: aksen });
      if (sisa) tulis(sisa, SERIF, fsK, { y: yB + Math.round(fsK * 1.05), a: saat(nDepan), slide: 8 });
      continue;
    }
    if (variasi === 'serif') {
      const fsB = muat(c.besar, SERIF, px(66));
      const fsK = muat(atas.toUpperCase(), TEBAL, px(24));
      if (atas) tulis(atas.toUpperCase(), TEBAL, fsK, { y: y - Math.round(fsB * 0.78), a: c.mulai, slide: 8 });
      tulis(c.besar, SERIF, fsB, { y, a: atas ? saat(c.atas.length) : c.mulai, slide: 0, pop: true, color: aksen });
      continue;
    }
    const fsB = muat(c.besar, TEBAL, px(ESTETIK.ukuranBesar));
    const fsK = muat(atas, SERIF, px(ESTETIK.ukuranKecil));
    if (atas) tulis(atas, SERIF, fsK, { y: y - Math.round(fsB * 0.84), a: c.mulai, slide: 8 });
    tulis(c.besar, TEBAL, fsB, { y, a: atas ? saat(c.atas.length) : c.mulai, slide: 10, color: aksen });
  }
}

// ---------- Subtitle gaya tegas, neon, dan ketik ----------
const TEGAS = { font: 'Anton-Regular.ttf', ukuran: 46, maksKata: 2, sorot: '#FFE14D' };
const NEON = { font: 'Righteous-Regular.ttf', ukuran: 36, maksKata: 3, warna: ['#FF4FD8', '#38E8FF', '#B6FF5C'] };
const KETIK = { font: 'Poppins-Bold.ttf', ukuran: 34, maksKata: 4, aktif: '#FFD43B' };
const warnaTerang = (hex) => (hex && /^#[0-9a-f]{6}$/i.test(hex) && terangnya(hex) >= 0.45 ? hex : null);

/** Rentang [mulai, selesai] tiap kata dalam potongan (waktu ucapan bila ada, selain itu sebanding panjang kata). */
function waktuKata(c) {
  const bobot = c.kata.reduce((s, k) => s + k.length + 1, 0) || 1;
  let tk = c.mulai;
  return c.kata.map((k, j) => {
    const a = c.waktu ? Math.max(tk, c.waktu[j]) : tk;
    const b = j === c.kata.length - 1 ? c.selesai : c.waktu ? Math.max(a, c.waktu[j + 1]) : tk + ((c.selesai - c.mulai) * (k.length + 1)) / bobot;
    tk = b;
    return [+a.toFixed(3), +Math.min(b, c.selesai).toFixed(3)];
  });
}

/** Posisi x (kiri) tiap kata dalam satu baris rata tengah; ukuran diperkecil bila tidak muat. */
function susunKata(kata, font, size, maksLebar, tambahJarak = 0) {
  let fs_ = size;
  const jarak = () => ukurTeks(' ', font, fs_) + tambahJarak;
  const lebar = () => kata.reduce((s, k) => s + ukurTeks(k, font, fs_), 0) + jarak() * (kata.length - 1);
  if (lebar() > maksLebar) fs_ = Math.floor((fs_ * maksLebar) / lebar());
  let x = (W - lebar()) / 2;
  const posisi = kata.map((k) => { const lw = ukurTeks(k, font, fs_); const p = { x, lw }; x += lw + jarak(); return p; });
  return { fs_, posisi, lebar: lebar() };
}

/**
 * Tegas (gaya Hormozi): 1–2 kata KAPITAL Anton besar bergaris hitam tebal, muncul memantul.
 * Kata utama (terpanjang) berwarna kuning (atau warna merek yang cukup terang); potongan satu kata
 * berselang-seling putih/kuning. y = baseline.
 */
function subtitleTegas(tx, cues, { y = Math.round(H * 0.62), sorot = TEGAS.sorot, maksLebar = W - 2 * px(48) } = {}) {
  const { font } = TEGAS;
  const warnaSorot = warnaTerang(sorot) || TEGAS.sorot;
  pecahReel(cues, { font, size: TEGAS.ukuran, maksKata: TEGAS.maksKata, maksLebar }).forEach((c, i) => {
    const kata = c.kata.map((k) => k.toUpperCase().replace(/[.,;:]+$/, '')).filter(Boolean);
    if (!kata.length) return;
    const { fs_, posisi } = susunKata(kata, font, px(TEGAS.ukuran), maksLebar);
    let utama = 0;
    kata.forEach((k, j) => { if (k.length > kata[utama].length) utama = j; });
    if (kata.length === 1 && i % 2 === 0) utama = -1;
    kata.forEach((k, j) => {
      tx.baris(k, { y, x: `${Math.round(posisi[j].x + posisi[j].lw / 2)}-text_w/2`, a: c.mulai, b: c.selesai, size: fs_ / S, font, color: j === utama ? warnaSorot : '#FFFFFF', box: null, yAlign: 'baseline', garis: px(6), bayangan: 0.6, slide: 0, fade: 0.06, pop: true });
    });
  });
}

/**
 * Neon: huruf kecil Righteous putih dengan pendar berwarna (dua lapis garis transparan),
 * menyala berkedip saat muncul. Warna berganti tiap tampilan; warna merek terang ikut dipakai.
 */
function subtitleNeon(tx, cues, { y = Math.round(H * 0.7), aksen = null, maksLebar = W - 2 * px(56) } = {}) {
  const { font } = NEON;
  const palet = warnaTerang(aksen) ? [aksen, ...NEON.warna.slice(1)] : NEON.warna;
  pecahReel(cues, { font, size: NEON.ukuran, maksKata: NEON.maksKata, maksLebar }).forEach((c, i) => {
    const teks = c.kata.join(' ').toLowerCase().replace(/[.,;:]+$/, '');
    const l = ukurTeks(teks, font, px(NEON.ukuran));
    const fs_ = l > maksLebar ? Math.floor((px(NEON.ukuran) * maksLebar) / l) : px(NEON.ukuran);
    const w = palet[i % palet.length];
    const umum = { y, a: c.mulai, b: c.selesai, size: fs_ / S, font, box: null, yAlign: 'baseline', slide: 0, fade: 0.1, kedip: true };
    tx.baris(teks, { ...umum, color: w, colorA: 0.6, garis: px(16), warnaGaris: w, garisA: 0.18 });
    tx.baris(teks, { ...umum, color: w, garis: px(7), warnaGaris: w, garisA: 0.45 });
    tx.baris(teks, { ...umum, color: '#FFFFFF', garis: px(2), warnaGaris: w, garisA: 1 });
  });
}

/**
 * Ketik: kartu gelap selebar kalimat muncul lebih dulu, lalu kata-kata diketik satu per satu
 * tepat saat diucapkan. Kata terbaru berwarna kuning (atau warna merek terang). y = batas atas baris.
 */
function subtitleKetik(tx, cues, { y = Math.round(H * 0.74), aksen = null, maksLebar = W - 2 * px(64) } = {}) {
  const { font } = KETIK;
  const warnaAktif = warnaTerang(aksen) || KETIK.aktif;
  for (const c of pecahReel(cues, { font, size: KETIK.ukuran, maksKata: KETIK.maksKata, maksLebar })) {
    const { fs_, posisi } = susunKata(c.kata, font, px(KETIK.ukuran), maksLebar);
    const wk = waktuKata(c);
    const umum = { y, size: fs_ / S, font, yAlign: 'font', slide: 0 };
    tx.baris(c.kata.join(' '), { ...umum, a: c.mulai, b: c.selesai, colorA: 0, box: '#0B0B12', boxA: 0.62, border: `${px(14)}|${px(20)}`, fade: 0.12 });
    c.kata.forEach((k, j) => {
      const kata = { ...umum, x: String(Math.round(posisi[j].x)), box: null, bayangan: 0.4 };
      const akhir = j === c.kata.length - 1 ? c.selesai : wk[j + 1][0];
      tx.baris(k, { ...kata, a: wk[j][0], b: akhir, color: warnaAktif, fade: 0.05, slide: 4 });
      if (akhir < c.selesai - 0.02) tx.baris(k, { ...kata, a: akhir, b: c.selesai, alphaTetap: true });
    });
  }
}

const UKURAN_TANGGA = 36;
function subtitleTangga(tx, cues, { y = Math.round(H * 0.70), maksLebar = W - 2 * px(52) } = {}) {
  const font = 'Poppins-Bold.ttf';
  const warna = ['#FFFFFF', '#9AF4CE', '#97DCFF'];
  for (const c of pecahReel(cues, { font, size: UKURAN_TANGGA, maksKata: 3, maksLebar })) {
    const { fs_, posisi } = susunKata(c.kata, font, px(UKURAN_TANGGA), maksLebar);
    const waktu = waktuKata(c);
    c.kata.forEach((kata, i) => tx.baris(kata, {
      x: String(Math.round(posisi[i].x)), y: Math.round(y - i * fs_ * 0.55), yAlign: 'baseline',
      a: waktu[i][0], b: c.selesai, font, size: fs_ / S, color: warna[i], box: null,
      garis: px(3), warnaGaris: '#101824', bayangan: true, slide: 0, fade: 0.06,
    }));
  }
}

// ---------- Subtitle gaya paduan (kuas + ramping) ----------
// Mr Dafoe (tulisan kuas) dan League Gothic (huruf tinggi ramping), keduanya berlisensi SIL OFL.
const PADUAN = { kuas: 'MrDafoe-Regular.ttf', ramping: 'LeagueGothic-Regular.ttf', ukuranKuas: 40, ukuranRamping: 50, maksKata: 4, jarak: 10, warna: '#F3EBDD', latar: '#141414' };

/** Bagi kata satu tampilan: separuh pertama ke baris kuas (atas), sisanya ke baris ramping (bawah). */
const bagiPaduan = (n) => (n < 2 ? 0 : Math.floor(n / 2));

/**
 * Paduan: dua baris dalam satu tampilan seperti judul poster. Baris pertama tulisan kuas putih
 * (huruf kecil, muncul kata demi kata saat diucapkan), menumpang sedikit di atas baris kedua:
 * huruf KAPITAL tinggi ramping krem di atas pita gelap yang tampil redup lalu menyala tiap kata
 * tepat saat diucapkan. y = batas atas baris kedua.
 */
function subtitlePaduan(tx, cues, { y = Math.round(H * 0.68), maksLebar = W - 2 * px(56) } = {}) {
  const P = PADUAN;
  for (const c of pecahReel(cues, { font: P.ramping, size: P.ukuranRamping, maksKata: P.maksKata, maksLebar: maksLebar * 1.7 })) {
    const bersih = c.kata.map((k) => k.replace(/[.,;:!?]+$/, ''));
    const wk = waktuKata(c);
    const nAtas = bagiPaduan(bersih.length);
    const atas = bersih.slice(0, nAtas).map((k) => k.toLowerCase());
    const bawah = bersih.slice(nAtas).map((k) => k.toUpperCase());
    const { fs_, posisi } = susunKata(bawah, P.ramping, px(P.ukuranRamping), maksLebar);
    const umum = { y, size: fs_ / S, font: P.ramping, color: P.warna, yAlign: 'font', slide: 0 };
    tx.baris(bawah.join(' '), { ...umum, a: c.mulai, b: c.selesai, colorA: 0.28, box: P.latar, boxA: 0.9, border: `${px(6)}|${px(22)}`, fade: 0.12 });
    bawah.forEach((k, j) => {
      if (k) tx.baris(k, { ...umum, x: String(Math.round(posisi[j].x)), a: wk[nAtas + j][0], b: c.selesai, box: null, fade: 0.08 });
    });
    if (atas.length) {
      const { fs_: fsK, posisi: posK } = susunKata(atas, P.kuas, px(P.ukuranKuas), maksLebar, px(P.jarak));
      atas.forEach((k, j) => {
        if (k) tx.baris(k, { y: y + px(6), x: String(Math.round(posK[j].x)), a: wk[j][0], b: c.selesai, size: fsK / S, font: P.kuas, color: '#FFFFFF', box: null, yAlign: 'baseline', garis: px(3), garisA: 0.45, bayangan: 0.6, slide: 6, fade: 0.18 });
      });
    }
  }
}

// ---------- Subtitle gaya maroon, klasik, dan manis ----------
const MAROON = { font: 'Poppins-Bold.ttf', ukuran: 32, maksKata: 3, maroon: '#7A1F2B', putih: '#FFFFFF' };
const KLASIK = { font: 'DMSerifDisplay-Regular.ttf', ukuran: 40, maksKata: 4, warna: '#FFFFFF' };
const MANIS = { font: 'Pacifico-Regular.ttf', ukuran: 38, maksKata: 3, warna: ['#FF5C8A', '#8B5CF6', '#FF8A1F'] };

/**
 * Maroon: hanya dua warna, putih dan merah maroon. Pita maroon selebar kalimat; kata KAPITAL putih
 * tampil samar lalu menyala saat diucapkan, dan kata yang sedang diucapkan dibalik warnanya
 * (kotak putih, huruf maroon). y = batas atas baris.
 */
function subtitleMaroon(tx, cues, { y = Math.round(H * 0.72), maksLebar = W - 2 * px(64) } = {}) {
  const { font, maroon, putih } = MAROON;
  for (const c of pecahReel(cues, { font, size: MAROON.ukuran, maksKata: MAROON.maksKata, maksLebar })) {
    const kata = c.kata.map((k) => k.toUpperCase().replace(/[.,;:]+$/, ''));
    const { fs_, posisi, lebar } = susunKata(kata, font, px(MAROON.ukuran), maksLebar, px(8));
    const wk = waktuKata(c);
    const umum = { y, size: fs_ / S, font, yAlign: 'font', slide: 0 };
    // Pita digambar dari teks alami; sisa lebar akibat jarak tambahan ditutup lewat border horizontal.
    const sisa = Math.max(0, (lebar - ukurTeks(kata.join(' '), font, fs_)) / 2);
    tx.baris(kata.join(' '), { ...umum, a: c.mulai, b: c.selesai, colorA: 0, box: maroon, boxA: 0.95, border: `${px(12)}|${Math.round(px(18) + sisa)}`, fade: 0.12 });
    kata.forEach((k, j) => {
      if (!k) return;
      const x = String(Math.round(posisi[j].x));
      const [a] = wk[j];
      const akhir = j === kata.length - 1 ? c.selesai : wk[j + 1][0];
      if (a > c.mulai + 0.02) tx.baris(k, { ...umum, x, a: c.mulai, b: a, color: putih, box: null, alphaTetap: 0.4 });
      tx.baris(k, { ...umum, x, a, b: akhir, color: maroon, box: putih, boxA: 1, border: `${px(4)}|${px(6)}`, fade: 0.05 });
      if (akhir < c.selesai - 0.02) tx.baris(k, { ...umum, x, a: akhir, b: c.selesai, color: putih, box: null, alphaTetap: true });
    });
  }
}

/**
 * Klasik: serif DM Serif Display putih yang elegan; kata muncul satu per satu (memudar & naik pelan)
 * tepat saat diucapkan dan tetap tampil sampai potongan selesai. y = baseline.
 */
function subtitleKlasik(tx, cues, { y = Math.round(H * 0.72), maksLebar = W - 2 * px(56) } = {}) {
  const { font } = KLASIK;
  for (const c of pecahReel(cues, { font, size: KLASIK.ukuran, maksKata: KLASIK.maksKata, maksLebar })) {
    const { fs_, posisi } = susunKata(c.kata, font, px(KLASIK.ukuran), maksLebar);
    const wk = waktuKata(c);
    c.kata.forEach((k, j) => tx.baris(k, {
      x: String(Math.round(posisi[j].x)), y, yAlign: 'baseline', a: wk[j][0], b: c.selesai, size: fs_ / S, font,
      color: KLASIK.warna, box: null, garis: px(2), warnaGaris: '#000000', garisA: 0.35, bayangan: 0.55, slide: 8, fade: 0.22,
    }));
  }
}

/**
 * Manis: tulisan bulat Pacifico huruf kecil, isi putih dengan garis tebal berwarna (pink/ungu/oranye
 * bergantian, atau warna merek terang) yang muncul memantul per potongan. y = baseline.
 */
function subtitleManis(tx, cues, { y = Math.round(H * 0.68), aksen = null, maksLebar = W - 2 * px(60) } = {}) {
  const { font } = MANIS;
  const palet = warnaTerang(aksen) ? [aksen, ...MANIS.warna.slice(1)] : MANIS.warna;
  pecahReel(cues, { font, size: MANIS.ukuran, maksKata: MANIS.maksKata, maksLebar }).forEach((c, i) => {
    const teks = c.kata.join(' ').toLowerCase().replace(/[.,;:]+$/, '');
    if (!teks) return;
    const l = ukurTeks(teks, font, px(MANIS.ukuran));
    const fs_ = l > maksLebar ? Math.floor((px(MANIS.ukuran) * maksLebar) / l) : px(MANIS.ukuran);
    tx.baris(teks, { y, a: c.mulai, b: c.selesai, size: fs_ / S, font, color: '#FFFFFF', box: null, yAlign: 'baseline', garis: px(7), warnaGaris: palet[i % palet.length], garisA: 1, bayangan: 0.5, slide: 0, fade: 0.08, pop: true });
  });
}

// ---------- Subtitle gaya jumbo ----------
const JUMBO = { font: 'Poppins-Bold.ttf', ukuran: 68, warna: '#E6E86C' };

/**
 * Jumbo: satu kata per tampilan, huruf kecil tebal raksasa berwarna kuning limau tanpa kotak/garis
 * (hanya bayangan lembut), berganti tepat saat kata berikutnya diucapkan. Kata panjang dikecilkan
 * agar muat. y = baseline.
 */
function subtitleJumbo(tx, cues, { y = Math.round(H * 0.66), maksLebar = W - 2 * px(44) } = {}) {
  const { font } = JUMBO;
  for (const c of pecahReel(cues, { font, size: 40, maksKata: 1, maksLebar: Infinity })) {
    const teks = c.kata.join(' ').toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}%]+$/gu, '');
    if (!teks) continue;
    const l = ukurTeks(teks, font, px(JUMBO.ukuran));
    const fs_ = l > maksLebar ? Math.floor((px(JUMBO.ukuran) * maksLebar) / l) : px(JUMBO.ukuran);
    tx.baris(teks, { y, a: c.mulai, b: c.selesai, size: fs_ / S, font, color: JUMBO.warna, box: null, yAlign: 'baseline', bayangan: 0.3, slide: 6, fade: 0.06 });
  }
}

// ---------- Subtitle gaya kinetik (tipografi bertumpuk) ----------
// Inter Bold (putih) + Mr Dafoe (kuas merah), keduanya berlisensi SIL OFL.
const KINETIK = { tebal: 'Inter-Bold.ttf', kuas: 'MrDafoe-Regular.ttf', kecil: 26, besar: 92, merah: 52, maksKata: 5, merahWarna: '#D0312D' };

/** Peran tiap kata dalam satu tampilan kinetik: baris atas kecil, kata besar, kata merah, baris bawah kecil. */
function bagiKinetik(n) {
  const nAtas = n >= 4 ? n - 3 : n >= 2 ? 1 : 0;
  return { nAtas, iBesar: nAtas, iMerah: n >= 3 ? nAtas + 1 : -1, iBawah: n >= 4 ? n - 1 : -1 };
}

/**
 * Kinetik: tipografi bertumpuk seperti poster kutipan. Baris kecil putih rata kiri di atas, satu kata
 * putih raksasa, kata kuas merah rata kanan yang menumpang di bagian bawah kata besar, lalu baris kecil
 * putih rata kanan di bawahnya. Tiap kata muncul tepat saat diucapkan. y = baseline kata besar.
 */
function subtitleKinetik(tx, cues, { y = Math.round(H * 0.6), maksLebar = W - 2 * px(56) } = {}) {
  const K = KINETIK;
  const bersih = (k) => k.replace(/[.,;:!?]+$/, '').toLowerCase() || k;
  const lebarBaris = (kata, fs) => (kata.length ? ukurTeks(kata.join(' '), K.tebal, fs) : 0);
  const pas = (w, fs) => (w > maksLebar ? Math.floor((fs * maksLebar) / w) : fs);
  for (const c of pecahReel(cues, { font: K.tebal, size: K.kecil, maksKata: K.maksKata, maksLebar: Infinity })) {
    const wk = waktuKata(c);
    const { nAtas, iBesar, iMerah, iBawah } = bagiKinetik(c.kata.length);
    const atas = c.kata.slice(0, nAtas);
    const besar = bersih(c.kata[iBesar]);
    const merah = iMerah >= 0 ? bersih(c.kata[iMerah]) : null;
    const bawah = iBawah >= 0 ? [c.kata[iBawah]] : [];
    const fsB = pas(ukurTeks(besar, K.tebal, px(K.besar)), px(K.besar));
    const fsK = Math.min(pas(lebarBaris(atas, px(K.kecil)), px(K.kecil)), pas(lebarBaris(bawah, px(K.kecil)), px(K.kecil)));
    const fsM = merah ? pas(ukurTeks(merah, K.kuas, px(K.merah)), px(K.merah)) : px(K.merah);
    const wM = merah ? ukurTeks(merah, K.kuas, fsM) : 0;
    const lebar = Math.min(maksLebar, Math.max(ukurTeks(besar, K.tebal, fsB), lebarBaris(atas, fsK), lebarBaris(bawah, fsK), wM));
    const xL = Math.round((W - lebar) / 2);
    const xR = xL + lebar;
    // Baris atas menempel ke puncak kata besar: titik i/j ≈ 0,78 em, huruf kapital/bertangkai ≈ 0,73 em, huruf x ≈ 0,55 em (Inter).
    const naik = /[ij]/.test(besar) ? 0.8 : /[A-Z0-9bdfhklt]/.test(besar) ? 0.75 : 0.57;
    const yAtas = Math.round(y - fsB * naik - fsK * 0.34);
    const yMerah = Math.round(y + fsM * 0.42);
    // Kata merah berekor bawah (g, j, p, q, y) mendorong baris bawah agar tidak bertabrakan.
    const yBawah = Math.round(yMerah + (merah && /[gjpqy]/.test(merah) ? fsM * 0.32 : 0) + fsK * 1.1);
    const umum = { b: c.selesai, box: null, yAlign: 'baseline', color: '#FFFFFF', bayangan: 0.5, fade: 0.12 };
    const tulisBaris = (kata, x0, yB, i0) => {
      const spasi = ukurTeks(' ', K.tebal, fsK);
      let x = x0;
      kata.forEach((k, j) => {
        tx.baris(k, { ...umum, x: String(Math.round(x)), y: yB, a: wk[i0 + j][0], size: fsK / S, font: K.tebal, slide: 6 });
        x += ukurTeks(k, K.tebal, fsK) + spasi;
      });
    };
    tulisBaris(atas, xL, yAtas, 0);
    tx.baris(besar, { ...umum, x: String(xL), y, a: wk[iBesar][0], size: fsB / S, font: K.tebal, slide: 10 });
    if (merah) tx.baris(merah, { ...umum, x: String(Math.round(xR - wM)), y: yMerah, a: wk[iMerah][0], size: fsM / S, font: K.kuas, color: K.merahWarna, bayangan: 0.6, slide: 6, fade: 0.18 });
    tulisBaris(bawah, xR - lebarBaris(bawah, fsK), yBawah, iBawah);
  }
}

// ---------- Subtitle gaya coret (tulisan tangan spidol) ----------
// Covered By Your Grace, berlisensi SIL OFL.
const CORET = { font: 'CoveredByYourGrace-Regular.ttf', ukuran: 78, maksKata: 3, warna: '#C9A6FF' };

/** Huruf campur ala poster: kata ke-0, 2, … KAPITAL kecuali o/e kecil ("NoTHING", "DoeS"); kata ke-1, 3, … huruf kecil. */
function hurufCoret(kata, i) {
  return i % 2 ? kata.toLowerCase() : kata.toUpperCase().replace(/[OE]/g, (h) => h.toLowerCase());
}

/**
 * Coret: tulisan tangan spidol berwarna ungu muda dengan huruf besar-kecil bercampur, tersusun dua
 * baris di bagian bawah layar (kata pertama di atas, sisanya di bawah). Tiap kata muncul tepat saat diucapkan.
 * y = baseline baris bawah.
 */
function subtitleCoret(tx, cues, { y = Math.round(H * 0.64), maksLebar = W - 2 * px(48) } = {}) {
  const { font } = CORET;
  for (const c of pecahReel(cues, { font, size: CORET.ukuran, maksKata: CORET.maksKata, maksLebar: Infinity })) {
    const kata = c.kata.map((k, i) => hurufCoret(k.replace(/[.,;:]+$/, '') || k, i));
    const wk = waktuKata(c);
    const n1 = kata.length >= 2 ? Math.floor(kata.length / 2) : kata.length;
    const baris = [kata.slice(0, n1), kata.slice(n1)].filter((b) => b.length);
    const fs_ = Math.min(...baris.map((b) => {
      const l = ukurTeks(b.join(' '), font, px(CORET.ukuran));
      return l > maksLebar ? Math.floor((px(CORET.ukuran) * maksLebar) / l) : px(CORET.ukuran);
    }));
    const spasi = ukurTeks(' ', font, fs_);
    let i = 0;
    baris.forEach((b, bi) => {
      const yB = Math.round(y - (baris.length - 1 - bi) * fs_ * 0.88);
      let x = (W - ukurTeks(b.join(' '), font, fs_)) / 2;
      b.forEach((k) => {
        tx.baris(k, { x: String(Math.round(x)), y: yB, a: wk[i][0], b: c.selesai, size: fs_ / S, font, color: CORET.warna, box: null, yAlign: 'baseline', garis: px(1), warnaGaris: CORET.warna, garisA: 1, bayangan: 0.55, slide: 6, fade: 0.15 });
        x += ukurTeks(k, font, fs_) + spasi;
        i += 1;
      });
    });
  }
}

// ---------- Stiker promo ----------
const STIKER = {
  promo: { nama: 'Promo', id: ['PROMO'], en: ['SALE'] },
  diskon: { nama: 'Diskon %', id: ['DISKON', '{P}%'], en: ['SAVE', '{P}%'] },
  baru: { nama: 'Produk baru', id: ['PRODUK', 'BARU'], en: ['NEW', 'ARRIVAL'] },
  terbatas: { nama: 'Stok terbatas', id: ['STOK', 'TERBATAS'], en: ['LIMITED', 'STOCK'] },
  ongkir: { nama: 'Gratis ongkir', id: ['GRATIS', 'ONGKIR'], en: ['FREE', 'SHIPPING'] },
};

/** Persen diskon dibulatkan ke bawah agar tidak melebih-lebihkan; null bila tidak ada diskon. */
function persenDiskon(produk = {}) {
  const awal = Number(produk.harga_awal);
  const harga = Number(produk.harga);
  if (!(awal > harga && harga > 0)) return null;
  const p = Math.floor(((awal - harga) / awal) * 100);
  return p >= 1 ? p : null;
}

/** Teks stiker dibuat dari data (bukan teks bebas). Mengembalikan array baris atau null. */
function teksStiker(jenis, produk, bahasa = 'id') {
  const s = STIKER[jenis];
  if (!s) return null;
  const p = jenis === 'diskon' ? persenDiskon(produk) : 0;
  if (jenis === 'diskon' && !p) return null;
  return s[bahasa === 'en' ? 'en' : 'id'].map((t) => t.replace('{P}', p));
}

const escMarkup = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
async function gambarTeks(teks, font, size, warna) {
  const fam = muatNamaFamili(font);
  const r = await sharp({ text: { text: `<span foreground="${warna}">${escMarkup(teks)}</span>`, fontfile: fileFont(font), font: `${fam} ${size}`, rgba: true, dpi: 72 } }).png().toBuffer({ resolveWithObject: true });
  return { data: r.data, w: r.info.width, h: r.info.height };
}

// Nama famili dari tabel 'name' (dibutuhkan Pango untuk memilih font dari fontfile).
const famCache = new Map();
function muatNamaFamili(font) {
  if (famCache.has(font)) return famCache.get(font);
  const b = fs.readFileSync(fileFont(font));
  let fam = 'Sans';
  for (let i = 0; i < b.readUInt16BE(4); i++) {
    const o = 12 + 16 * i;
    if (b.toString('latin1', o, o + 4) !== 'name') continue;
    const t = b.readUInt32BE(o + 8);
    const n = b.readUInt16BE(t + 2);
    const str = t + b.readUInt16BE(t + 4);
    for (let j = 0; j < n; j++) {
      const r = t + 6 + 12 * j;
      const [pid, , , nid, len, off] = [0, 2, 4, 6, 8, 10].map((k) => b.readUInt16BE(r + k));
      if (nid !== 1) continue;
      const raw = b.subarray(str + off, str + off + len);
      fam = pid === 3 || pid === 0 ? Buffer.from(raw).swap16().toString('utf16le') : raw.toString('latin1');
      if (pid === 3) break;
    }
  }
  famCache.set(font, fam);
  return fam;
}

/**
 * Gambar stiker (PNG transparan) dengan margin agar aman diputar.
 * g = {kotak, teksKotak}; baris: 1 baris besar, atau 2 baris (kecil di atas, besar di bawah).
 */
async function buatStiker(baris, { font, g, out }) {
  const maks = Math.round(W * 0.36);
  let besar = px(60);
  let kecil = px(28);
  let teks;
  for (let i = 0; i < 6; i++) {
    teks = baris.length > 1
      ? [await gambarTeks(baris[0], font, kecil, g.teksKotak), await gambarTeks(baris[1], font, besar, g.teksKotak)]
      : [await gambarTeks(baris[0], font, besar, g.teksKotak)];
    if (Math.max(...teks.map((t) => t.w)) <= maks - px(44)) break;
    besar = Math.round(besar * 0.88);
    kecil = Math.round(kecil * 0.9);
  }
  const jarak = px(6);
  const isiW = Math.max(...teks.map((t) => t.w));
  const isiH = teks.reduce((s, t) => s + t.h, 0) + jarak * (teks.length - 1);
  const bw = isiW + px(44);
  const bh = isiH + px(30);
  const m = px(30);
  const cw = bw + m * 2;
  const ch = bh + m * 2;
  const r = Math.round(Math.min(bh / 2, px(22)));
  const garis = px(5);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${cw}" height="${ch}">
    <defs><filter id="b" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${px(6)}"/></filter></defs>
    <rect x="${m + px(4)}" y="${m + px(8)}" width="${bw}" height="${bh}" rx="${r}" fill="#000" opacity="0.38" filter="url(#b)"/>
    <rect x="${m}" y="${m}" width="${bw}" height="${bh}" rx="${r}" fill="${g.kotak}" stroke="#FFFFFF" stroke-width="${garis}"/>
    <rect x="${m + garis * 1.6}" y="${m + garis * 1.6}" width="${bw - garis * 3.2}" height="${bh - garis * 3.2}" rx="${Math.max(2, r - garis * 1.6)}" fill="none" stroke="${g.teksKotak}" stroke-opacity="0.25" stroke-width="${px(2)}" stroke-dasharray="${px(6)} ${px(5)}"/>
  </svg>`;
  let y = m + Math.round((bh - isiH) / 2);
  const comp = teks.map((t) => { const c = { input: t.data, left: m + Math.round((bw - t.w) / 2), top: y }; y += t.h + jarak; return c; });
  const dasar = await sharp(Buffer.from(svg)).composite(comp).png().toBuffer();
  const miring = await sharp(dasar).rotate(-7, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer({ resolveWithObject: true });
  // Ukuran genap agar aman untuk yuv420p saat diputar.
  const w2 = miring.info.width + (miring.info.width % 2);
  const h2 = miring.info.height + (miring.info.height % 2);
  await sharp(miring.data).extend({ right: w2 - miring.info.width, bottom: h2 - miring.info.height, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile(out);
  return { file: out, w: w2, h: h2, margin: m };
}

// ---------- Intro & outro merek ----------
const DUR_INTRO = 1.5;
const DUR_OUTRO = 2.5;

/** Jadwal efek merek. Outro hanya untuk video ≥ 8 detik. */
function jadwal(merek, durasi) {
  const intro = !!(merek && merek.intro && (merek.logo || merek.nama_toko) && durasi >= 5);
  const outro = !!(merek && merek.outro && (merek.logo || merek.nama_toko) && durasi >= 8);
  return { intro, outro, introSelesai: intro ? DUR_INTRO : 0, outroMulai: outro ? +(durasi - DUR_OUTRO).toFixed(2) : durasi + 1 };
}

const klem = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const easeOutBack = (t) => { const c1 = 1.70158; const c3 = c1 + 1; return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2; };
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const lerp = (a, b, t) => a + (b - a) * t;

async function bahanMerek(merek) {
  let logo = null;
  if (merek.logo) {
    const meta = await sharp(merek.logo).metadata();
    const s = Math.min((W * 0.4) / meta.width, (H * 0.2) / meta.height);
    logo = { buf: await sharp(merek.logo).png().toBuffer(), w: Math.round(meta.width * s), h: Math.round(meta.height * s) };
  }
  let nama = null;
  if (merek.nama_toko) {
    let size = px(46);
    nama = await gambarTeks(merek.nama_toko, merek.font.bold, size, '#FFFFFF');
    while (nama.w > W - px(80) && size > px(20)) { size = Math.round(size * 0.88); nama = await gambarTeks(merek.nama_toko, merek.font.bold, size, '#FFFFFF'); }
  }
  return { logo, nama };
}

async function bingkai({ tint, logo, nama, out }) {
  const comp = [];
  const pasang = async (buf, w, h, cx, cy, op) => {
    w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h));
    if (op <= 0.01) return;
    let img = sharp(buf).resize(w, h, { fit: 'fill' }).ensureAlpha();
    if (op < 0.999) img = img.composite([{ input: Buffer.from([255, 255, 255, Math.round(255 * op)]), raw: { width: 1, height: 1, channels: 4 }, tile: true, blend: 'dest-in' }]);
    const data = await img.png().toBuffer();
    comp.push({ input: data, left: Math.round(cx - w / 2), top: Math.round(cy - h / 2) });
  };
  if (logo) await pasang(logo.buf, logo.w, logo.h, logo.cx, logo.cy, logo.op);
  if (nama) await pasang(nama.data, nama.w, nama.h, nama.cx, nama.cy, nama.op);
  // Potong bagian yang keluar kanvas agar sharp tidak menolak komposit.
  const aman = [];
  for (const c of comp) {
    const m = await sharp(c.input).metadata();
    const l = Math.max(0, -c.left); const t = Math.max(0, -c.top);
    const w = Math.min(m.width - l, W - Math.max(0, c.left)); const h = Math.min(m.height - t, H - Math.max(0, c.top));
    if (w <= 0 || h <= 0) continue;
    aman.push({ input: l || t || w < m.width || h < m.height ? await sharp(c.input).extract({ left: l, top: t, width: w, height: h }).toBuffer() : c.input, left: Math.max(0, c.left), top: Math.max(0, c.top) });
  }
  await sharp({ create: { width: W, height: H, channels: 4, background: { r: 8, g: 8, b: 12, alpha: klem(tint) } } }).composite(aman).png({ compressionLevel: 2 }).toFile(out);
}

/**
 * Intro: logo muncul besar di tengah (pop), lalu terbang mengecil ke posisi watermark.
 * zona = hasil lapisanMerek (posisi watermark). Bila tanpa logo, nama toko yang muncul lalu memudar.
 */
async function buatIntro(merek, zona, dir) {
  const bahan = await bahanMerek(merek);
  const n = Math.round(DUR_INTRO * FPS);
  const cy = H * 0.42;
  const L = bahan.logo;
  const tujuan = zona && zona.logo ? { cx: zona.logo.x + zona.logo.lw / 2, cy: zona.logo.y + zona.logo.lh / 2, s: zona.logo.lw / (L ? L.w : 1), op: zona.logo.op } : null;
  for (let i = 0; i < n; i++) {
    const p = i / (n - 1);
    const pop = easeOutBack(klem(p / 0.28));
    const terbang = easeInOut(klem((p - 0.58) / 0.42));
    const tint = 0.42 * klem(p / 0.15) * (1 - klem((p - 0.6) / 0.35));
    let logo = null;
    if (L) {
      const s0 = lerp(0.35, 1, pop);
      const s = tujuan ? lerp(s0, tujuan.s, terbang) : s0;
      logo = { ...L, w: L.w * s, h: L.h * s, cx: tujuan ? lerp(W / 2, tujuan.cx, terbang) : W / 2, cy: tujuan ? lerp(cy, tujuan.cy, terbang) : cy, op: tujuan ? lerp(klem(p / 0.12), tujuan.op, terbang) : klem(p / 0.12) * (1 - terbang) };
    }
    let nama = null;
    if (bahan.nama) {
      const ns = L ? 1 : lerp(0.5, 1, pop);
      const yN = L ? cy + L.h / 2 + px(24) + bahan.nama.h / 2 : cy;
      nama = { ...bahan.nama, w: bahan.nama.w * ns, h: bahan.nama.h * ns, cx: W / 2, cy: yN + px(14) * (1 - klem((p - 0.12) / 0.2)), op: klem((p - (L ? 0.12 : 0)) / 0.15) * (1 - klem((p - 0.55) / 0.2)) };
    }
    await bingkai({ tint, logo, nama, out: path.join(dir, `intro_${String(i).padStart(3, '0')}.png`) });
  }
  return { pola: 'intro_%03d.png', frame: n };
}

/** Outro: kartu penutup (latar digelapkan, logo pop di atas, nama toko di bawahnya). CTA tetap di atasnya. */
async function buatOutro(merek, dir) {
  const bahan = await bahanMerek(merek);
  const n = Math.ceil(DUR_OUTRO * FPS) + 2;
  const L = bahan.logo;
  const cy = H * 0.24;
  for (let i = 0; i < n; i++) {
    const t = i / FPS;
    const tint = 0.55 * klem(t / 0.4);
    const pop = easeOutBack(klem((t - 0.15) / 0.45));
    const logo = L ? { ...L, w: L.w * lerp(0.3, 1, pop), h: L.h * lerp(0.3, 1, pop), cx: W / 2, cy, op: klem((t - 0.15) / 0.2) } : null;
    let nama = null;
    if (bahan.nama) {
      const yN = L ? cy + L.h / 2 + px(26) + bahan.nama.h / 2 : cy;
      const k = klem((t - (L ? 0.45 : 0.15)) / 0.3);
      nama = { ...bahan.nama, cx: W / 2, cy: yN + px(18) * (1 - easeInOut(k)), op: k };
    }
    await bingkai({ tint, logo, nama, out: path.join(dir, `outro_${String(i).padStart(3, '0')}.png`) });
  }
  return { pola: 'outro_%03d.png', frame: n };
}

// ---------- Tampilan sinematik ----------
// Color grading + vignette per gaya, kilau cahaya (light leak) saat transisi, dan kilap (shine) di adegan harga/CTA.
const TAMPILAN = {
  hangat: { grade: 'eq=contrast=1.06:saturation=1.18:gamma=1.02,colorbalance=rs=0.05:gs=0.01:bs=-0.05:rm=0.03:bm=-0.03', vignette: 'PI/4.6', kilau: '#FFB066', kilauOp: 0.42, grain: 0 },
  energik: { grade: 'eq=contrast=1.12:saturation=1.3,unsharp=5:5:0.5', vignette: 'PI/5', kilau: '#FFE9B8', kilauOp: 0.36, grain: 0 },
  elegan: { grade: 'eq=contrast=1.08:saturation=0.92,colorbalance=rs=0.03:bs=-0.02:rh=0.03:bh=-0.03', vignette: 'PI/3.8', kilau: '#FFE2A8', kilauOp: 0.34, grain: 5 },
  minimalis: { grade: 'eq=contrast=1.04:saturation=1.06:brightness=0.01', vignette: 'PI/6', kilau: null, kilauOp: 0, grain: 0 },
};
const PERAN_KILAP = ['harga', 'cta'];
const MAKS_KILAU = 6;

/**
 * Rencana efek sinematik dari storyboard. transisi(a) = jenis transisi masuk adegan a.
 * Kilau tidak dipakai pada transisi yang sudah berupa kilatan (fadewhite/fadeblack).
 */
function rencanaSinematik(sb, transisi) {
  const tampilan = TAMPILAN[sb.gaya] || TAMPILAN.hangat;
  const kilau = tampilan.kilau
    ? sb.adegan.filter((a) => a.no > 1 && !/^fade(white|black)$/.test(transisi(a))).slice(0, MAKS_KILAU).map((a) => +(a.mulai - 0.15).toFixed(2))
    : [];
  const kilap = sb.adegan.filter((a) => PERAN_KILAP.includes(a.peran)).map((a) => +(a.mulai + (a.no === 1 ? 0.4 : sb.T + 0.2)).toFixed(2));
  return { gaya: sb.gaya, tampilan, kilau, kilap, T: sb.T, pop: ['hook', 'harga', 'cta'], hentak: true, progres: true };
}

// Template: warna latar = palet template/merek, jadi grading hanya kontras & saturasi (tanpa geser warna).
const GAYA_SUASANA = { ceria: 'hangat', energik: 'energik', tenang: 'elegan' };

/** Rencana sinematik video template: kilau di tiap pergantian kartu, kilap di kartu pertama & terakhir. */
function rencanaTemplate(kartu, suasana) {
  const gaya = GAYA_SUASANA[suasana] || 'hangat';
  const tampilan = { ...TAMPILAN[gaya], grade: 'eq=contrast=1.05:saturation=1.08', grain: 4 };
  const kilau = kartu.filter((k) => k.no > 1).slice(0, MAKS_KILAU).map((k) => +(k.mulai - 0.15).toFixed(2));
  const akhir = kartu[kartu.length - 1];
  const kilap = [0.5, ...(kartu.length > 1 ? [+(akhir.mulai + 0.6).toFixed(2)] : [])];
  return { gaya, tampilan, kilau, kilap, T: 0.5, pop: true, progres: false };
}

/** Rencana sinematik Potong Klip: grading ringan (aman untuk warna kulit), kilau pembuka, zoom hentak, bar progres. */
function rencanaPotong() {
  const tampilan = { grade: 'eq=contrast=1.06:saturation=1.1', vignette: 'PI/5', kilau: '#FFD9A0', kilauOp: 0.3, grain: 0 };
  return { gaya: 'potong', tampilan, kilau: [0.05], kilap: [], T: 0.5, pop: false, hentak: true, progres: true };
}

/** Zoom hentak di awal video (z 1.2 → 1 dalam 0.45 dtk). Ditempel ke rantai filter video. */
function filterHentak(fps, w, h) {
  return `zoompan=z='1+0.2*pow(max(0,1-on/${Math.round(fps * 0.45)}),2)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${w}x${h}:fps=${fps}`;
}

/** Ringkasan efek untuk butir pemeriksaan Teguh Wibowo. */
function ringkasSinematik(sin, tambahan = []) {
  return [`Grading & vignette "${sin.gaya}"`, sin.kilau.length ? `${sin.kilau.length} kilau cahaya` : null, sin.kilap.length ? `${sin.kilap.length} kilap` : null, ...tambahan].filter(Boolean).join(', ');
}

async function buatKilau(warna, out) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs>
      <radialGradient id="a"><stop offset="0" stop-color="${warna}" stop-opacity="0.9"/><stop offset="0.45" stop-color="${warna}" stop-opacity="0.35"/><stop offset="1" stop-color="${warna}" stop-opacity="0"/></radialGradient>
      <linearGradient id="s" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0"/><stop offset="0.5" stop-color="#FFFFFF" stop-opacity="0.45"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient>
    </defs>
    <ellipse cx="${W * 0.3}" cy="${H * 0.32}" rx="${W * 0.6}" ry="${H * 0.34}" fill="url(#a)"/>
    <ellipse cx="${W * 0.78}" cy="${H * 0.72}" rx="${W * 0.42}" ry="${H * 0.24}" fill="url(#a)" opacity="0.7"/>
    <rect x="${W * 0.25}" y="${-H * 0.2}" width="${W * 0.22}" height="${H * 1.4}" fill="url(#s)" transform="rotate(18 ${W / 2} ${H / 2})"/>
  </svg>`;
  await sharp(Buffer.from(svg)).png().toFile(out);
  return out;
}

async function buatKilap(out) {
  const bw = px(240);
  const m = Math.round(bw * 0.35);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${bw}" height="${H}">
    <defs><linearGradient id="k" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0"/><stop offset="0.5" stop-color="#FFFFFF" stop-opacity="0.5"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient></defs>
    <polygon points="${m},0 ${bw},0 ${bw - m},${H} 0,${H}" fill="url(#k)"/>
  </svg>`;
  await sharp(Buffer.from(svg)).png().toFile(out);
  return { file: out, w: bw };
}

/**
 * Lapisan dasar sinematik: [masuk] → grade → vignette → (grain) → kilau transisi → kilap → [keluar].
 * args/fc diisi di tempat; mengembalikan indeks input berikutnya. Berkas PNG ditulis ke dir (cwd ffmpeg).
 */
async function lapisanSinematik({ sin, dir, durasi, args, fc, idx, masuk = '0:v', keluar = 'sin' }) {
  const tp = sin.tampilan;
  const rantai = [tp.grade, tp.vignette ? `vignette=angle=${tp.vignette}` : null, tp.grain ? `noise=alls=${tp.grain}:allf=t` : null].filter(Boolean);
  fc.push(`[${masuk}]${rantai.join(',')},format=yuv420p[sg0]`);
  let cur = 'sg0';
  let n = 0;
  const lanjut = () => { n += 1; return `sg${n}`; };
  const kilau = sin.kilau.filter((t) => t >= 0 && t < durasi - 0.5);
  if (kilau.length) {
    await buatKilau(tp.kilau, path.join(dir, 'kilau.png'));
    const d = +(sin.T + 0.55).toFixed(2);
    kilau.forEach((t0, i) => {
      args.push('-loop', '1', '-framerate', String(FPS), '-t', d.toFixed(2), '-i', 'kilau.png');
      const arah = i % 2 ? -1 : 1;
      fc.push(`[${idx}:v]format=rgba,colorchannelmixer=aa=${tp.kilauOp},fade=t=in:st=0:d=${(d * 0.4).toFixed(2)}:alpha=1,fade=t=out:st=${(d * 0.5).toFixed(2)}:d=${(d * 0.5).toFixed(2)}:alpha=1,setpts=PTS-STARTPTS+${t0.toFixed(2)}/TB[kl${i}]`);
      const x = `${arah * -0.25}*W+${arah * 0.5}*W*(t-${t0.toFixed(2)})/${d}`;
      const nx = lanjut();
      fc.push(`[${cur}][kl${i}]overlay=x='${x}':y=0:eof_action=pass:format=auto[${nx}]`);
      cur = nx;
      idx += 1;
    });
  }
  const kilap = sin.kilap.filter((t) => t >= 0 && t < durasi - 0.8);
  if (kilap.length) {
    const k = await buatKilap(path.join(dir, 'kilap.png'));
    const d = 0.8;
    kilap.forEach((t0, i) => {
      args.push('-loop', '1', '-framerate', String(FPS), '-t', d.toFixed(2), '-i', 'kilap.png');
      fc.push(`[${idx}:v]format=rgba,setpts=PTS-STARTPTS+${t0.toFixed(2)}/TB[kp${i}]`);
      const nx = lanjut();
      fc.push(`[${cur}][kp${i}]overlay=x='-${k.w}+(W+${k.w})*(t-${t0.toFixed(2)})/${d}':y=0:eof_action=pass:format=auto[${nx}]`);
      cur = nx;
      idx += 1;
    });
  }
  fc.push(`[${cur}]null[${keluar}]`);
  return idx;
}

module.exports = { ukurTeks, tinggiFont, subtitleKaraoke, pecahReel, subtitleReel, UKURAN_REEL, ESTETIK, pecahEstetik, rencanaEstetik, subtitleEstetik, TEGAS, NEON, KETIK, waktuKata, subtitleTegas, subtitleNeon, subtitleKetik, subtitleTangga, PADUAN, subtitlePaduan, MAROON, KLASIK, MANIS, subtitleMaroon, subtitleKlasik, subtitleManis, JUMBO, subtitleJumbo, KINETIK, bagiKinetik, subtitleKinetik, CORET, hurufCoret, subtitleCoret, STIKER, teksStiker, persenDiskon, buatStiker, jadwal, buatIntro, buatOutro, DUR_INTRO, DUR_OUTRO, muatNamaFamili, TAMPILAN, rencanaSinematik, rencanaTemplate, rencanaPotong, filterHentak, ringkasSinematik, lapisanSinematik };
