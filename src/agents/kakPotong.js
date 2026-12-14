// Arjuna Hidayat — Editor Video. Semua render memakai FFmpeg.
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const ff = require('../ffmpeg');
const { RENDER_W: W, RENDER_H: H, FPS, ASSETS_DIR } = require('../config');
const { bagiRata } = require('./mbakSuara');
const efek = require('../efek');

const S = W / 720;
const px = (n) => Math.round(n * S);
const FONT_BOLD = 'Poppins-Bold.ttf';
const FONT_SEMI = 'Poppins-SemiBold.ttf';
const ENC = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p'];

function salinFont(dir, merek = null, tambahan = []) {
  fs.mkdirSync(dir, { recursive: true });
  const daftar = new Set([FONT_BOLD, FONT_SEMI, ...tambahan, ...(merek ? [merek.font.bold, merek.font.semi] : [])]);
  for (const f of daftar) {
    const tujuan = path.join(dir, f);
    if (!fs.existsSync(tujuan)) fs.copyFileSync(path.join(ASSETS_DIR, 'fonts', f), tujuan);
  }
}

const warna = (hex, a = 1) => `0x${String(hex).replace('#', '')}@${a}`;

// ---------- Tata letak video foto ----------
// Layar dibagi menjadi zona tetap supaya teks tidak pernah menumpuk di atas produk:
// label (paling atas) → judul → kartu foto → subtitle / harga / ajakan → merek toko (paling bawah).
const TEPI = px(36);
const ZONA_JUDUL = [px(68), px(238)];
const TINGGI_ZONA_BAWAH = px(196);

/**
 * zonaAtas = batas atas zona merek (null bila tanpa merek). zoom = zoom maksimum gerak kamera:
 * kartu foto dibuat cukup kecil sehingga saat diperbesar pun tidak menyentuh zona teks.
 */
function tataLetak({ zonaAtas = null, zoom = 0.1 } = {}) {
  const bawah = Math.min(H - px(104), zonaAtas ? zonaAtas - px(18) : Infinity);
  const zonaBawah = [bawah - TINGGI_ZONA_BAWAH, bawah];
  const z = 1 + Math.max(0, zoom);
  const batasAtas = ZONA_JUDUL[1] + px(12);
  const batasBawah = zonaBawah[0] - px(14);
  const atas = Math.round(H / 2 - (H / 2 - batasAtas) / z);
  const bawahFoto = Math.round(H / 2 + Math.max(0, batasBawah - H / 2) / z);
  const lebar = Math.round(Math.min(W - 2 * TEPI, (W - px(32)) / z));
  return { judul: ZONA_JUDUL, bawah: zonaBawah, foto: { atas, bawah: bawahFoto, lebar }, kunci: `v3-${atas}-${bawahFoto}-${lebar}` };
}

// Bingkai 9:16: latar foto yang diburamkan + kartu foto utuh bersudut bulat (label produk tidak terpotong).
async function siapkanBingkai(foto, out, letak = tataLetak()) {
  const buf = await sharp(foto).rotate().toBuffer();
  const meta = await sharp(buf).metadata();
  const { atas, bawah, lebar } = letak.foto;
  const s = Math.min(lebar / meta.width, (bawah - atas) / meta.height);
  const fw = Math.max(2, Math.round((meta.width * s) / 2) * 2);
  const fh = Math.max(2, Math.round((meta.height * s) / 2) * 2);
  const x = Math.round((W - fw) / 2);
  const y = Math.round(atas + (bawah - atas - fh) / 2);
  const r = px(22);
  // Dua pipeline terpisah: sharp hanya menerapkan satu resize per pipeline.
  const kecil = await sharp(buf).resize(Math.round(W / 12), Math.round(H / 12), { fit: 'cover' }).blur(2).toBuffer();
  const latar = await sharp(kecil).resize(W, H).blur(px(10)).modulate({ brightness: 0.68, saturation: 0.85 }).toBuffer();
  const bayangan = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect x="${x}" y="${y + px(10)}" width="${fw}" height="${fh}" rx="${r}" fill="#000" fill-opacity="0.5"/></svg>`)).blur(px(16)).png().toBuffer();
  const kartu = await sharp(buf).resize(fw, fh, { fit: 'fill' })
    .composite([{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${fw}" height="${fh}"><rect width="${fw}" height="${fh}" rx="${r}"/></svg>`), blend: 'dest-in' }])
    .png().toBuffer();
  const garis = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${fw}" height="${fh}"><rect x="1" y="1" width="${fw - 2}" height="${fh - 2}" rx="${r}" fill="none" stroke="#fff" stroke-opacity="0.22" stroke-width="2"/></svg>`);
  await sharp(latar).composite([{ input: bayangan }, { input: kartu, left: x, top: y }, { input: garis, left: x, top: y }]).removeAlpha().png().toFile(out);
  return out;
}

