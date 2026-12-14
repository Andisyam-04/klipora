// Bima Santoso — Sutradara Video.
// Semua teks dibangun HANYA dari data produk pengguna (tidak mengarang fitur/klaim).
const { AI_CLIP_MIN, AI_CLIP_MAX, AI_CLIP_MAX_PER_VIDEO, AI_MAX_REGENERATE } = require('../config');
const { KATA_PER_DETIK, kataUcap } = require('../providers/tts');

// ragam: transisi xfade bergiliran antaradegan bila efek sinematik aktif.
const GAYA = {
  hangat: { transisi: 'fade', T: 0.5, aksen: '#F4A261', zoom: 0.1, suasana: 'hangat', ragam: ['smoothleft', 'circleopen', 'fade', 'smoothup', 'radial'] },
  energik: { transisi: 'smoothleft', T: 0.35, aksen: '#FFD60A', zoom: 0.12, suasana: 'energik', ragam: ['zoomin', 'smoothleft', 'fadewhite', 'slideup', 'smoothright', 'wipetl'] },
  elegan: { transisi: 'dissolve', T: 0.6, aksen: '#E9D8A6', zoom: 0.08, suasana: 'elegan', ragam: ['fadeblack', 'smoothup', 'circleopen', 'dissolve', 'horzopen'] },
  minimalis: { transisi: 'fade', T: 0.4, aksen: '#FFFFFF', zoom: 0.06, suasana: 'tenang', ragam: ['fade', 'smoothleft', 'smoothup', 'smoothright'] },
};

/** Transisi masuk adegan (adegan 1: null). Storyboard lama tanpa a.transisi tetap mendapat ragam bila sinematik. */
function transisiAdegan(sb, a) {
  if (a.no === 1) return null;
  if (a.transisi) return a.transisi;
  const G = GAYA[sb.gaya] || GAYA.hangat;
  if (sb.sinematik === false) return sb.transisi;
  return G.ragam[(a.no - 2 + (sb.varian || 0)) % G.ragam.length];
}
const TUJUAN = ['promo', 'resep', 'testimoni', 'diskon', 'edukasi'];
const GERAKAN = ['zoom-in', 'geser-kanan', 'zoom-out', 'geser-kiri'];
const GERAKAN_AI = {
  'zoom-in': 'Slow, gentle camera push-in toward the product',
  'zoom-out': 'Slow camera pull-back that reveals the whole product',
  'geser-kanan': 'Slow, smooth camera slide from left to right',
  'geser-kiri': 'Slow, smooth camera slide from right to left',
  orbit: 'Very slow partial orbit around the product',
  cahaya: 'Static camera while soft light gently sweeps across the product',
};

