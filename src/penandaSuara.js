// Penanda suara & tawa (bukan ucapan) yang tidak boleh ikut jadi subtitle:
// [tertawa], (ketawa), *tertawa*, ♪, serta tawa yang ditulis sebagai kata (hahaha, wkwk, hehe, ha ha ha).
const KATA_SUARA = /tertawa|ketawa|\btawa|terkekeh|cekikikan|laugh|chuckl|giggl|musik|music|tepuk tangan|applause|mendengus|bersorak|cheer|menghela|sigh/i;
const TAWA = /^(?:a?(?:h+[aeiou]+){2,}h*|(?:w+k+){2,}w*|(?:k+w+){2,}k*|(?:x+i+){2,}x*|(?:h+i+){2,}h*)$/;
const SUKU_HA = /^h+[aeiou]+h*$/;

const inti = (t) => t.toLowerCase().replace(/[^\p{L}]/gu, '');

/** Bersihkan satu baris; '' bila isinya hanya penanda suara/tawa. */
function bersihkanBaris(baris) {
  const s = String(baris || '')
    .replace(/\[[^\]\n]*\]/g, ' ')
    .replace(/[♪♫♬]+/g, ' ')
    // ">>" = penanda pergantian pembicara pada subtitle otomatis YouTube.
    .replace(/(^|\s)>{2,}(?=\s|$)/g, ' ')
    .replace(/\(([^)\n]*)\)/g, (m, isi) => (KATA_SUARA.test(isi) ? ' ' : m))
    .replace(/\*([^*\n]+)\*/g, (m, isi) => (KATA_SUARA.test(isi) ? ' ' : m));
  const tok = s.split(/\s+/).filter(Boolean);
  const k = tok.map(inti);
  // "ha"/"he" tunggal bisa berupa ucapan ("Ha?"), jadi hanya dibuang bila berderet ("ha ha ha").
  const ha = k.map((x) => SUKU_HA.test(x));
  const hasil = [];
  tok.forEach((t, i) => {
    if (!(TAWA.test(k[i]) || (ha[i] && (ha[i - 1] || ha[i + 1])))) { hasil.push(t); return; }
    const tanda = (/[.!?]+$/.exec(t) || [''])[0];
    const akhir = hasil.length - 1;
    if (tanda && akhir >= 0 && !/[.!?]$/.test(hasil[akhir])) hasil[akhir] = hasil[akhir].replace(/[,;:]+$/, '') + tanda;
  });
  const gabung = hasil.join(' ');
  if (s === String(baris || '') && hasil.length === tok.length) return gabung;
  return gabung.replace(/^[\s,.;:!?—–-]+/, '').replace(/[\s,;:—–-]+$/, '');
}

/** Bersihkan teks multi-baris; baris yang kosong setelah dibersihkan dibuang. */
function bersihkanPenanda(teks) {
  return String(teks || '').split('\n').map(bersihkanBaris).filter(Boolean).join('\n');
}

module.exports = { bersihkanPenanda, bersihkanBaris };