function ekspresiGerak(gerakan, frames, amt) {
  const p = `(on/${frames})`;
  const tengahX = "iw/2-(iw/zoom/2)";
  const tengahY = "ih/2-(ih/zoom/2)";
  switch (gerakan) {
    case 'zoom-out': return { z: `${1 + amt}-${amt}*${p}`, x: tengahX, y: tengahY };
    case 'geser-kanan': return { z: `${1 + amt * 0.7}`, x: `(iw-iw/zoom)*${p}`, y: tengahY };
    case 'geser-kiri': return { z: `${1 + amt * 0.7}`, x: `(iw-iw/zoom)*(1-${p})`, y: tengahY };
    default: return { z: `1+${amt}*${p}`, x: tengahX, y: tengahY };
  }
}

async function renderAdeganFoto(bingkai, durasi, gerakan, amt, out, { hentak = false } = {}) {
  const frames = Math.max(1, Math.round(durasi * FPS));
  const g = ekspresiGerak(gerakan, frames, amt);
  // Hentak: mulai sedikit lebih dekat lalu "mendarat" cepat — pembuka terasa bertenaga.
  const z = hentak ? `${g.z}+0.2*pow(max(0,1-on/${Math.round(FPS * 0.45)}),2)` : g.z;
  const vf = `scale=${W * 2}:${H * 2},zoompan=z='${z}':x='${g.x}':y='${g.y}':d=${frames}:s=${W}x${H}:fps=${FPS},setsar=1,format=yuv420p`;
  await ff.run(['-i', bingkai, '-vf', vf, '-frames:v', String(frames), ...ENC, '-an', out]);
  return { file: out, durasi: frames / FPS };
}

async function normalisasiKlip(file, durasi, out) {
  const frames = Math.max(1, Math.round(durasi * FPS));
  const vf = `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},fps=${FPS},setsar=1,tpad=stop_mode=clone:stop_duration=12,format=yuv420p`;
  await ff.run(['-i', file, '-vf', vf, '-frames:v', String(frames), ...ENC, '-an', out]);
  return { file: out, durasi: frames / FPS };
}

/** susun_slideshow(foto, naskah, durasi): render adegan non-AI dari bingkai foto */
async function susunSlideshow({ bingkai, adegan, zoom, dir, onProgress }) {
  const hasil = {};
  let i = 0;
  for (const a of adegan) {
    hasil[a.no] = await renderAdeganFoto(bingkai[a.foto], a.durasi, a.gerakan, zoom, path.join(dir, `adegan_${a.no}.mp4`));
    i += 1;
    if (onProgress) onProgress(i / adegan.length, a);
  }
  return hasil;
}

/** gabung_klip(klips): sambung dengan transisi xfade (klips[i].transisi menimpa transisi bawaan) */
async function gabungKlip(klips, { transisi = 'fade', T = 0.5, out, onProgress }) {
  if (klips.length === 1) {
    fs.copyFileSync(klips[0].file, out);
    return { file: out, durasi: klips[0].durasi };
  }
  const args = [];
  klips.forEach((k) => args.push('-i', k.file));
  const bag = klips.map((_, i) => `[${i}:v]settb=AVTB,fps=${FPS},format=yuv420p,setsar=1[s${i}]`);
  let kiri = 's0';
  let akum = klips[0].durasi;
  for (let i = 1; i < klips.length; i++) {
    const offset = Math.max(0, akum - T);
    const label = i === klips.length - 1 ? 'vout' : `x${i}`;
    bag.push(`[${kiri}][s${i}]xfade=transition=${klips[i].transisi || transisi}:duration=${T}:offset=${offset.toFixed(3)}[${label}]`);
    kiri = label;
    akum = akum + klips[i].durasi - T;
  }
  args.push('-filter_complex', bag.join(';'), '-map', '[vout]', ...ENC, '-an', out);
  await ff.run(args, { onProgress, total: akum });
  return { file: out, durasi: akum };
}

