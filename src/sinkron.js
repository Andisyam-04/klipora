// Sinkronisasi subtitle dengan suara: tiap kata diberi waktu mulai yang tidak pernah mendahului ucapannya.
// Sumber waktu (urut prioritas): waktu per kata dari subtitle YouTube → sebaran di bagian audio yang bersuara.
const ff = require('./ffmpeg');
const { pecahSubtitle } = require('./agents/mbakSuara');
const { bersihkanPenanda } = require('./penandaSuara');

const LAJU = 16000;
const BINGKAI = 0.02; // 20 ms per bingkai energi

/** Normalisasi kata untuk dicocokkan: huruf kecil, tanpa aksen & tanda baca. */
const normal = (k) => String(k).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]/gu, '');
/** Perkiraan jumlah suku kata (bobot lama ucapan). */
const sukuKata = (k) => Math.max(1, (normal(k).match(/[aiueo]+/g) || []).length + (/\d/.test(k) ? normal(k).length : 0));

function persentil(arr, p) {
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.floor(p * (s.length - 1))))];
}

/**
 * Bagian bersuara dari deret energi (dB per 20 ms): ambang adaptif antara lantai derau dan puncak.
 * Celah < 0,2 dtk digabung, potongan < 0,1 dtk dibuang. null = audio tidak bisa dibedakan (datar/hening).
 */
function segmenSuara(db, { bingkai = BINGKAI } = {}) {
  if (!db.length) return null;
  const lantai = persentil(db, 0.15);
  const puncak = persentil(db, 0.95);
  if (puncak < -50 || puncak - lantai < 8) return null;
  const ambang = lantai + Math.max(6, 0.3 * (puncak - lantai));
  const seg = [];
  db.forEach((v, i) => {
    if (v < ambang) return;
    const a = i * bingkai;
    const akhir = seg[seg.length - 1];
    if (akhir && a - akhir.b < 0.2) akhir.b = a + bingkai;
    else seg.push({ a, b: a + bingkai });
  });
  return seg.filter((s) => s.b - s.a >= 0.1).map((s) => ({ a: +s.a.toFixed(3), b: +s.b.toFixed(3) }));
}

/** Deteksi bagian bersuara pada rentang [mulai, mulai+durasi] video (waktu relatif terhadap mulai). */
async function deteksiSuara(video, mulai, durasi) {
  const buf = await ff.runBuffer(['-ss', Number(mulai).toFixed(3), '-t', Number(durasi).toFixed(3), '-i', video, '-vn', '-ac', '1', '-ar', String(LAJU), '-af', 'highpass=f=120,lowpass=f=4000', '-f', 's16le', 'pipe:1']);
  const n = Math.round(LAJU * BINGKAI);
  const db = [];
  for (let i = 0; i + n * 2 <= buf.length; i += n * 2) {
    let jumlah = 0;
    for (let j = 0; j < n; j++) { const s = buf.readInt16LE(i + j * 2) / 32768; jumlah += s * s; }
    db.push(10 * Math.log10(jumlah / n + 1e-10));
  }
  return segmenSuara(db);
}

/** Pasangkan kata transkrip dengan kata acuan (DP edit distance). Hasil: indeks acuan per kata atau -1. */
function cocokkan(kata, acuan) {
  const A = kata.map(normal);
  const B = acuan.map((k) => normal(k.w));
  const n = A.length;
  const m = B.length;
  const ganti = (x, y) => (x === y ? 0 : x && y && (x.startsWith(y) || y.startsWith(x)) ? 0.5 : 1.2);
  const f = Array.from({ length: n + 1 }, (_, i) => Float64Array.from({ length: m + 1 }, (__, j) => i + j));
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) f[i][j] = Math.min(f[i - 1][j - 1] + ganti(A[i - 1], B[j - 1]), f[i - 1][j] + 1, f[i][j - 1] + 1);
  const pasangan = new Array(n).fill(-1);
  let i = n;
  let j = m;
  while (i > 0 && j > 0) {
    const c = ganti(A[i - 1], B[j - 1]);
    if (f[i][j] === f[i - 1][j - 1] + c) { if (c < 1) pasangan[i - 1] = j - 1; i--; j--; } else if (f[i][j] === f[i - 1][j] + 1) i--; else j--;
  }
  return pasangan;
}