function rupiah(n) {
  const v = Math.round(Number(n) || 0);
  return 'Rp' + v.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function kalimat(teks) {
  return String(teks || '').split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
}

function pendek(teks, maks) {
  const t = String(teks || '').trim();
  if (t.length <= maks) return t;
  const cut = t.slice(0, maks - 1);
  return cut.slice(0, cut.lastIndexOf(' ') > maks * 0.5 ? cut.lastIndexOf(' ') : cut.length).replace(/[,;:]$/, '') + '…';
}

// Potong narasi agar muat di durasi adegan (tidak menambah kata baru).
function muatkan(teks, maksKata) {
  const kata = String(teks || '').trim().split(/\s+/).filter(Boolean);
  if (kata.length <= maksKata) return kata.join(' ');
  const kal = kalimat(teks);
  let hasil = '';
  for (const k of kal) {
    const coba = (hasil ? hasil + ' ' : '') + k;
    if (coba.split(/\s+/).length > maksKata) break;
    hasil = coba;
  }
  if (hasil) return hasil;
  return kata.slice(0, Math.max(1, maksKata)).join(' ').replace(/[,;:]$/, '') + '.';
}

const T_ = {
  id: {
    hook: {
      promo: (n) => [`Ini dia ${n}.`, `Sudah pernah coba ${n}?`, `Yuk lihat ${n} lebih dekat.`],
      resep: (n) => [`Begini cara membuat ${n}.`, `Penasaran cara membuat ${n}?`, `Yuk intip proses membuat ${n}.`],
      testimoni: (n) => [`Kata pelanggan tentang ${n}.`, `Ini cerita pelanggan ${n}.`, `Apa kata mereka soal ${n}?`],
      diskon: (n) => [`Ada harga spesial untuk ${n}!`, `Jangan lewatkan promo ${n}.`, `Promo ${n} sedang berlangsung!`],
      edukasi: (n) => [`Tahukah kamu tentang ${n}?`, `Kenali ${n} lebih dalam.`, `Fakta singkat tentang ${n}.`],
    },
    bahan: (b) => `Bahannya: ${b.join(', ')}.`,
    langkah: (i, s) => `Langkah ${i}: ${s}`,
    testi: (nama, t) => `${nama || 'Pelanggan kami'} bilang, "${t}"`,
    harga: (h) => `Harganya ${h}.`,
    hargaDiskon: (a, h) => `Dari ${a}, sekarang ${h}.`,
    periode: (p) => `Promo berlaku ${p}.`,
    cta: (c, toko) => (c ? `Pesan sekarang. ${c}` : `Pesan sekarang${toko ? ' di ' + toko : ''}.`),
    ctaLayar: 'Pesan sekarang!',
    langkahLayar: (i) => `Langkah ${i}`,
    bahanLayar: 'Bahan',
    hasilLayar: 'Hasilnya',
    dariLayar: (a) => `Dari ${a}`,
    jadiLayar: (h) => `Jadi ${h}`,
  },
  en: {
    hook: {
      promo: (n) => [`Meet ${n}.`, `Have you tried ${n}?`, `Take a closer look at ${n}.`],
      resep: (n) => [`Here is how ${n} is made.`, `Curious how to make ${n}?`, `A peek at how ${n} is made.`],
      testimoni: (n) => [`What customers say about ${n}.`, `A customer story about ${n}.`, `Hear what they say about ${n}.`],
      diskon: (n) => [`Special price for ${n}!`, `Don't miss the ${n} promo.`, `The ${n} promo is on now!`],
      edukasi: (n) => [`Did you know about ${n}?`, `Get to know ${n}.`, `Quick facts about ${n}.`],
    },
    bahan: (b) => `Ingredients: ${b.join(', ')}.`,
    langkah: (i, s) => `Step ${i}: ${s}`,
    testi: (nama, t) => `${nama || 'Our customer'} said, "${t}"`,
    harga: (h) => `The price is ${h}.`,
    hargaDiskon: (a, h) => `From ${a}, now ${h}.`,
    periode: (p) => `Promo valid ${p}.`,
    cta: (c, toko) => (c ? `Order now. ${c}` : `Order now${toko ? ' at ' + toko : ''}.`),
    ctaLayar: 'Order now!',
    langkahLayar: (i) => `Step ${i}`,
    bahanLayar: 'Ingredients',
    hasilLayar: 'The result',
    dariLayar: (a) => `From ${a}`,
    jadiLayar: (h) => `Now ${h}`,
  },
};

function validasiBrief(brief) {
  const galat = [];
  const p = brief.produk || {};
  if (!TUJUAN.includes(brief.tujuan)) galat.push('Tujuan tidak valid');
  if (!p.nama || !String(p.nama).trim()) galat.push('Nama produk wajib diisi');
  const foto = brief.foto || [];
  if (foto.length < 3 || foto.length > 10) galat.push('Unggah 3 sampai 10 foto');
  if (foto.some((f) => !f.izin)) galat.push('Semua foto harus milik Anda atau sudah diizinkan');
  if (![15, 30, 45].includes(Number(brief.durasi))) galat.push('Durasi harus 15, 30, atau 45 detik');
  if (brief.tujuan === 'diskon' && !(Number(p.harga_awal) > Number(p.harga) && Number(p.harga) > 0)) galat.push('Tujuan diskon butuh harga awal yang lebih besar dari harga promo');
  if (brief.tujuan === 'testimoni' && !(p.testimoni && p.testimoni.teks && p.testimoni.izin)) galat.push('Tujuan testimoni butuh teks testimoni asli yang sudah diizinkan pemberinya');
  if (brief.tujuan === 'resep' && !(p.langkah || []).length) galat.push('Tujuan cara pembuatan/resep butuh minimal 1 langkah');
  return galat;
}

// Kumpulan adegan konten sesuai tujuan; adegan dilewati bila datanya tidak ada.
function kontenAdegan(brief, varian) {
  const p = brief.produk;
  const L = T_[brief.bahasa === 'en' ? 'en' : 'id'];
  const nama = String(p.nama).trim();
  const hooks = L.hook[brief.tujuan](nama);
  const hook = hooks[varian % hooks.length];
  const temaLayar = brief.tema ? `${brief.tema} • ` : '';
  const out = [{ peran: 'hook', teks_layar: pendek(temaLayar + nama, 40), narasi: hook, wajib: true }];
  const desk = kalimat(p.deskripsi);
  const keung = (p.keunggulan || []).filter(Boolean);
  const harga = Number(p.harga) > 0;
  const hargaAdegan = () => {
    if (!harga) return null;
    if (Number(p.harga_awal) > Number(p.harga)) {
      return { peran: 'harga', teks_layar: `${L.dariLayar(rupiah(p.harga_awal))}\n${L.jadiLayar(rupiah(p.harga))}`, narasi: L.hargaDiskon(rupiah(p.harga_awal), rupiah(p.harga)), wajib: true };
    }
    return { peran: 'harga', teks_layar: rupiah(p.harga), narasi: L.harga(rupiah(p.harga)), wajib: true };
  };
  const tambah = (x) => x && out.push(x);

  if (brief.tujuan === 'resep') {
    if ((p.bahan || []).length) tambah({ peran: 'bahan', teks_layar: L.bahanLayar, narasi: L.bahan(p.bahan) });
    (p.langkah || []).forEach((s, i) => tambah({ peran: 'langkah', teks_layar: L.langkahLayar(i + 1), narasi: L.langkah(i + 1, s) }));
    if (desk[0]) tambah({ peran: 'hasil', teks_layar: L.hasilLayar, narasi: desk[0] });
    tambah(hargaAdegan());
  } else if (brief.tujuan === 'testimoni') {
    const t = p.testimoni;
    tambah({ peran: 'testimoni', teks_layar: `"${pendek(t.teks, 60)}"\n— ${t.nama || ''}`.trim(), narasi: L.testi(t.nama, t.teks), wajib: true });
    if (desk[0]) tambah({ peran: 'perkenalan', teks_layar: '', narasi: desk[0] });
    keung.slice(0, 2).forEach((k) => tambah({ peran: 'keunggulan', teks_layar: pendek(k, 34), narasi: k }));
    tambah(hargaAdegan());
  } else if (brief.tujuan === 'diskon') {
    if (desk[0]) tambah({ peran: 'perkenalan', teks_layar: '', narasi: desk[0] });
    tambah(hargaAdegan());
    if (p.periode_promo) tambah({ peran: 'periode', teks_layar: pendek(p.periode_promo, 34), narasi: L.periode(p.periode_promo), wajib: true });
    keung.forEach((k) => tambah({ peran: 'keunggulan', teks_layar: pendek(k, 34), narasi: k }));
  } else if (brief.tujuan === 'edukasi') {
    desk.forEach((d, i) => tambah({ peran: i === 0 ? 'perkenalan' : 'fakta', teks_layar: '', narasi: d }));
    keung.forEach((k) => tambah({ peran: 'fakta', teks_layar: pendek(k, 34), narasi: k }));
    if ((p.bahan || []).length) tambah({ peran: 'bahan', teks_layar: L.bahanLayar, narasi: L.bahan(p.bahan) });
    tambah(hargaAdegan());
  } else {
    if (desk[0]) tambah({ peran: 'perkenalan', teks_layar: '', narasi: desk[0] });
    keung.forEach((k) => tambah({ peran: 'keunggulan', teks_layar: pendek(k, 34), narasi: k }));
    desk.slice(1).forEach((d) => tambah({ peran: 'detail', teks_layar: '', narasi: d }));
    tambah(hargaAdegan());
  }
  const ctaTeks = p.cara_pesan ? `${L.ctaLayar}\n${pendek(p.cara_pesan, 40)}` : L.ctaLayar;
  out.push({ peran: 'cta', teks_layar: ctaTeks, narasi: L.cta(p.cara_pesan, p.toko), wajib: true });
  return out;
}

function targetJumlahAdegan(durasi) {
  return Math.max(4, Math.min(10, Math.round(durasi / 4.2)));
}

function terapkanCatatan(brief, catatan) {
  const c = String(catatan || '').toLowerCase();
  const ubah = { ...brief };
  const log = [];
  if (/semangat|energik|cepat/.test(c)) { ubah.gaya = 'energik'; log.push('Gaya diganti menjadi energik'); }
  if (/tenang|santai|minimal/.test(c)) { ubah.gaya = 'minimalis'; log.push('Gaya diganti menjadi minimalis'); }
  if (/elegan|mewah/.test(c)) { ubah.gaya = 'elegan'; log.push('Gaya diganti menjadi elegan'); }
  if (/hangat/.test(c)) { ubah.gaya = 'hangat'; log.push('Gaya diganti menjadi hangat'); }
  if (/singkat|pendek|padat/.test(c)) { ubah.narasiPadat = true; log.push('Narasi dipadatkan'); }
  if (/tanpa musik/.test(c)) { ubah.tanpaMusik = true; log.push('Musik dimatikan'); }
  if (/tanpa (teks|tulisan)/.test(c)) { ubah.teksMinimal = true; log.push('Teks layar dikurangi'); }
  const m = /foto\s*(\d+)\s*(di\s*)?(awal|pertama|depan)/.exec(c);
  if (m) { ubah.fotoUtama = Number(m[1]) - 1; log.push(`Foto ${m[1]} dijadikan pembuka`); }
  if (/hook|pembuka/.test(c) || !log.length) log.push('Hook diganti dengan variasi lain');
  return { brief: ubah, log };
}

/**
 * buat_storyboard(brief, durasi)
 * brief: {tujuan, produk, foto:[{id,izin}], gaya, bahasa, mode:'slideshow'|'ai', tema?}
 */
function buatStoryboard(brief, durasi, opsi = {}) {
  const versi = opsi.versi || 1;
  const varian = opsi.varian != null ? opsi.varian : versi - 1;
  const gaya = GAYA[brief.gaya] ? brief.gaya : 'hangat';
  const G = GAYA[gaya];
  const T = G.T;
  const nFoto = brief.foto.length;
  let konten = kontenAdegan(brief, varian);
  const target = targetJumlahAdegan(durasi);
  // Pertahankan adegan wajib bila terlalu banyak.
  while (konten.length > target) {
    const idx = konten.map((k, i) => (!k.wajib ? i : -1)).filter((i) => i >= 0).pop();
    if (idx == null) break;
    konten.splice(idx, 1);
  }
  // Tambahkan adegan galeri (tanpa narasi) agar semua foto tampil.
  let galeri = 0;
  while (konten.length < Math.min(target, Math.max(nFoto, 4))) {
    konten.splice(konten.length - 1, 0, { peran: 'galeri', teks_layar: '', narasi: '' });
    galeri += 1;
  }
  const n = konten.length;
  // Urutan foto: foto utama dulu, lalu bergiliran.
  const urut = [...Array(nFoto).keys()];
  if (brief.fotoUtama != null && brief.fotoUtama >= 0 && brief.fotoUtama < nFoto) {
    urut.splice(urut.indexOf(brief.fotoUtama), 1);
    urut.unshift(brief.fotoUtama);
  }
  const fotoUntuk = (i, peran) => (peran === 'cta' && n > nFoto ? urut[0] : urut[i % nFoto]);

  // Tentukan adegan klip AI (hanya bila mode AI aktif).
  const maksAi = brief.mode === 'ai' ? Math.min(AI_CLIP_MAX_PER_VIDEO, durasi >= 45 ? 3 : durasi >= 30 ? 2 : 1) : 0;
  const prioritas = ['hook', 'perkenalan', 'keunggulan', 'hasil', 'detail', 'fakta', 'galeri', 'harga'];
  const aiIdx = new Set();
  for (const peran of prioritas) {
    konten.forEach((k, i) => { if (aiIdx.size < maksAi && k.peran === peran && !aiIdx.has(i)) aiIdx.add(i); });
  }

  // Alokasi durasi: total adegan dikurangi tumpang tindih transisi = durasi target.
  const tersedia = durasi + (n - 1) * T;
  const rate = KATA_PER_DETIK * (brief.narasiPadat ? 0.8 : 1);
  const minDur = konten.map((k, i) => {
    const kata = k.narasi ? kataUcap(k.narasi) : 0;
    let m = Math.max(2.4, kata / rate + T + 0.6);
    if (k.peran === 'hook') m = Math.max(m, 2.6);
    if (k.peran === 'cta') m = Math.max(m, 3.2);
    if (aiIdx.has(i)) m = Math.max(m, AI_CLIP_MIN);
    return m;
  });
  let dur = minDur.slice();
  let jumlah = dur.reduce((a, b) => a + b, 0);
  if (jumlah > tersedia) {
    // Terlalu panjang: pangkas narasi non-AI ke batas bawah 2.4 detik secara proporsional.
    const fleks = dur.map((d, i) => (aiIdx.has(i) ? 0 : d - 2.4));
    const totalFleks = fleks.reduce((a, b) => a + b, 0);
    const kurang = jumlah - tersedia;
    dur = dur.map((d, i) => d - (totalFleks > 0 ? (fleks[i] / totalFleks) * Math.min(kurang, totalFleks) : 0));
  } else {
    const sisa = tersedia - jumlah;
    const bobot = konten.map((k) => (k.peran === 'galeri' ? 0.6 : k.peran === 'hook' ? 0.5 : 1));
    const tb = bobot.reduce((a, b) => a + b, 0);
    dur = dur.map((d, i) => d + (sisa * bobot[i]) / tb);
  }
  // Batasi klip AI ke 4–10 detik, kembalikan selisih ke adegan lain.
  dur = dur.map((d, i) => (aiIdx.has(i) ? Math.min(AI_CLIP_MAX, Math.max(AI_CLIP_MIN, d)) : d));
  const selisih = tersedia - dur.reduce((a, b) => a + b, 0);
  const nonAi = dur.map((_, i) => i).filter((i) => !aiIdx.has(i));
  if (nonAi.length) nonAi.forEach((i) => { dur[i] += selisih / nonAi.length; });
  dur = dur.map((d) => Math.round(d * 100) / 100);
  const koreksi = Math.round((tersedia - dur.reduce((a, b) => a + b, 0)) * 100) / 100;
  dur[nonAi.length ? nonAi[nonAi.length - 1] : n - 1] += koreksi;

  let t = 0;
  const adegan = konten.map((k, i) => {
    const d = Math.round(dur[i] * 100) / 100;
    const maksKata = Math.max(2, Math.floor((d - T - 0.5) * rate));
    const narasi = k.narasi ? muatkan(k.narasi, maksKata) : '';
    const gerakan = GERAKAN[(i + varian) % GERAKAN.length];
    const a = {
      no: i + 1,
      peran: k.peran,
      durasi: d,
      mulai: Math.round(t * 100) / 100,
      foto: fotoUntuk(i, k.peran),
      gerakan,
      teks_layar: brief.teksMinimal && !['hook', 'harga', 'cta'].includes(k.peran) ? '' : k.teks_layar,
      narasi,
      ai: aiIdx.has(i),
      prompt_klip: null,
    };
    t += d - T;
    return a;
  });
  const sb = {
    versi,
    varian,
    durasi,
    tujuan: brief.tujuan,
    gaya,
    bahasa: brief.bahasa === 'en' ? 'en' : 'id',
    transisi: G.transisi,
    T,
    aksen: G.aksen,
    musik_suasana: brief.tanpaMusik ? null : G.suasana,
    subtitle: brief.subtitle !== false,
    sinematik: brief.sinematik !== false,
    adegan,
    catatan: [
      `Struktur: hook ≤3 detik → isi → ${adegan.some((a) => a.peran === 'harga') ? 'harga → ' : ''}ajakan beli.`,
      galeri ? `${galeri} adegan galeri tanpa narasi agar semua foto tampil.` : null,
      maksAi ? `Klip AI direncanakan untuk ${aiIdx.size} adegan kunci (maks ${maksAi} untuk ${durasi} detik).` : 'Mode hemat: slideshow saja.',
    ].filter(Boolean),
  };
  for (const a of sb.adegan) if (a.ai) a.prompt_klip = buatPromptKlip(brief.foto[a.foto], a.gerakan);
  if (sb.sinematik) for (const a of sb.adegan) a.transisi = transisiAdegan(sb, a);
  return sb;
}

// Dipanggil setelah pengguna mengubah adegan (mis. toggle AI) agar aturan tetap terpenuhi.
function normalisasiAi(sb, brief) {
  let jumlah = 0;
  for (const a of sb.adegan) {
    if (!a.ai) { a.prompt_klip = null; continue; }
    jumlah += 1;
    if (jumlah > AI_CLIP_MAX_PER_VIDEO || brief.mode !== 'ai') { a.ai = false; a.prompt_klip = null; continue; }
    if (a.durasi < AI_CLIP_MIN || a.durasi > AI_CLIP_MAX) a.ai_peringatan = `Durasi klip AI disesuaikan ke rentang ${AI_CLIP_MIN}–${AI_CLIP_MAX} detik`;
    if (!a.prompt_klip) a.prompt_klip = buatPromptKlip(brief.foto[a.foto], a.gerakan);
  }
  return sb;
}

function buatShotList(sb) {
  const { RENDER_W: W, RENDER_H: H } = require('../config');
  return sb.adegan.map((a) => {
    const masuk = a.no === 1 ? 0 : sb.T;
    const voMulai = a.mulai + (a.no === 1 ? 0.25 : sb.T * 0.6 + 0.1);
    return {
      adegan: a.no,
      waktu: `${a.mulai.toFixed(2)}–${(a.mulai + a.durasi).toFixed(2)} dtk`,
      mulai: a.mulai,
      selesai: Math.round((a.mulai + a.durasi) * 100) / 100,
      sumber: a.ai ? `Klip AI dari foto ${a.foto + 1}` : `Foto ${a.foto + 1} (slideshow)`,
      kamera: a.gerakan,
      transisi_masuk: a.no === 1 ? 'tidak ada' : `${transisiAdegan(sb, a)} ${masuk}s`,
      teks: a.teks_layar ? { isi: a.teks_layar, posisi: ['harga', 'cta', 'testimoni'].includes(a.peran) ? 'bawah' : 'atas', kanvas: `${W}x${H}` } : null,
      voice_over: a.narasi ? { mulai: Math.round(voMulai * 100) / 100, naskah: a.narasi } : null,
    };
  });
}

function buatPromptKlip(foto, gerakan) {
  const gerak = GERAKAN_AI[gerakan] || GERAKAN_AI['zoom-in'];
  return {
    prompt: `Cinematic product shot. The exact product from the start image stays unchanged: same shape, same colors, same label and printed text. ${gerak}. Soft natural lighting, smooth and stable motion. No people. No faces. No hands. No new text, logos or objects.`,
    negatif: 'people, person, face, hands, body, talking, new text, changed label, changed logo, deformed product, color shift, extra objects, watermark',
    foto_awal: foto ? foto.id : null,
    gerakan,
  };
}

/** estimasi_biaya(rencana) */
function estimasiBiaya(sb, penyedia, anggaran, tts = null) {
  const info = penyedia.info();
  const klip = sb.adegan.filter((a) => a.ai).map((a) => {
    const detik = penyedia.durasiTagihan(Math.min(AI_CLIP_MAX, Math.max(AI_CLIP_MIN, a.durasi)));
    return { adegan: a.no, durasi_adegan: a.durasi, detik_tagihan: detik, biaya: +(detik * info.hargaPerDetik).toFixed(4) };
  });
  const totalDetik = klip.reduce((s, k) => s + k.detik_tagihan, 0);
  const total = +(totalDetik * info.hargaPerDetik).toFixed(4);
  const maks = +(total * (1 + AI_MAX_REGENERATE)).toFixed(4);
  const naskah = sb.adegan.map((a) => a.narasi).join(' ');
  const biayaSuara = tts ? +tts.biaya(naskah).toFixed(4) : 0;
  return {
    penyedia: info.penyedia,
    model: info.model,
    demo: info.demo,
    harga_per_detik: info.hargaPerDetik,
    mata_uang: info.mataUang,
    klip,
    total_detik: totalDetik,
    total,
    maksimum_dengan_buat_ulang: maks,
    biaya_suara: biayaSuara,
    anggaran,
    dalam_anggaran: total + biayaSuara <= anggaran,
    rumus: `${totalDetik} detik × ${info.hargaPerDetik} ${info.mataUang}/detik = ${total} ${info.mataUang}`,
    catatan: `Jika klip ditolak evaluasi, dibuat ulang maks ${AI_MAX_REGENERATE}×. Proses berhenti otomatis bila anggaran ${anggaran} ${info.mataUang} akan terlampaui, lalu adegan memakai slideshow.`,
  };
}

module.exports = { buatStoryboard, buatShotList, buatPromptKlip, estimasiBiaya, validasiBrief, terapkanCatatan, normalisasiAi, rupiah, GAYA, TUJUAN, kalimat, pendek, transisiAdegan };