// ---------- Teks & komposisi akhir ----------
function pembuatTeks(dir) {
  let n = 0;
  const filter = [];
  function tulis(teks) {
    n += 1;
    const nama = `t_${n}.txt`;
    fs.writeFileSync(path.join(dir, nama), teks, 'utf8');
    return nama;
  }
  // Satu baris teks di tengah horizontal dengan animasi muncul (fade + geser naik, atau pop membesar-memantul).
  function baris(teks, { y, a, b, size = 40, font = FONT_BOLD, color = '#FFFFFF', colorA = 1, box = '#000000', boxA = 0.45, border = 12, fade = 0.25, slide = 18, x = '(w-text_w)/2', alphaTetap = false, ekspansi = false, bayangan = false, garis = 0, warnaGaris = '#000000', garisA = 0.85, yAlign = null, op = 1, pop = false, kedip = false }) {
    const f = tulis(teks);
    let alpha = alphaTetap ? String(alphaTetap === true ? 1 : alphaTetap) : `if(lt(t,${a}+${fade}),(t-${a})/${fade},if(gt(t,${b}-${fade}),(${b}-t)/${fade},1))`;
    // Kedip (lampu neon menyala): 0,3 dtk pertama berganti terang-redup tiap 0,05 dtk.
    if (kedip) alpha = `if(lt(t,${a}+0.3),0.35+0.65*mod(floor((t-${a})*20)+1,2),if(gt(t,${b}-${fade}),(${b}-t)/${fade},1))`;
    if (!alphaTetap && op < 1) alpha = `${op}*${alpha}`;
    const u = `max(0,t-${a})`;
    const fsEx = `${px(size)}*(1-0.38*exp(-7*${u})*cos(11*${u}))`;
    const ukuran = pop ? `'${fsEx}'` : px(size);
    // Pop: baris tetap berpusat vertikal saat ukurannya berubah.
    const yEx = pop ? `${y}+(${px(size)}-${fsEx})*0.55` : slide ? `${y}+${px(slide)}*max(0,1-(t-${a})/0.35)` : `${y}`;
    let s = `drawtext=fontfile=${font}:textfile=${f}:expansion=${ekspansi ? 'normal' : 'none'}:fontsize=${ukuran}:fontcolor=${warna(color, colorA)}:x=${x}:y='${yEx}'`;
    if (yAlign) s += `:y_align=${yAlign}`;
    if (box) s += `:box=1:boxcolor=${warna(box, boxA)}:boxborderw=${typeof border === 'string' ? border : px(border)}`;
    if (garis) s += `:borderw=${garis}:bordercolor=${warna(warnaGaris, garisA)}`;
    if (bayangan) s += `:shadowcolor=0x000000@${typeof bayangan === 'number' ? bayangan : 0.35}:shadowx=${px(2)}:shadowy=${px(3)}`;
    s += `:enable='between(t,${a.toFixed(2)},${b.toFixed(2)})':alpha='${alpha}'`;
    filter.push(s);
  }
  // Blok teks multi-baris: dibungkus menurut lebar huruf sebenarnya, baris dibuat serata mungkin,
  // dan kotak tiap baris sama tinggi. opsi.zona = [atas, bawah] → blok dipusatkan (dan dikecilkan bila perlu) di zona itu.
  function blok(teks, opsi) {
    const font = opsi.font || FONT_BOLD;
    const bh = opsi.border != null ? opsi.border : 12;
    const bv = opsi.borderV != null ? opsi.borderV : 5;
    const jarak = px(opsi.jarak != null ? opsi.jarak : 6);
    const maksLebar = W - 2 * TEPI - 2 * px(bh);
    const ukur = (size) => {
      const r = susunBaris(teks, { font, size, maksLebar, maksBaris: opsi.maksBaris || 2 });
      const tb = Math.ceil(efek.tinggiFont(font, px(r.size))) + 2 * px(bv) + jarak;
      return { ...r, tb, tinggi: r.baris.length * tb - jarak };
    };
    let r = ukur(opsi.size || 40);
    const ruang = opsi.zona ? opsi.zona[1] - opsi.zona[0] : Infinity;
    for (let i = 0; i < 4 && r.tinggi > ruang; i++) r = ukur(r.size * Math.max(0.6, ruang / r.tinggi));
    const y0 = opsi.zona ? Math.round((opsi.zona[0] + opsi.zona[1]) / 2 - r.tinggi / 2) + px(bv) : opsi.y;
    r.baris.forEach((l, i) => baris(l, { ...opsi, font, size: r.size, border: `${px(bv)}|${px(bh)}`, yAlign: 'font', y: y0 + i * r.tb, a: opsi.a + i * 0.08 }));
  }
  return { baris, blok, filter };
}

/**
 * Susun teks menjadi baris yang muat di maksLebar (piksel) dengan font & ukuran (basis 720) tertentu.
 * Urutan pilihan: tetap satu baris per paragraf dengan font sedikit dikecilkan (≤12%) → dibungkus seimbang
 * (tanpa kata yatim) → font dikecilkan bertahap sampai jumlah baris ≤ maksBaris.
 */
function susunBaris(teks, { font, size, maksLebar, maksBaris = 2 }) {
  const paragraf = String(teks).split('\n').map((l) => l.trim()).filter(Boolean);
  const lebar = (t, s) => efek.ukurTeks(t, font, px(s));
  for (let s = size; s >= size * 0.88 - 1e-9; s -= size * 0.02) {
    if (paragraf.every((p) => lebar(p, s) <= maksLebar)) return { baris: paragraf, size: s };
  }
  const bungkusUkur = (p, s) => {
    const kata = p.split(/\s+/);
    for (let n = 2; n < kata.length; n++) {
      const b = bagiRata(kata, n, (t) => lebar(t, s));
      if (b.every((l) => lebar(l, s) <= maksLebar)) return b;
    }
    return kata;
  };
  const batas = Math.max(maksBaris, paragraf.length);
  let hasil = null;
  for (let s = size; s >= size * 0.7 - 1e-9; s -= size * 0.04) {
    hasil = { baris: paragraf.flatMap((p) => (lebar(p, s) <= maksLebar ? [p] : bungkusUkur(p, s))), size: s };
    if (hasil.baris.length <= batas) return hasil;
  }
  return hasil;
}