/** Bagian bersuara di dalam [dari, sampai]; tanpa data suara = seluruh rentang. */
function suaraDalam(suara, dari, sampai) {
  if (!(sampai > dari)) return [];
  if (!suara) return [{ a: dari, b: sampai }];
  return suara.map((s) => ({ a: Math.max(s.a, dari), b: Math.min(s.b, sampai) })).filter((s) => s.b - s.a > 0.01);
}

/**
 * Sebar kata (bobot suku kata) hanya di bagian bersuara. Kata yang lebih banyak jatuh di segmen berikutnya
 * dimulai tepat di awal segmen itu. Mengembalikan [{a,b}] atau null bila tak ada suara.
 */
function sebarDiSuara(kata, seg) {
  const total = seg.reduce((s, x) => s + x.b - x.a, 0);
  if (!kata.length || total <= 0) return null;
  const bobot = kata.map(sukuKata);
  const jml = bobot.reduce((s, x) => s + x, 0);
  const keNyata = (t) => {
    for (const x of seg) { if (t <= x.b - x.a + 1e-9) return { t: x.a + t, s: x }; t -= x.b - x.a; }
    const z = seg[seg.length - 1];
    return { t: z.b, s: z };
  };
  let k = 0;
  return bobot.map((w) => {
    const awal = keNyata((k / jml) * total);
    const akhir = keNyata(((k + w) / jml) * total);
    k += w;
    let a = awal.t;
    if (awal.s !== akhir.s && akhir.t - akhir.s.a > awal.s.b - awal.t) a = akhir.s.a;
    return { a, b: Math.max(akhir.t, a + 0.05) };
  });
}

/** Geser maju kata yang jatuh di bagian hening ke awal suara berikutnya: subtitle tak pernah mendahului suara. */
function jangkarSuara(waktu, suara) {
  if (!suara || !suara.length) return waktu;
  return waktu.map((w) => {
    if (!w || suara.some((s) => w.a >= s.a - 0.02 && w.a < s.b)) return w;
    const s = suara.find((x) => x.a > w.a);
    if (!s || s.a > w.b + 0.6) return w;
    return { a: s.a, b: Math.max(w.b, s.a + 0.12) };
  });
}

/**
 * Waktu tiap kata transkrip. kataRef = [{w, a, b}] (relatif ke awal klip) dari subtitle YouTube; suara = segmen bersuara.
 * Kata yang tidak cocok disisipkan di sela kata yang cocok; kata di luar suara klip dibuang (null).
 */