/** g: {aksen, teks, kotak, teksKotak, bold, semi} — lihat gayaTeks(). letak: hasil tataLetak(). */
function gayaOverlay(peran, g, letak = tataLetak()) {
  if (typeof g === 'string' || !g) g = gayaTeks(g || '#F4A261', null);
  const judul = { zona: letak.judul, maksBaris: 2 };
  const bawah = { zona: letak.bawah };
  if (peran === 'harga') return { ...bawah, maksBaris: 2, size: 58, font: g.bold, color: g.teks, box: '#000000', boxA: 0.62, border: 20, borderV: 6 };
  if (peran === 'cta') return { ...bawah, maksBaris: 3, size: 44, font: g.bold, color: g.teksKotak, box: g.kotak, boxA: 0.96, border: 20, borderV: 6 };
  if (peran === 'testimoni') return { ...bawah, maksBaris: 3, size: 34, font: g.semi, color: '#FFFFFF', box: '#000000', boxA: 0.6, border: 14 };
  if (peran === 'hook') return { ...judul, size: 48, font: g.bold, color: '#FFFFFF', box: '#000000', boxA: 0.55, border: 16 };
  return { ...judul, size: 40, font: g.semi, color: '#FFFFFF', box: '#000000', boxA: 0.55, border: 14 };
}

/** Peran adegan yang teksnya tampil di zona bawah (menggantikan subtitle adegan itu). */
const PERAN_BAWAH = ['harga', 'cta', 'testimoni'];

/** Warna & font teks overlay: dari gaya storyboard, ditimpa merek toko bila ada. */
function gayaTeks(aksen, merek) {
  const p = merek && merek.palet;
  return {
    teks: p ? p.teks : aksen, kotak: p ? p.kotak : aksen, teksKotak: p ? p.teksKotak : '#1B1B1B',
    bold: merek ? merek.font.bold : FONT_BOLD, semi: merek ? merek.font.semi : FONT_SEMI,
  };
}

/** Ukuran zona merek di bawah: {atas, lw, lh, th, jarak} atau null bila tidak ada logo/nama. */
async function zonaMerek(merek, { bawah = px(28) } = {}) {
  if (!merek) return null;
  let lw = 0;
  let lh = 0;
  if (merek.logo) {
    const meta = await sharp(merek.logo).metadata();
    const maks = Math.round(W * merek.lebar);
    const s = Math.min(maks / meta.width, maks / meta.height);
    lw = Math.max(2, Math.round((meta.width * s) / 2) * 2);
    lh = Math.max(2, Math.round((meta.height * s) / 2) * 2);
  }
  const th = merek.nama_toko ? px(UKURAN_NAMA * 1.3) : 0;
  const jarak = lw && merek.nama_toko ? px(8) : 0;
  const tinggi = lh + jarak + th;
  if (!tinggi) return null;
  return { atas: H - bawah - tinggi, lw, lh, th, jarak };
}
const UKURAN_NAMA = 26;

/**
 * Lapisan merek di zona bawah: logo (input gambar terpisah) + nama toko di bawahnya.
 * Mengembalikan {atas, logo} — `atas` = batas atas zona merek agar subtitle bisa digeser naik.
 */
async function lapisanMerek(merek, tx, { durasi, samping = px(28), bawah = px(28), a = 0, b = durasi + 1 }) {
  const z = await zonaMerek(merek, { bawah });
  if (!z) return null;
  const { atas, lw, lh, jarak } = z;
  const nama = merek.nama_toko;
  const pos = merek.posisi;
  if (nama) {
    const x = pos === 'kiri-bawah' ? String(samping) : pos === 'tengah-bawah' ? '(w-text_w)/2' : `w-text_w-${samping}`;
    tx.baris(nama, { y: atas + lh + jarak, x, a, b, size: UKURAN_NAMA, font: merek.font.semi, color: '#FFFFFF', box: null, slide: 0, fade: 0.3, alphaTetap: a > 0 || b < durasi ? false : merek.opasitas, op: merek.opasitas, bayangan: true });
  }
  const xLogo = pos === 'kiri-bawah' ? samping : pos === 'tengah-bawah' ? Math.round((W - lw) / 2) : W - samping - lw;
  return { atas, logo: lw ? { file: merek.logo, lw, lh, x: xLogo, y: atas, op: merek.opasitas } : null };
}

/** Filter overlay logo: [masuk] + input gambar ke-idx → [keluar]. `waktu` = [mulai, selesai] bila logo tidak tampil sepanjang video. */
function filterLogo(l, idx, masuk, keluar, akhir = '', waktu = null) {
  const en = waktu ? `:enable='between(t,${waktu[0].toFixed(2)},${waktu[1].toFixed(2)})'` : '';
  return [
    `[${idx}:v]scale=${l.lw}:${l.lh},format=rgba,colorchannelmixer=aa=${l.op}[logo]`,
    `[${masuk}][logo]overlay=${l.x}:${l.y}:format=auto${en}${akhir}[${keluar}]`,
  ];
}

// Subtitle dinaikkan bila zona bawah dipakai merek (2 baris subtitle + jarak).
const ySubtitle = (zona, baris = px(50)) => (zona ? Math.min(Math.round(H * 0.79), zona.atas - px(16) - baris * 2) : Math.round(H * 0.79));

/** Subtitle biasa (kotak hitam per baris, tinggi kotak seragam) atau karaoke (kata aktif disorot warna merek). */
function tulisSubtitle(tx, cues, { y, karaoke, g }) {
  if (karaoke) return efek.subtitleKaraoke(tx, cues, { y, font: FONT_BOLD, g });
  const tb = TINGGI_SUBTITLE_BIASA;
  for (const c of cues) {
    c.teks.split('\n').forEach((l, i) => tx.baris(l, { y: y + i * tb, a: c.mulai, b: c.selesai, size: UKURAN_SUBTITLE_BIASA, font: FONT_SEMI, box: '#000000', boxA: 0.6, border: `${px(5)}|${px(12)}`, yAlign: 'font', fade: 0.08, slide: 0 }));
  }
}
const UKURAN_SUBTITLE_BIASA = 28;
const TINGGI_SUBTITLE_BIASA = Math.ceil(efek.tinggiFont(FONT_SEMI, px(UKURAN_SUBTITLE_BIASA))) + px(10) + px(4);

/** Siapkan efek merek (intro/outro) & teks merek. Mengembalikan {ef, zona}. */
async function siapkanMerek(merek, tx, durasi, opsiZona = {}) {
  const ef = efek.jadwal(merek, durasi);
  const zona = await lapisanMerek(merek, tx, { durasi, ...opsiZona, a: ef.introSelesai, b: ef.outro ? ef.outroMulai : durasi + 1 });
  return { ef, zona };
}

/**
 * Rantai video bersama: [dasar] → intro/outro → teks → logo watermark → stiker → [vout].
 * Intro/outro di bawah teks agar hook/CTA/subtitle tetap terbaca di atas latar yang digelapkan.
 * args/fc diisi di tempat; mengembalikan indeks input berikutnya.
 */
async function rangkaiVideo({ dir, dasar, teks, zona, ef, merek, stiker = null, g, durasi, args, fc, idx, keluar = 'vout', progres = false, letak = null, sorot = null }) {
  fc.push(`${dasar}[b0]`);
  let cur = 'b0';
  if (ef.intro) {
    const it = await efek.buatIntro(merek, zona, dir);
    args.push('-framerate', String(FPS), '-i', it.pola);
    fc.push(`[${cur}][${idx}:v]overlay=0:0:eof_action=pass:format=auto[b1]`);
    cur = 'b1';
    idx += 1;
  }
  if (ef.outro) {
    const ot = await efek.buatOutro(merek, dir);
    args.push('-framerate', String(FPS), '-i', ot.pola);
    fc.push(`[${idx}:v]setpts=PTS-STARTPTS+${ef.outroMulai.toFixed(2)}/TB[oseq]`, `[${cur}][oseq]overlay=0:0:eof_action=pass:format=auto[b2]`);
    cur = 'b2';
    idx += 1;
  }
  if (sorot) {
    // Kotak sorot subtitle reel (deret PNG lewat concat) tepat di bawah teks.
    args.push('-f', 'concat', '-safe', '0', '-i', sorot.daftar);
    fc.push(`[${cur}][${idx}:v]overlay=0:${sorot.y}:format=auto:eof_action=pass[b3]`);
    cur = 'b3';
    idx += 1;
  }
  fc.push(`[${cur}]${teks.length ? teks.join(',') : 'null'}[vt]`);
  cur = 'vt';
  if (zona && zona.logo) {
    args.push('-i', zona.logo.file);
    const waktu = ef.intro || ef.outro ? [ef.introSelesai, ef.outro ? ef.outroMulai : durasi + 1] : null;
    fc.push(...filterLogo(zona.logo, idx, cur, 'vl', '', waktu));
    cur = 'vl';
    idx += 1;
  }
  if (stiker) {
    const font = merek ? merek.font.bold : FONT_BOLD;
    const st = await efek.buatStiker(stiker, { font, g, out: path.join(dir, 'stiker.png') });
    const a = Math.max(0.8, ef.introSelesai + 0.2);
    const b = ef.outro ? ef.outroMulai : durasi;
    if (b - a > 1) {
      args.push('-loop', '1', '-framerate', String(FPS), '-t', durasi.toFixed(2), '-i', 'stiker.png');
      const x = W - st.w + st.margin - px(22);
      const y0 = (letak ? letak.judul[1] + px(24) : Math.round(H * 0.25)) - st.margin;
      // Muncul jatuh-memantul, lalu bergoyang pelan terus-menerus.
      fc.push(`[${idx}:v]format=rgba,rotate=a='0.05*sin(2*PI*0.7*t)':c=none:ow=iw:oh=ih,fade=t=in:st=${a.toFixed(2)}:d=0.2:alpha=1,fade=t=out:st=${(b - 0.25).toFixed(2)}:d=0.25:alpha=1[stk]`);
      fc.push(`[${cur}][stk]overlay=x=${x}:y='${y0}-${px(70)}*exp(-7*max(0,t-${a.toFixed(2)}))*cos(13*max(0,t-${a.toFixed(2)}))':format=auto:enable='between(t,${a.toFixed(2)},${b.toFixed(2)})'[vs]`);
      cur = 'vs';
      idx += 1;
    }
  }
  if (progres) {
    // Bar progres tipis di tepi atas (warna merek/gaya) — penonton tahu videonya singkat.
    const tb = px(6);
    fc.push(`[${cur}]drawbox=x=0:y=0:w=iw:h=${tb}:color=0x000000@0.3:t=fill[vpb]`);
    fc.push(`color=c=${warna(g.kotak, 0.95)}:s=${W}x${tb}:r=${FPS}:d=${durasi.toFixed(2)},format=rgba[pbar]`);
    fc.push(`[vpb][pbar]overlay=x='-w+w*min(1,t/${durasi.toFixed(2)})':y=0:format=auto[vp]`);
    cur = 'vp';
  }
  fc.push(`[${cur}]format=yuv420p[${keluar}]`);
  return idx;
}