function waktuKata(kata, durasi, { kataRef = null, suara = null } = {}) {
  const semua = suaraDalam(suara, 0, durasi);
  const ref = (kataRef || []).filter((k) => k && Number.isFinite(k.a) && k.a < durasi);
  let waktu = new Array(kata.length).fill(null);
  const pasangan = ref.length ? cocokkan(kata, ref) : [];
  const cocok = pasangan.filter((p) => p >= 0).length;
  if (cocok >= Math.max(2, Math.ceil(Math.min(kata.length, ref.length) * 0.3))) {
    pasangan.forEach((p, i) => { if (p >= 0) waktu[i] = { a: ref[p].a, b: Math.min(ref[p].b, ref[p].a + 1.2, durasi) }; });
    for (let i = 0; i < kata.length;) {
      if (waktu[i]) { i++; continue; }
      let j = i;
      while (j < kata.length && !waktu[j]) j++;
      const dari = i > 0 ? waktu[i - 1].b : 0;
      const sampai = j < kata.length ? waktu[j].a : durasi;
      const seg = suaraDalam(suara, dari, sampai);
      const panjang = seg.reduce((s, x) => s + x.b - x.a, 0);
      // Kata di tepi klip tanpa cukup suara kemungkinan diucapkan di luar rentang klip → tidak ditampilkan.
      const tepi = i === 0 || j === kata.length;
      const hasil = !tepi || panjang >= 0.18 * (j - i) ? sebarDiSuara(kata.slice(i, j), seg.length ? seg : [{ a: dari, b: Math.max(dari + 0.05, sampai) }]) : null;
      for (let k = i; k < j; k++) waktu[k] = hasil ? hasil[k - i] : false;
      i = j;
    }
    waktu = waktu.map((w) => w || null);
  } else {
    waktu = sebarDiSuara(kata, semua.length ? semua : [{ a: 0, b: durasi }]) || waktu;
  }
  waktu = jangkarSuara(waktu, suara);
  let batas = 0;
  return waktu.map((w) => {
    if (!w || w.a >= durasi) return null;
    const a = Math.max(w.a, batas);
    batas = a;
    return { a: +a.toFixed(3), b: +Math.min(durasi, Math.max(w.b, a + 0.08)).toFixed(3) };
  });
}

/**
 * Susun cue subtitle dari transkrip dengan waktu nyata: [{mulai, selesai, teks, kata: [{w, a, b}]}].
 * Cue mulai tepat saat kata pertamanya diucapkan (tidak pernah di bagian hening sebelum suara) dan bertahan
 * sampai cue berikutnya (maks. 0,7 dtk setelah kata terakhir, min. 0,45 dtk).
 */
function susunCues(teks, durasi, opsi = {}) {
  // Penanda suara dari subtitle otomatis ([tertawa], [musik], ...) bukan ucapan → tidak ditampilkan.
  const kal = bersihkanPenanda(teks).split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean);
  const potong = kal.flatMap((k) => pecahSubtitle(k, 0, 1).map((c) => c.teks));
  const kataPotong = potong.map((p) => p.split(/\s+/).filter(Boolean));
  const waktu = waktuKata(kataPotong.flat(), durasi, opsi);
  const cues = [];
  let n = 0;
  for (const [i, kata] of kataPotong.entries()) {
    const isi = kata.map((w, j) => ({ w, ...waktu[n + j] })).filter((k) => k.a != null);
    n += kata.length;
    if (!isi.length) continue;
    cues.push({ mulai: isi[0].a, selesai: 0, teks: isi.length === kata.length ? potong[i] : isi.map((k) => k.w).join(' '), kata: isi });
  }
  // Tiap cue tampil cukup lama untuk dibaca; bila perlu cue berikutnya ditunda (tidak pernah dimajukan).
  const MIN_TAMPIL = 0.45;
  const hasil = [];
  for (const [i, c] of cues.entries()) {
    const sebelum = hasil[hasil.length - 1];
    const [jangkar] = jangkarSuara([{ a: Math.max(c.mulai, sebelum ? sebelum.selesai : 0), b: c.kata[c.kata.length - 1].b }], opsi.suara);
    const mulai = jangkar.a;
    if (mulai >= durasi - 0.1) break;
    const akhirKata = c.kata[c.kata.length - 1].b;
    const berikut = cues[i + 1] ? cues[i + 1].mulai : durasi;
    const selesai = Math.min(durasi, Math.max(mulai + MIN_TAMPIL, Math.min(berikut, akhirKata + 0.7)));
    hasil.push({ ...c, mulai: +mulai.toFixed(3), selesai: +selesai.toFixed(3), kata: c.kata.map((k) => ({ ...k, a: +Math.max(k.a, mulai).toFixed(3), b: +Math.max(k.b, mulai).toFixed(3) })) });
  }
  return hasil;
}

module.exports = { deteksiSuara, segmenSuara, cocokkan, waktuKata, susunCues, jangkarSuara, normal };