/**
 * Komposisi akhir: teks overlay, subtitle, label, merek toko, voice-over, dan musik.
 * overlay: [{teks, peran, mulai, selesai}], cues: [{mulai, selesai, teks}], voice: [{file, mulai}]
 * merek: hasil merek.untukRender() atau null. karaoke: subtitle kata-per-kata. stiker: baris teks stiker promo (efek.teksStiker) atau null.
 * sinematik: hasil efek.rencanaSinematik() atau null (grade, kilau, kilap, teks pop, bar progres).
 * letak: hasil tataLetak() yang sama dengan saat bingkai foto dibuat (bawaan: dihitung dari zona merek).
 * Judul tampil di zona atas; harga/ajakan/testimoni dan subtitle di zona bawah, tidak pernah di atas foto.
 */
async function komposisi({ dir, video, durasi, overlay = [], cues = [], label = {}, voice = [], musik = null, aksen = '#F4A261', merek = null, karaoke = false, stiker = null, sinematik = null, letak = null, out, onProgress }) {
  salinFont(dir, merek);
  const tx = pembuatTeks(dir);
  const g = gayaTeks(aksen, merek);
  const pop = (peran) => !!(sinematik && sinematik.pop.includes(peran));
  const { ef, zona } = await siapkanMerek(merek, tx, durasi);
  letak = letak || tataLetak({ zonaAtas: zona && zona.atas });
  for (const o of overlay) if (o.teks) tx.blok(o.teks, { ...gayaOverlay(o.peran, g, letak), a: o.mulai, b: o.selesai, pop: pop(o.peran) });
  tulisSubtitle(tx, cues, { y: letak.bawah[0] + px(6), karaoke, g });
  if (label.demo) tx.baris(label.demo === true ? 'DATA CONTOH' : label.demo, { y: px(24), x: String(px(24)), a: 0, b: durasi + 1, size: 20, font: FONT_SEMI, color: '#FFFFFF', box: '#C2414B', boxA: 0.9, border: 8, slide: 0, alphaTetap: true });
  if (label.ai) tx.baris('Dibuat dengan bantuan AI', { y: px(24), x: `w-text_w-${px(24)}`, a: 0, b: durasi + 1, size: 20, font: FONT_SEMI, color: '#FFFFFF', box: '#1B1B1B', boxA: 0.7, border: 8, slide: 0, alphaTetap: true });

  const args = ['-i', video];
  const fc = [];
  let idx = 1;
  let dasar = '[0:v]null';
  if (sinematik) {
    idx = await efek.lapisanSinematik({ sin: sinematik, dir, durasi, args, fc, idx });
    dasar = '[sin]null';
  }
  idx = await rangkaiVideo({ dir, dasar, teks: tx.filter, zona, ef, merek, stiker, g, durasi, args, fc, idx, progres: !!(sinematik && sinematik.progres), letak });
  let musikLabel = null;
  if (musik) {
    args.push('-i', musik);
    fc.push(`[${idx}:a]atrim=0:${durasi.toFixed(2)},asetpts=PTS-STARTPTS,volume=0.55,aformat=channel_layouts=stereo[mus]`);
    musikLabel = 'mus';
    idx += 1;
  }
  const vo = [];
  for (const v of voice) {
    args.push('-i', v.file);
    const ms = Math.max(0, Math.round(v.mulai * 1000));
    fc.push(`[${idx}:a]aformat=sample_rates=44100:channel_layouts=stereo,adelay=${ms}|${ms}[v${idx}]`);
    vo.push(`[v${idx}]`);
    idx += 1;
  }
  const akhir = `afade=t=out:st=${Math.max(0, durasi - 1.2).toFixed(2)}:d=1.2,atrim=0:${durasi.toFixed(2)}`;
  if (vo.length) {
    fc.push(`${vo.join('')}amix=inputs=${vo.length}:normalize=0:dropout_transition=0[voall]`);
    if (musikLabel) {
      fc.push('[voall]asplit=2[vo1][vo2]');
      fc.push(`[${musikLabel}][vo1]sidechaincompress=threshold=0.02:ratio=10:attack=15:release=400[duck]`);
      fc.push(`[duck][vo2]amix=inputs=2:normalize=0:duration=first,${akhir}[aout]`);
    } else {
      fc.push(`[voall]apad,${akhir}[aout]`);
    }
  } else if (musikLabel) {
    fc.push(`[${musikLabel}]${akhir}[aout]`);
  } else {
    fc.push(`anullsrc=r=44100:cl=stereo,${akhir}[aout]`);
  }
  fs.writeFileSync(path.join(dir, 'filter.txt'), fc.join(';\n'), 'utf8');
  args.push('-filter_complex_script', 'filter.txt', '-map', '[vout]', '-map', '[aout]', ...ENC, '-c:a', 'aac', '-b:a', '160k', '-t', durasi.toFixed(2), '-movflags', '+faststart', out);
  await ff.run(args, { cwd: dir, onProgress, total: durasi });
  return out;
}

async function poster(video, out, detik = 1) {
  await ff.run(['-ss', String(detik), '-i', video, '-frames:v', '1', '-vf', `scale=${Math.round(W / 2)}:-2`, out]);
  return out;
}

/**
 * potong_video(video, rentang): potong video mentah menjadi klip 9:16 + subtitle. sinematik: hasil efek.rencanaPotong() atau null.
 * Gaya karaoke = gaya reel: potongan pendek satu baris, teks putih bergaris, kata aktif disorot kotak bulat.
 * Gaya estetik (estetik=true): italic serif kecil + kata besar tebal di tengah layar (lihat efek.subtitleEstetik).
 * gaya menggantikan flag karaoke/estetik bila diisi.
 * Video tegak (rasio ≤ 0,8) mengisi penuh layar; video mendatar tetap utuh di atas latar buram agar isinya tidak terpotong.
 * reframe (opsional): 'blur' = selalu utuh di atas latar buram; 'kiri' | 'tengah' | 'kanan' = crop penuh 9:16 digeser ke posisi itu.
 * Tanpa reframe/'otomatis' perilakunya sama seperti di atas.
 */
function filterReframe(rasio, reframe) {
  const isi = (x) => `[0:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H}:${x}:(ih-oh)/2,fps=${FPS},setsar=1`;
  const blur = `[0:v]split[a][b];[a]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},boxblur=25:2[bg];` +
    `[b]scale=${W}:${H}:force_original_aspect_ratio=decrease[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,fps=${FPS},setsar=1`;
  const posisi = { kiri: '0', tengah: '(iw-ow)/2', kanan: 'iw-ow' };
  if (reframe === 'blur') return blur;
  if (posisi[reframe]) return isi(posisi[reframe]);
  return rasio && rasio <= 0.8 ? `[0:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},fps=${FPS},setsar=1` : blur;
}

async function potongVideo({ video, mulai, durasi, dir, out, cues = [], merek = null, karaoke = false, estetik = false, gaya = null, sinematik = null, reframe = null, onProgress }) {
  const gayaSub = gaya || (estetik ? 'estetik' : karaoke ? 'karaoke' : 'biasa');
  const fontGaya = { estetik: [efek.ESTETIK.kecil, efek.ESTETIK.besar], tegas: [efek.TEGAS.font], neon: [efek.NEON.font], ketik: [efek.KETIK.font], paduan: [efek.PADUAN.kuas, efek.PADUAN.ramping], klasik: [efek.KLASIK.font], manis: [efek.MANIS.font], kinetik: [efek.KINETIK.tebal, efek.KINETIK.kuas], coret: [efek.CORET.font] };
  salinFont(dir, merek, fontGaya[gayaSub] || []);
  const tx = pembuatTeks(dir);
  const g = gayaTeks('#F4A261', merek);
  const { ef, zona } = await siapkanMerek(merek, tx, durasi);
  const aksen = merek && merek.palet ? g.kotak : null;
  // Batas bawah teks: di atas zona merek bila ada.
  const diAtasMerek = (yIdeal, tinggi) => Math.round(zona ? Math.min(yIdeal, zona.atas - px(24) - tinggi) : yIdeal);
  let sorot = null;
  // Subtitle di sepertiga bawah layar (di bawah video mendatar yang berada di tengah), bukan menutupi isi video.
  if (gayaSub === 'estetik') {
    efek.subtitleEstetik(tx, efek.rencanaEstetik(efek.pecahEstetik(cues), { aksen }), { y: diAtasMerek(H * 0.78, px(30)) });
  } else if (gayaSub === 'tegas') {
    efek.subtitleTegas(tx, cues, { y: diAtasMerek(H * 0.8, px(30)), ...(aksen ? { sorot: aksen } : {}) });
  } else if (gayaSub === 'neon') {
    efek.subtitleNeon(tx, cues, { y: diAtasMerek(H * 0.8, px(30)), aksen });
  } else if (gayaSub === 'ketik') {
    efek.subtitleKetik(tx, cues, { y: diAtasMerek(H * 0.78, Math.ceil(efek.tinggiFont(efek.KETIK.font, px(efek.KETIK.ukuran))) + px(16)), aksen });
  } else if (gayaSub === 'paduan') {
    efek.subtitlePaduan(tx, cues, { y: diAtasMerek(H * 0.77, Math.ceil(efek.tinggiFont(efek.PADUAN.ramping, px(efek.PADUAN.ukuranRamping))) + px(12)) });
  } else if (gayaSub === 'tangga') {
    efek.subtitleTangga(tx, cues, { y: diAtasMerek(H * 0.82, px(20)) });
  } else if (gayaSub === 'maroon') {
    efek.subtitleMaroon(tx, cues, { y: diAtasMerek(H * 0.78, Math.ceil(efek.tinggiFont(efek.MAROON.font, px(efek.MAROON.ukuran))) + px(16)) });
  } else if (gayaSub === 'klasik') {
    efek.subtitleKlasik(tx, cues, { y: diAtasMerek(H * 0.8, px(20)) });
  } else if (gayaSub === 'manis') {
    efek.subtitleManis(tx, cues, { y: diAtasMerek(H * 0.8, px(30)), aksen });
  } else if (gayaSub === 'jumbo') {
    efek.subtitleJumbo(tx, cues, { y: diAtasMerek(H * 0.8, px(30)) });
  } else if (gayaSub === 'kinetik') {
    efek.subtitleKinetik(tx, cues, { y: diAtasMerek(H * 0.75, px(90)) });
  } else if (gayaSub === 'coret') {
    efek.subtitleCoret(tx, cues, { y: diAtasMerek(H * 0.8, px(30)) });
  } else if (gayaSub === 'karaoke') {
    const potongan = efek.pecahReel(cues, { font: FONT_BOLD });
    const tinggi = Math.ceil(efek.tinggiFont(FONT_BOLD, px(efek.UKURAN_REEL)));
    const y = diAtasMerek(H * 0.74, tinggi);
    sorot = await efek.subtitleReel(tx, potongan, { y, font: FONT_BOLD, dir, durasi, ...(aksen ? { sorot: g.kotak, teksSorot: g.teksKotak } : {}) });
  } else {
    tulisSubtitle(tx, cues, { y: ySubtitle(zona, TINGGI_SUBTITLE_BIASA), karaoke: false, g });
  }
  const info = await ff.probe(video);
  let dasar = filterReframe(info.rasio, reframe);
  const args = ['-ss', mulai.toFixed(2), '-t', durasi.toFixed(2), '-i', video];
  const fc = [];
  let idx = 1;
  if (sinematik) {
    fc.push(`${dasar}${sinematik.hentak ? ',' + efek.filterHentak(FPS, W, H) + ',setsar=1' : ''}[pv]`);
    idx = await efek.lapisanSinematik({ sin: sinematik, dir, durasi, args, fc, idx, masuk: 'pv' });
    dasar = '[sin]null';
  }
  await rangkaiVideo({ dir, dasar, teks: tx.filter, zona, ef, merek, g, durasi, args, fc, idx, keluar: 'v', progres: !!(sinematik && sinematik.progres), sorot });
  fs.writeFileSync(path.join(dir, 'filter.txt'), fc.join(';\n'), 'utf8');
  args.push('-filter_complex_script', 'filter.txt', '-map', '[v]');
  if (info.adaAudio) args.push('-map', '0:a:0', '-c:a', 'aac', '-b:a', '160k');
  args.push(...ENC, '-t', durasi.toFixed(2), '-movflags', '+faststart', out);
  await ff.run(args, { cwd: dir, onProgress, total: durasi });
  return out;
}

module.exports = { siapkanBingkai, tataLetak, zonaMerek, susunBaris, gayaOverlay, PERAN_BAWAH, renderAdeganFoto, normalisasiKlip, susunSlideshow, gabungKlip, komposisi, poster, potongVideo, filterReframe, salinFont, pembuatTeks, lapisanMerek, filterLogo, gayaTeks, warna, px, W, H, FONT_BOLD, FONT_SEMI, ENC };
