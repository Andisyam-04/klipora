// Kantor Virtual 3D (Three.js): lantai kayu, ruang berdinding kaca, meja kerja, lounge,
// ruang rapat, dan taman. Karakter agent berjalan lewat koridor dan bekerja sesuai status
// nyata dari server (diteruskan oleh kantor.js), jadi semua gerakan mengikuti proses sungguhan.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

const RUANG_ASAL = {
  'kak-alur': 'koordinasi', 'mas-kreasi': 'studio-kreasi', 'mbak-suara': 'ruang-suara',
  'kak-potong': 'ruang-edit', 'mbak-kata': 'meja-naskah', 'pak-nilai': 'ruang-mutu',
};
const PERAN_PENDEK = {
  'kak-alur': 'Koordinator', 'mas-kreasi': 'Kurator', 'mbak-suara': 'Subtitle',
  'kak-potong': 'Editor', 'mbak-kata': 'Caption', 'pak-nilai': 'Mutu',
};
const PROP = {
  tempel_storyboard: '🗒️', atur_foto: '🖼️', estimasi_biaya: '🧮', minta_persetujuan: '📝', rekam: '🎙️', musik: '🎵', render: '⚙️', klip_ai: '✨',
  periksa: '🔍', tulis: '✏️', baca_panduan: '📖', arahkan: '📨', menunggu: '⏳',
};
const GAYA = {
  'kak-alur': { kulit: '#eab792', rambut: '#2b1d16', model: 'pendek', celana: '#2d3445' },
  'mas-kreasi': { kulit: '#c98d62', rambut: '#1b1410', model: 'keriting', celana: '#3b3f4f' },
  'mbak-suara': { kulit: '#f1c6a3', rambut: '#6b3b22', model: 'panjang', celana: '#4a6fa5' },
  'kak-potong': { kulit: '#b67b52', rambut: '#15120f', model: 'topi', celana: '#33463a' },
  'mbak-kata': { kulit: '#e7b28c', rambut: '#3a2318', model: 'cepol', celana: '#5a4a6a' },
  'pak-nilai': { kulit: '#d9a27c', rambut: '#a3a3a3', model: 'kacamata', celana: '#33363d' },
};

// Denah dalam meter. x: kiri → kanan, z: belakang → depan (kamera di sisi depan).
const BATAS_ATAS = -2.5;
const BATAS_BAWAH = 1.5;
const KORIDOR_Z = -0.5;
const PINTU = { atas: [-11, -1, 10.5], bawah: [-12, -1.5, 10] };
// TV ruang rapat dipasang di partisi kaca, di sebelah kanan pintu ruang rapat.
const TV_RAPAT_X = 1.3;
// Partisi kaca (celah di antaranya = pintu); dipakai untuk menggambar sekaligus tabrakan avatar.
const SEKAT_ATAS = [[-16, -12], [-10, -6], [-6, -2], [0, 5], [5, 9.5], [11.5, 16]];
const SEKAT_BAWAH = [[-16, -13], [-11, -6], [-6, -2.5], [-0.5, 5], [5, 9], [11, 16]];
const SEGMEN_DINDING = [
  ...SEKAT_ATAS.map(([a, b]) => [a, BATAS_ATAS, b, BATAS_ATAS]),
  ...SEKAT_BAWAH.map(([a, b]) => [a, BATAS_BAWAH, b, BATAS_BAWAH]),
  ...[-6, 5].flatMap((x) => [[x, -10, x, BATAS_ATAS], [x, BATAS_BAWAH, x, 10]]),
];
// Jarak kursi kerja dari tengah meja: cukup dekat agar tangan sampai ke keyboard.
const DUDUK_MEJA = 0.62;
const MEJA = {
  koordinasi: { x: -11, z: -7.4, layar: 1, tema: 'koordinasi' },
  'studio-kreasi': { x: 2.9, z: -5.4, layar: 1, tema: 'kreasi' },
  'ruang-suara': { x: 7, z: -7, layar: 2, tema: 'suara', label: 'SUARA' },
  'ruang-edit': { x: 9.6, z: -7, layar: 2, tema: 'edit', label: 'EDIT' },
  'meja-naskah': { x: 12.2, z: -7, layar: 2, tema: 'naskah', label: 'NASKAH' },
  'ruang-mutu': { x: 14.8, z: -7, layar: 2, tema: 'mutu', label: 'MUTU' },
};
const TITIK_STUDIO = {
  tempel_storyboard: { p: [-3, -8.9], hadap: [0, -1] },
  atur_foto: { p: [-1.2, -4.75], hadap: [0, -1] },
  lihat_layar: { p: [2.6, -8.7], hadap: [0, -1] },
  baca_panduan: { p: [-4.9, -7.6], hadap: [-1, 0] },
};
const SANTAI = {
  'kak-alur': { p: [-14.95, 4.75], hadap: [1, 0], duduk: true },
  'mbak-suara': { p: [-14.95, 6.25], hadap: [1, 0], duduk: true },
  'mas-kreasi': { p: [-11.2, 4.25], hadap: [-0.7, 1] },
  'kak-potong': { p: [-10.7, 6.45], hadap: [-1, -0.7] },
  'mbak-kata': { p: [9.8, 6.0], hadap: [0, 1], duduk: true, y: -0.15 },
  'pak-nilai': { p: [11.4, 6.0], hadap: [0, 1], duduk: true, y: -0.15 },
};
const MEJA_RAPAT = { x: -0.5, z: 5.8 };
const KURSI_RAPAT = {
  'kak-alur': { p: [-2.3, 4.45], hadap: [0, 1], duduk: true },
  'mas-kreasi': { p: [-0.5, 4.45], hadap: [0, 1], duduk: true, laptop: 'koordinasi' },
  'mbak-suara': { p: [1.3, 4.45], hadap: [0, 1], duduk: true },
  'kak-potong': { p: [-2.3, 7.15], hadap: [0, -1], duduk: true, laptop: 'edit' },
  'mbak-kata': { p: [-0.5, 7.15], hadap: [0, -1], duduk: true },
  'pak-nilai': { p: [1.3, 7.15], hadap: [0, -1], duduk: true, laptop: 'suara' },
};
const LABEL_RUANG = [
  ['KOORDINASI', -11, -3.1], ['STUDIO KREASI', -0.5, -3.1], ['PRODUKSI', 10.5, -3.1],
  ['LOUNGE', -11, 9.35], ['RUANG RAPAT', -0.5, 9.35], ['TAMAN AIR', 13.8, 9.35],
];
const KOLAM_TAMAN = [10.6, 8.35, 3.8, 1.65];
const POHON_TAMAN = [[6.6, 3.2], [15, 6.2]];
const SOFA_KANAN = { x: -8.8, z: 5.5 };
// Perabot yang tidak bisa ditembus avatar: [x tengah, z tengah, lebar, dalam].
const HALANGAN = [
  ...Object.values(MEJA).map((m) => [m.x, m.z, 1.9, 0.8]),
  [-1.2, -5.6, 2.6, 0.95], [-0.5, 5.8, 5, 1.9], [-12.3, 5.5, 1.3, 1.3], [-15.2, 5.5, 0.85, 2.5], [-15.2, -8.2, 0.7, 2],
  [-10.3, -9.7, 1.4, 0.5], [-5.6, -7.6, 0.4, 1.5], [15.45, -0.5, 0.7, 1], [-15.5, 2.4, 0.7, 0.75], [-15.4, 3.4, 0.4, 0.4],
  [15.4, -4.2, 0.6, 0.55], [7, -2, 1.8, 0.5], [10.6, 5.85, 2.6, 0.5], [13.8, 3.1, 0.5, 1.6], [-7.3, -8.9, 0.5, 0.5],
  [-8.2, -9.2, 0.4, 0.4], [-7.4, 3, 0.8, 0.8], [-7.6, 8.7, 0.8, 0.8], [3.9, 7.6, 0.6, 1.2], [TV_RAPAT_X, BATAS_BAWAH + 0.3, 2.5, 0.5],
  KOLAM_TAMAN, [SOFA_KANAN.x, SOFA_KANAN.z, 0.85, 2.72],
  ...[[-15.3, -9.4], [4.4, -9.4], [5.6, -9.4], [-6.6, 2.1], [4.3, 9.3], [-5.4, 9.3], ...POHON_TAMAN].map(([x, z]) => [x, z, 0.5, 0.5]),
];
// Semua tempat duduk. `dari` = titik berdiri sebelum duduk (belakang kursi meja, depan sofa/bangku).
const tempatDuduk = (p, hadap, jenis, y = -0.2, belakang = false) => {
  const n = Math.hypot(hadap[0], hadap[1]) || 1;
  const s = belakang ? -0.7 : 0.75;
  return { p, hadap, jenis, y, dari: [p[0] + (hadap[0] / n) * s, p[1] + (hadap[1] / n) * s] };
};
const dudukanSofaKanan = [-0.78, 0, 0.78].map((dz) =>
  tempatDuduk([SOFA_KANAN.x - 0.25, SOFA_KANAN.z + dz], [-1, 0], 'sofa'));
const KURSI = [
  ...Object.values(MEJA).map((m) => ({ ...tempatDuduk([m.x, m.z + DUDUK_MEJA], [0, -1], 'kursi', -0.2, true), komputer: true })),
  ...Object.values(KURSI_RAPAT).map((k) => ({ ...tempatDuduk(k.p, k.hadap, 'kursi', -0.2, true), laptop: k.laptop })),
  tempatDuduk([-3.6, 5.8], [1, 0], 'kursi', -0.2, true),
  tempatDuduk([2.6, 5.8], [-1, 0], 'kursi', -0.2, true),
  ...[-8.82, -8.2, -7.58].map((z) => tempatDuduk([-15.05, z], [1, 0], 'sofa', -0.24)),
  ...[4.75, 5.5, 6.25].map((z) => tempatDuduk([-14.95, z], [1, 0], 'sofa')),
  ...dudukanSofaKanan,
  ...[6.55, 7.45].map((x) => tempatDuduk([x, -1.92], [0, 1], 'bangku', -0.15)),
  ...[9.8, 10.6, 11.4].map((x) => tempatDuduk([x, 6.0], [0, 1], 'bangku', -0.15)),
  ...[2.7, 3.5].map((z) => tempatDuduk([13.7, z], [-1, 0], 'bangku', -0.15)),
  tempatDuduk([-7.4, 3.0], [-1, 0.7], 'bean bag', -0.12),
  tempatDuduk([-7.6, 8.7], [-1, -0.9], 'bean bag', -0.12),
];
// Titik jalan-jalan agent yang sedang santai, tersebar di semua ruangan.
// `aksi` = pose saat tiba, `teks` = gelembung singkat.
const titikJelajah = (ruang, p, hadap, teks, aksi) => ({ ruang, p, hadap, teks, aksi });
const dudukJelajah = (ruang, kursi, teks) => ({ ...kursi, duduk: true, ruang, teks });
// Sofa/bangku tempat santai didekati dari depan.
for (const s of Object.values(SANTAI)) if (s.duduk) s.dari = tempatDuduk(s.p, s.hadap).dari;
const JELAJAH = [
  // koordinasi
  titikJelajah('koordinasi', [-10.3, -8.85], [0, -1], '📂 Cek arsip', 'baca_panduan'),
  titikJelajah('koordinasi', [-7.3, -8.05], [0, -1], '🌍 Lihat globe', 'atur_foto'),
  dudukJelajah('koordinasi', tempatDuduk([-15.05, -8.82], [1, 0], 'sofa', -0.24), '🛋️ Rehat sebentar'),
  dudukJelajah('koordinasi', tempatDuduk([-15.05, -7.58], [1, 0], 'sofa', -0.24), '📱 Cek ponsel'),
  // studio kreasi
  titikJelajah('studio', [-3, -8.9], [0, -1], '📌 Lihat papan klip', 'tempel_storyboard'),
  titikJelajah('studio', [2.6, -8.7], [0, -1], '📺 Nonton referensi', 'lihat_layar'),
  titikJelajah('studio', [-4.9, -7.6], [-1, 0], '📖 Baca buku', 'baca_panduan'),
  titikJelajah('studio', [-1.2, -4.75], [0, -1], '🎞️ Lihat cuplikan', 'atur_foto'),
  // produksi
  titikJelajah('produksi', [10.9, -9.1], [0, -1], '🗒️ Tempel catatan', 'tempel_storyboard'),
  titikJelajah('produksi', [14.7, -4.2], [1, 0], '🖨️ Ambil hasil print', 'atur_foto'),
  // koridor
  titikJelajah('koridor', [14.3, -0.5], [1, 0], '🥤 Beli minum', 'atur_foto'),
  titikJelajah('koridor', [-4, -0.5], [0, -1]),
  titikJelajah('koridor', [3.2, -0.6], [0, -1]),
  ...[6.55, 7.45].map((x) => dudukJelajah('koridor', tempatDuduk([x, -1.92], [0, 1], 'bangku', -0.15), '☕ Ngopi dulu')),
  // ruang rapat
  titikJelajah('rapat', [3, 7.6], [1, 0], '✍️ Corat-coret ide', 'tempel_storyboard'),
  titikJelajah('rapat', [TV_RAPAT_X, 2.85], [0, -1], '📺 Cek presentasi', 'lihat_layar'),
  ...KURSI.filter((k) => k.laptop).map((k) => dudukJelajah('rapat', k, 'Merangkum ide di laptop')),
  dudukJelajah('rapat', tempatDuduk([-3.6, 5.8], [1, 0], 'kursi', -0.2, true), '🤔 Mikir konsep'),
  dudukJelajah('rapat', tempatDuduk([2.6, 5.8], [-1, 0], 'kursi', -0.2, true), '📝 Catat ide'),
  // lounge
  titikJelajah('lounge', [-14.6, 2.4], [-1, 0], '🕹️ Main arcade', 'lihat_layar'),
  titikJelajah('lounge', [-14.75, 3.45], [-1, 0], '💧 Isi air minum', 'atur_foto'),
  dudukJelajah('lounge', dudukanSofaKanan[1], 'Rehat sebentar'),
  titikJelajah('lounge', [-10, 8.2], [-1, 0]),
  titikJelajah('lounge', [-13.5, 8.6], [0, 1]),
  dudukJelajah('lounge', tempatDuduk([-14.95, 5.5], [1, 0], 'sofa'), '🎧 Dengar musik'),
  dudukJelajah('lounge', tempatDuduk([-7.4, 3.0], [-1, 0.7], 'bean bag', -0.12), '😌 Rebahan'),
  dudukJelajah('lounge', tempatDuduk([-7.6, 8.7], [-1, -0.9], 'bean bag', -0.12), '📚 Baca komik'),
  // taman
  titikJelajah('taman', [8, 5.2], [1, 0], null, null),
  titikJelajah('taman', [12.6, 4.6], [1, -0.3], null, null),
  titikJelajah('taman', [13.3, 8], [-1, 0.1], '📷 Foto air mancur', 'atur_foto'),
  dudukJelajah('taman', tempatDuduk([10.6, 6.0], [0, 1], 'bangku', -0.15), '🌤️ Cari udara segar'),
  ...[2.7, 3.5].map((z) => dudukJelajah('taman', tempatDuduk([13.7, z], [-1, 0], 'bangku', -0.15), '🍃 Santai di taman')),
];
const WARNA_SAYA = '#638fa9';
const KAMERA_AWAL = { pos: new THREE.Vector3(-8.5, 24, 23.5), target: new THREE.Vector3(0, 0, 0.6) };

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sudutHadap = ([dx, dz]) => Math.atan2(dx, dz);
const selisihSudut = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
const halus = (u) => u * u * (3 - 2 * u);

// ---------- bantuan gambar ----------
class Kanvas {
  constructor(w, h) {
    this.c = document.createElement('canvas');
    this.c.width = w;
    this.c.height = h;
    this.g = this.c.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.c);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
  }
  gambar(fn) { fn(this.g, this.c.width, this.c.height); this.tex.needsUpdate = true; return this; }
}
function bulat(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function potongTeks(g, teks, maks) {
  let t = String(teks || '');
  if (g.measureText(t).width <= maks) return t;
  while (t.length > 1 && g.measureText(`${t}…`).width > maks) t = t.slice(0, -1);
  return `${t}…`;
}
function gambarCover(g, img, x, y, w, h) {
  const s = Math.max(w / img.width, h / img.height);
  const sw = w / s;
  const sh = h / s;
  g.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
}
const HURUF = 'Poppins, "Segoe UI", system-ui, sans-serif';

function teksturKayu() {
  const k = new Kanvas(1024, 1024).gambar((g, w, h) => {
    const baris = 14;
    const tinggi = h / baris;
    for (let i = 0; i < baris; i++) {
      let x = -((i * 173) % 340);
      let n = 0;
      while (x < w) {
        const pj = 300 + ((i * 59 + n * 97) % 220);
        const l = 79 + ((i * 7 + n * 13) % 5);
        g.fillStyle = `hsl(35, 29%, ${l}%)`;
        g.fillRect(x, i * tinggi, pj, tinggi);
        g.strokeStyle = 'rgba(122, 104, 79, 0.12)';
        g.lineWidth = 1.2;
        for (let s = 0; s < 4; s++) {
          const yy = i * tinggi + 8 + ((s * 17 + n * 5) % (tinggi - 14));
          g.beginPath();
          g.moveTo(x + 6, yy);
          g.bezierCurveTo(x + pj * 0.3, yy - 3, x + pj * 0.6, yy + 3, x + pj - 6, yy);
          g.stroke();
        }
        g.strokeStyle = 'rgba(122, 104, 79, 0.22)';
        g.lineWidth = 2;
        g.strokeRect(x + 1, i * tinggi + 1, pj - 2, tinggi - 2);
        x += pj;
        n++;
      }
    }
  });
  k.tex.wrapS = THREE.RepeatWrapping;
  k.tex.wrapT = THREE.RepeatWrapping;
  k.tex.repeat.set(4, 2.5);
  return k.tex;
}

function gambarMonitor(g, w, h, tema, varian) {
  g.fillStyle = '#121826';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#1d2638';
  g.fillRect(0, 0, w, 14);
  ['#ff6b6b', '#ffd166', '#06d6a0'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(10 + i * 12, 7, 3.5, 0, Math.PI * 2); g.fill(); });
  const warna = ['#7aa2ff', '#c39bff', '#5ee0b5', '#ffcf6e', '#ff8fa3'];
  if (tema === 'suara') {
    for (let i = 0; i < 46; i++) {
      const a = Math.abs(Math.sin(i * 0.55 + varian) * Math.cos(i * 0.21)) * (h * 0.32) + 4;
      g.fillStyle = warna[(i >> 3) % 2 ? 1 : 0];
      g.fillRect(10 + i * 5, h * 0.55 - a, 3, a * 2);
    }
  } else if (tema === 'edit') {
    for (let r = 0; r < 4; r++) {
      let x = 12 + ((r * 23 + varian * 17) % 30);
      while (x < w - 20) {
        const pj = 26 + ((x * 7 + r * 11) % 46);
        g.fillStyle = warna[(r + Math.floor(x / 40)) % warna.length];
        bulat(g, x, 30 + r * 24, Math.min(pj, w - 14 - x), 16, 4);
        g.fill();
        x += pj + 6;
      }
    }
    g.fillStyle = '#ff4d6d';
    g.fillRect(w * (0.35 + varian * 0.2), 22, 2, h - 30);
  } else if (tema === 'naskah') {
    g.fillStyle = '#f3f5fb';
    g.fillRect(14, 22, w - 28, h - 32);
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i === 0 ? '#2b3550' : '#9aa6bf';
      g.fillRect(24, 32 + i * 12, (w - 60) * (0.45 + ((i * 37 + varian * 13) % 50) / 100), i === 0 ? 7 : 5);
    }
  } else if (tema === 'mutu') {
    for (let i = 0; i < 5; i++) {
      const y = 30 + i * 21;
      const ok = (i + varian) % 4 !== 3;
      g.fillStyle = ok ? '#06d6a0' : '#ffd166';
      g.beginPath(); g.arc(24, y + 5, 7, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#9aa6bf';
      g.fillRect(40, y + 1, w * (0.4 + ((i * 29) % 40) / 100), 7);
    }
  } else if (tema === 'koordinasi') {
    ['#7aa2ff', '#ffcf6e', '#5ee0b5'].forEach((c, k) => {
      const x = 12 + k * ((w - 24) / 3);
      g.fillStyle = '#1f2a40';
      g.fillRect(x, 22, (w - 36) / 3, h - 30);
      for (let i = 0; i < 3 - (k === 2 ? 1 : 0); i++) { g.fillStyle = c; g.fillRect(x + 5, 28 + i * 24, (w - 36) / 3 - 10, 18); }
    });
  } else {
    for (let i = 0; i < 6; i++) {
      g.fillStyle = warna[i % warna.length];
      bulat(g, 14 + (i % 3) * ((w - 20) / 3), 24 + Math.floor(i / 3) * ((h - 30) / 2), (w - 40) / 3, (h - 46) / 2, 5);
      g.fill();
    }
  }
}

// ---------- pembuat objek ----------
const cacheBahan = new Map();
function bahan(warna, o = {}) {
  const kunci = `${warna}|${o.kasar ?? 0.8}|${o.logam ?? 0}|${o.datar ? 1 : 0}`;
  if (!o.unik && cacheBahan.has(kunci)) return cacheBahan.get(kunci);
  const m = new THREE.MeshStandardMaterial({ color: warna, roughness: o.kasar ?? 0.8, metalness: o.logam ?? 0, flatShading: !!o.datar });
  if (!o.unik) cacheBahan.set(kunci, m);
  return m;
}
function jala(induk, geo, mat, x, y, z, bayang = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = bayang;
  m.receiveShadow = true;
  induk.add(m);
  return m;
}
const kotak = (induk, w, h, d, mat, x, y, z, bayang) => jala(induk, new THREE.BoxGeometry(w, h, d), mat, x, y, z, bayang);
const silinder = (induk, ra, rb, h, mat, x, y, z, seg = 20) => jala(induk, new THREE.CylinderGeometry(ra, rb, h, seg), mat, x, y, z);
function grup(induk, x, z, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  induk.add(g);
  return g;
}

function partisiKaca(induk, x1, z1, x2, z2, h = 2) {
  const pj = Math.hypot(x2 - x1, z2 - z1);
  const g = grup(induk, (x1 + x2) / 2, (z1 + z2) / 2, -Math.atan2(z2 - z1, x2 - x1));
  const kaca = new THREE.MeshPhysicalMaterial({ color: '#d6ecfa', transparent: true, opacity: 0.2, roughness: 0.05, metalness: 0, depthWrite: false });
  const p = jala(g, new THREE.BoxGeometry(pj, h, 0.03), kaca, 0, h / 2, 0, false);
  p.receiveShadow = false;
  const rangka = bahan('#587483', { kasar: 0.5, logam: 0.3 });
  kotak(g, pj, 0.05, 0.06, rangka, 0, h, 0);
  kotak(g, pj, 0.04, 0.05, rangka, 0, 1.0, 0);
  kotak(g, pj, 0.06, 0.06, rangka, 0, 0.03, 0);
  const n = Math.max(1, Math.round(pj / 2.2));
  for (let i = 0; i <= n; i++) kotak(g, 0.06, h, 0.06, rangka, -pj / 2 + (pj * i) / n, h / 2, 0);
  return g;
}

function meja(induk, def) {
  const g = grup(induk, def.x, def.z);
  kotak(g, 1.9, 0.06, 0.8, bahan('#f6f5f1', { kasar: 0.5 }), 0, 0.74, 0);
  const kaki = bahan('#3a3f48', { kasar: 0.5, logam: 0.4 });
  for (const [x, z] of [[-0.88, -0.34], [0.88, -0.34], [-0.88, 0.34], [0.88, 0.34]]) kotak(g, 0.05, 0.72, 0.05, kaki, x, 0.36, z);
  kotak(g, 0.62, 0.025, 0.2, bahan('#30353f'), 0, 0.785, 0.22);
  const layar = [];
  for (let i = 0; i < def.layar; i++) {
    const x = def.layar === 1 ? 0 : (i === 0 ? -0.36 : 0.36);
    kotak(g, 0.06, 0.2, 0.05, kaki, x, 0.87, -0.22);
    kotak(g, 0.22, 0.015, 0.14, kaki, x, 0.775, -0.22);
    const rangka = kotak(g, 0.64, 0.4, 0.04, bahan('#1b1f27', { kasar: 0.4 }), x, 1.12, -0.24);
    if (def.layar === 2) rangka.rotation.y = i === 0 ? 0.12 : -0.12;
    const kv = new Kanvas(256, 160).gambar((c, w, h) => gambarMonitor(c, w, h, def.tema, i));
    const mat = new THREE.MeshBasicMaterial({ map: kv.tex, color: '#ffffff', toneMapped: false });
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.34), mat);
    s.position.set(0, 0, 0.022);
    rangka.add(s);
    layar.push(mat);
  }
  if (def.label) {
    const kv = new Kanvas(256, 64).gambar((c, w, h) => {
      c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#2f3540'; c.font = `700 30px ${HURUF}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(def.label, w / 2, h / 2 + 2);
    });
    const papan = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.125), new THREE.MeshBasicMaterial({ map: kv.tex, toneMapped: false }));
    papan.position.set(0, 0.66, 0.405);
    g.add(papan);
  }
  return { g, layar };
}

function kursi(induk, x, z, hadap = [0, -1], warna = '#2a2e35') {
  const g = grup(induk, x, z, sudutHadap(hadap));
  const m = bahan(warna, { kasar: 0.6 });
  const kaki = bahan('#4a4f59', { kasar: 0.4, logam: 0.5 });
  kotak(g, 0.5, 0.07, 0.48, m, 0, 0.37, 0);
  kotak(g, 0.48, 0.5, 0.06, m, 0, 0.68, -0.25);
  silinder(g, 0.03, 0.03, 0.3, kaki, 0, 0.19, 0, 8);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const b = kotak(g, 0.04, 0.03, 0.26, kaki, Math.sin(a) * 0.12, 0.04, Math.cos(a) * 0.12);
    b.rotation.y = a;
  }
  return g;
}

function tanaman(induk, x, z, s = 1) {
  const g = grup(induk, x, z);
  g.scale.setScalar(s);
  silinder(g, 0.26, 0.2, 0.42, bahan('#ece8e2', { kasar: 0.6 }), 0, 0.21, 0);
  silinder(g, 0.24, 0.24, 0.03, bahan('#5b4636'), 0, 0.42, 0);
  silinder(g, 0.035, 0.045, 0.4, bahan('#6e4d33'), 0, 0.6, 0, 6);
  [[0.34, 0.78, '#3f9a4e'], [0.29, 1.06, '#4caf5a'], [0.21, 1.31, '#3f9a4e'], [0.12, 1.5, '#57bb63']].forEach(([r, y, c]) => {
    const d = jala(g, new THREE.IcosahedronGeometry(r, 1), bahan(c, { datar: true, kasar: 0.85 }), 0, y, 0);
    d.scale.y = 0.85;
  });
  return g;
}

function sofa(induk, x, z, rotY) {
  const g = grup(induk, x, z, rotY);
  const kain = bahan('#234759', { kasar: 0.9 });
  kotak(g, 2.5, 0.38, 0.85, kain, 0, 0.21, 0);
  kotak(g, 2.5, 0.55, 0.22, kain, 0, 0.62, -0.33);
  kotak(g, 0.22, 0.55, 0.85, kain, -1.25, 0.36, 0);
  kotak(g, 0.22, 0.55, 0.85, kain, 1.25, 0.36, 0);
  ['#7599a3', '#acc2be', '#7599a3'].forEach((c, i) => kotak(g, 0.74, 0.1, 0.6, bahan(c, { kasar: 0.9 }), -0.78 + i * 0.78, 0.45, 0.05));
  return g;
}

function isiMejaRapat(permukaan) {
  const papanKetik = new Kanvas(192, 112).gambar((g, w, h) => {
    g.fillStyle = '#9cabb6'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#293b48';
    for (let r = 0; r < 4; r++) for (let k = 0; k < 12; k++) g.fillRect(10 + k * 14.5, 9 + r * 13, 12, 10);
    g.fillRect(60, 61, 72, 8);
    g.strokeStyle = '#637684'; g.lineWidth = 2; g.strokeRect(70, 77, 52, 27);
  });
  const matKetik = new THREE.MeshStandardMaterial({ map: papanKetik.tex });
  const rangka = bahan('#394b58', { kasar: 0.5 });
  for (const { p, hadap, laptop: tema } of Object.values(KURSI_RAPAT)) {
    if (!tema) continue;
    const laptop = grup(permukaan, p[0] - MEJA_RAPAT.x + hadap[0] * 0.61, p[1] - MEJA_RAPAT.z + hadap[1] * 0.61, sudutHadap(hadap) + Math.PI);
    kotak(laptop, 0.55, 0.025, 0.36, rangka, 0, 0.0125, 0);
    const ketik = jala(laptop, new THREE.PlaneGeometry(0.53, 0.34), matKetik, 0, 0.026, 0, false);
    ketik.rotation.x = -Math.PI / 2;
    const tutup = kotak(laptop, 0.55, 0.32, 0.022, rangka, 0, 0.18, -0.20);
    tutup.rotation.x = -0.22;
    const layar = new Kanvas(256, 160).gambar((g, w, h) => gambarMonitor(g, w, h, tema, 0));
    jala(tutup, new THREE.PlaneGeometry(0.51, 0.28), new THREE.MeshBasicMaterial({ map: layar.tex, toneMapped: false }), 0, 0, 0.012, false);
  }
  const catatan = new Kanvas(128, 176).gambar((g, w, h) => {
    g.fillStyle = '#faf9f4'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#446e86'; g.fillRect(14, 18, 60, 8);
    g.fillStyle = '#9eabb1';
    for (let i = 0; i < 7; i++) g.fillRect(14, 41 + i * 15, 98 - (i % 3) * 13, 3);
  });
  const matKertas = new THREE.MeshStandardMaterial({ map: catatan.tex });
  for (const [x, z, sudut] of [[-1.8, -0.54, 3.08], [-1.22, 0.5, -0.13], [0.08, 0.52, 0.09], [1.65, -0.50, 3.24]]) {
    const lembar = jala(permukaan, new THREE.PlaneGeometry(0.25, 0.35), matKertas, x, 0.003, z, false);
    lembar.rotation.order = 'YXZ';
    lembar.rotation.set(-Math.PI / 2, sudut, 0);
  }
}

// ---------- karakter ----------
function buatKarakter(def) {
  const gaya = GAYA[def.id] || { kulit: '#e0ac86', rambut: '#2b1d16', model: 'pendek', celana: '#2d3445' };
  const g = new THREE.Group();
  const badan = new THREE.Group();
  g.add(badan);
  const mBaju = bahan(def.warna, { kasar: 0.7 });
  const mKulit = bahan(gaya.kulit, { kasar: 0.6 });
  const mCelana = bahan(gaya.celana);
  const mSepatu = bahan('#22252b');
  const mRambut = bahan(gaya.rambut, { kasar: 0.9 });
  const kapsul = (r, l, m) => { const x = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 4, 12), m); x.castShadow = true; return x; };
  const tandai = (o) => o.traverse((c) => { c.userData.agen = def.id; });

  const kaki = [-1, 1].map((sisi) => {
    const paha = new THREE.Group();
    paha.position.set(sisi * 0.1, 0.62, 0);
    badan.add(paha);
    const p = kapsul(0.08, 0.12, mCelana); p.position.y = -0.13; paha.add(p);
    const lutut = new THREE.Group(); lutut.position.y = -0.26; paha.add(lutut);
    const b = kapsul(0.07, 0.2, mCelana); b.position.y = -0.15; lutut.add(b);
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.22), mSepatu); sp.position.set(0, -0.32, 0.04); sp.castShadow = true; lutut.add(sp);
    return { paha, lutut };
  });
  const torso = new THREE.Group();
  torso.position.y = 0.62;
  badan.add(torso);
  const tubuh = kapsul(0.21, 0.3, mBaju);
  tubuh.position.y = 0.36;
  tubuh.scale.set(1, 1, 0.78);
  torso.add(tubuh);
  const lengan = [-1, 1].map((sisi) => {
    const bahu = new THREE.Group();
    bahu.position.set(sisi * 0.27, 0.60, 0);
    torso.add(bahu);
    const a = kapsul(0.065, 0.26, mBaju); a.position.y = -0.18; bahu.add(a);
    const t = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), mKulit); t.position.y = -0.4; t.castShadow = true; bahu.add(t);
    return bahu;
  });
  const leher = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.1, 10), mKulit);
  leher.position.y = 0.74;
  torso.add(leher);
  const kepala = new THREE.Group();
  kepala.position.y = 0.91;
  torso.add(kepala);
  const h = new THREE.Mesh(new THREE.SphereGeometry(0.2, 22, 16), mKulit);
  h.castShadow = true;
  kepala.add(h);
  const mata = bahan('#1b1b1f', { kasar: 0.3 });
  for (const sx of [-0.07, 0.07]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), mata); e.position.set(sx, -0.005, 0.185); kepala.add(e); }
  const pipi = bahan('#f08f8f', { kasar: 0.9 });
  for (const sx of [-0.11, 0.11]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), pipi); e.position.set(sx, -0.06, 0.16); e.scale.z = 0.4; kepala.add(e); }

  const tutup = new THREE.Mesh(new THREE.SphereGeometry(0.218, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), gaya.model === 'topi' ? bahan(def.warna, { kasar: 0.7 }) : mRambut);
  tutup.rotation.x = -0.5;
  tutup.position.set(0, 0.012, -0.012);
  tutup.castShadow = true;
  kepala.add(tutup);
  if (gaya.model === 'keriting') {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), mRambut);
      b.position.set(Math.sin(a) * 0.15, 0.13 + (i % 2) * 0.03, Math.cos(a) * 0.12 - 0.04);
      b.castShadow = true;
      kepala.add(b);
    }
  } else if (gaya.model === 'panjang') {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.46, 0.14), mRambut);
    r.position.set(0, -0.14, -0.12);
    r.castShadow = true;
    kepala.add(r);
  } else if (gaya.model === 'topi') {
    const pet = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.025, 0.17), bahan(def.warna, { kasar: 0.7 }));
    pet.position.set(0, 0.11, 0.21);
    pet.rotation.x = 0.12;
    kepala.add(pet);
  } else if (gaya.model === 'cepol') {
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), mRambut);
    c.position.set(0, 0.2, -0.12);
    c.castShadow = true;
    kepala.add(c);
  } else if (gaya.model === 'kacamata') {
    const bingkai = bahan('#1b1b1f', { kasar: 0.3 });
    for (const sx of [-0.075, 0.075]) {
      const k = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.01, 6, 16), bingkai);
      k.position.set(sx, -0.005, 0.195);
      kepala.add(k);
    }
    const jembatan = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.01, 0.01), bingkai);
    jembatan.position.set(0, 0, 0.2);
    kepala.add(jembatan);
  }
  tandai(g);
  return { g, badan, torso, kaki, lengan, kepala };
}

// ---------- jalur jalan lewat pintu & koridor ----------
function wilayah([x, z]) {
  const kol = x < -6 ? 0 : x < 5 ? 1 : 2;
  if (z < BATAS_ATAS) return { baris: 'atas', kol };
  if (z > BATAS_BAWAH) return { baris: 'bawah', kol };
  return { baris: 'koridor', kol };
}
function jalurKe(a, b) {
  const wa = wilayah(a);
  const wb = wilayah(b);
  // Kursi sisi depan meja rapat dicapai lewat ujung meja agar tidak menembus meja.
  const rapatDepan = (w, p) => w.baris === 'bawah' && w.kol === 1 && p[1] > 6.8;
  const keluarRapat = (p) => [[p[0], 7.7], [-4.3, 7.7], [-4.3, 2.6]];
  if (wa.baris === wb.baris && (wa.baris === 'koridor' || wa.kol === wb.kol)) {
    if (rapatDepan(wb, b) && !rapatDepan(wa, a)) return [...keluarRapat(b).reverse(), b];
    if (rapatDepan(wa, a) && !rapatDepan(wb, b)) return [...keluarRapat(a), b];
    return [b];
  }
  const pintu = (w) => {
    const x = PINTU[w.baris][w.kol];
    const zp = w.baris === 'atas' ? BATAS_ATAS : BATAS_BAWAH;
    return [[x, w.baris === 'atas' ? zp - 0.9 : zp + 0.9], [x, zp], [x, KORIDOR_Z]];
  };
  const titik = [];
  if (rapatDepan(wa, a)) titik.push(...keluarRapat(a));
  if (wa.baris !== 'koridor') titik.push(...pintu(wa));
  if (wb.baris !== 'koridor') titik.push(...pintu(wb).reverse());
  if (rapatDepan(wb, b)) titik.push(...keluarRapat(b).reverse());
  titik.push(b);
  return titik;
}
// Jalur A* di grid denah yang menghindari dinding & perabot, lalu diluruskan.
const PETA = (() => {
  const sel = 0.25;
  const kolom = Math.round(32 / sel);
  const barisan = Math.round(20 / sel);
  const tepi = 0.3;
  const blok = new Uint8Array(kolom * barisan);
  for (let j = 0; j < barisan; j++) {
    for (let i = 0; i < kolom; i++) {
      const x = -16 + (i + 0.5) * sel;
      const z = -10 + (j + 0.5) * sel;
      let kena = x < -16 + tepi || x > 16 - tepi || z < -10 + tepi || z > 10 - tepi;
      for (const [cx, cz, w, d] of HALANGAN) {
        if (kena) break;
        kena = Math.abs(x - cx) < w / 2 + tepi && Math.abs(z - cz) < d / 2 + tepi;
      }
      for (const [x1, z1, x2, z2] of SEGMEN_DINDING) {
        if (kena) break;
        const px = Math.max(Math.min(x1, x2), Math.min(Math.max(x1, x2), x));
        const pz = Math.max(Math.min(z1, z2), Math.min(Math.max(z1, z2), z));
        kena = Math.hypot(x - px, z - pz) < tepi;
      }
      blok[j * kolom + i] = kena ? 1 : 0;
    }
  }
  return { sel, kolom, barisan, blok };
})();
function cariJalur(a, b) {
  const { sel, kolom, barisan, blok } = PETA;
  const ke = ([x, z]) => [Math.min(kolom - 1, Math.max(0, Math.floor((x + 16) / sel))), Math.min(barisan - 1, Math.max(0, Math.floor((z + 10) / sel)))];
  const bebas = (i, j) => i >= 0 && j >= 0 && i < kolom && j < barisan && !blok[j * kolom + i];
  const pusat = (n) => [-16 + ((n % kolom) + 0.5) * sel, -10 + (Math.floor(n / kolom) + 0.5) * sel];
  // titik di dalam perabot (mis. kursi) dicari sel bebas terdekat
  const terdekat = (p) => {
    const [i0, j0] = ke(p);
    if (bebas(i0, j0)) return j0 * kolom + i0;
    for (let r = 1; r < 8; r++) {
      let terbaik = -1;
      let min = Infinity;
      for (let dj = -r; dj <= r; dj++) {
        for (let di = -r; di <= r; di++) {
          if (Math.max(Math.abs(di), Math.abs(dj)) !== r || !bebas(i0 + di, j0 + dj)) continue;
          const n = (j0 + dj) * kolom + i0 + di;
          const [x, z] = pusat(n);
          const d = Math.hypot(x - p[0], z - p[1]);
          if (d < min) { min = d; terbaik = n; }
        }
      }
      if (terbaik >= 0) return terbaik;
    }
    return -1;
  };
  const s = terdekat(a);
  const g = terdekat(b);
  if (s < 0 || g < 0) return null;
  const biaya = new Float32Array(kolom * barisan).fill(Infinity);
  const asal = new Int32Array(kolom * barisan).fill(-1);
  const tutup = new Uint8Array(kolom * barisan);
  const [gi, gj] = [g % kolom, Math.floor(g / kolom)];
  const h = (n) => {
    const dx = Math.abs((n % kolom) - gi);
    const dz = Math.abs(Math.floor(n / kolom) - gj);
    return Math.max(dx, dz) + 0.414 * Math.min(dx, dz);
  };
  const antre = [[h(s), s]];
  biaya[s] = 0;
  const naik = (k) => { while (k > 0) { const p = (k - 1) >> 1; if (antre[p][0] <= antre[k][0]) break; [antre[p], antre[k]] = [antre[k], antre[p]]; k = p; } };
  const turun = (k) => {
    for (;;) {
      const l = k * 2 + 1;
      const r = l + 1;
      let m = k;
      if (l < antre.length && antre[l][0] < antre[m][0]) m = l;
      if (r < antre.length && antre[r][0] < antre[m][0]) m = r;
      if (m === k) break;
      [antre[m], antre[k]] = [antre[k], antre[m]];
      k = m;
    }
  };
  while (antre.length) {
    const [, n] = antre[0];
    const akhir = antre.pop();
    if (antre.length) { antre[0] = akhir; turun(0); }
    if (tutup[n]) continue;
    tutup[n] = 1;
    if (n === g) break;
    const i = n % kolom;
    const j = Math.floor(n / kolom);
    for (let dj = -1; dj <= 1; dj++) {
      for (let di = -1; di <= 1; di++) {
        if ((!di && !dj) || !bebas(i + di, j + dj)) continue;
        if (di && dj && (!bebas(i + di, j) || !bebas(i, j + dj))) continue;
        const m = (j + dj) * kolom + i + di;
        const c = biaya[n] + (di && dj ? 1.414 : 1);
        if (c < biaya[m]) { biaya[m] = c; asal[m] = n; antre.push([c + h(m), m]); naik(antre.length - 1); }
      }
    }
  }
  if (!tutup[g]) return null;
  const sel2 = [];
  for (let n = g; n !== -1; n = asal[n]) sel2.push(pusat(n));
  const titik = [a, ...sel2.reverse(), b];
  // luruskan: lompat ke titik terjauh yang masih terlihat tanpa melewati sel terblokir
  const terlihat = (p, q) => {
    const langkah = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / (sel * 0.4)) + 1;
    for (let t = 0; t <= langkah; t++) {
      const [i, j] = ke([p[0] + ((q[0] - p[0]) * t) / langkah, p[1] + ((q[1] - p[1]) * t) / langkah]);
      if (!bebas(i, j)) return false;
    }
    return true;
  };
  const hasil = [];
  let idx = 0;
  while (idx < titik.length - 1) {
    let lompat = idx + 1;
    for (let k = titik.length - 1; k > idx + 1; k--) if (terlihat(titik[idx], titik[k])) { lompat = k; break; }
    idx = lompat;
    hasil.push(titik[idx]);
  }
  return hasil;
}
function tujuan(id, s) {
  const st = s || { status: 'santai', ruang: RUANG_ASAL[id] };
  if (st.ruang === 'ruang-rapat' && KURSI_RAPAT[id]) return KURSI_RAPAT[id];
  if (st.status === 'santai' && SANTAI[id]) return SANTAI[id];
  if (st.ruang === 'studio-kreasi' && TITIK_STUDIO[st.aksi]) return TITIK_STUDIO[st.aksi];
  const ruang = MEJA[st.ruang] ? st.ruang : RUANG_ASAL[id];
  const m = MEJA[ruang] || MEJA.koordinasi;
  const pemilik = Object.keys(RUANG_ASAL).find((a) => RUANG_ASAL[a] === ruang);
  if (pemilik && pemilik !== id) return { p: [m.x + 1.15, m.z + 0.7], hadap: [-1, -0.6] };
  return { p: [m.x, m.z + DUDUK_MEJA], hadap: [0, -1], duduk: true, komputer: true };
}

// ---------- adegan utama ----------
export function buatKantor(wadah, opsi) {
  const definisi = opsi.definisi || [];
  const status = opsi.status || {};
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.domElement.className = 'kv3-kanvas';
  wadah.appendChild(renderer.domElement);
  const label = new CSS2DRenderer();
  label.domElement.className = 'kv3-label-lapis';
  wadah.appendChild(label.domElement);

  const scene = new THREE.Scene();
  const kamera = new THREE.PerspectiveCamera(36, 1, 0.5, 200);
  kamera.position.copy(KAMERA_AWAL.pos);
  const kontrol = new OrbitControls(kamera, renderer.domElement);
  kontrol.target.copy(KAMERA_AWAL.target);
  kontrol.enableDamping = true;
  kontrol.dampingFactor = 0.08;
  kontrol.minDistance = 8;
  kontrol.maxDistance = 85;
  kontrol.minPolarAngle = 0.3;
  kontrol.maxPolarAngle = 1.28;
  kontrol.screenSpacePanning = false;
  kontrol.autoRotateSpeed = 0.6;
  kontrol.update();

  // cahaya
  scene.add(new THREE.HemisphereLight('#e8f4ff', '#acb9b5', 1.3));
  scene.add(new THREE.AmbientLight('#ffffff', 0.25));
  const matahari = new THREE.DirectionalLight('#fff6e9', 1.9);
  matahari.position.set(-12, 26, 14);
  matahari.castShadow = true;
  matahari.shadow.mapSize.set(2048, 2048);
  Object.assign(matahari.shadow.camera, { left: -22, right: 22, top: 18, bottom: -18, near: 1, far: 70 });
  matahari.shadow.bias = -0.0004;
  matahari.shadow.normalBias = 0.02;
  scene.add(matahari, matahari.target);

  // ---------- bangunan ----------
  const dunia = new THREE.Group();
  scene.add(dunia);
  kotak(dunia, 33.25, 0.38, 21.25, bahan('#365769'), 0, -0.34, 0);
  kotak(dunia, 33.5, 0.14, 21.5, bahan('#bacdd3'), 0, -0.08, 0);
  const lantai = new THREE.Mesh(new THREE.PlaneGeometry(32, 20), new THREE.MeshStandardMaterial({ map: teksturKayu(), roughness: 0.75 }));
  lantai.rotation.x = -Math.PI / 2;
  lantai.receiveShadow = true;
  dunia.add(lantai);
  const tenun = new Kanvas(512, 384).gambar((g, w, h) => {
    g.fillStyle = '#fff';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c9d1cf';
    g.lineWidth = 3;
    g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#f0f3f2';
    for (let y = 16; y < h - 16; y += 6) g.fillRect(16, y, w - 32, 1);
  });
  const karpet = (x0, z0, x1, z1, c, polos = false) => {
    const mat = polos ? bahan(c) : new THREE.MeshStandardMaterial({ color: c, map: tenun.tex, roughness: 0.95 });
    const k = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), mat);
    k.rotation.x = -Math.PI / 2;
    k.position.set((x0 + x1) / 2, 0.012, (z0 + z1) / 2);
    k.receiveShadow = true;
    dunia.add(k);
  };
  karpet(-15.4, -9.5, -6.6, -3.2, '#97b5c3');
  karpet(-5.4, -9.5, 4.4, -3.2, '#7fa7bb');
  karpet(5.6, -9.5, 15.5, -3.2, '#a5b6c8');
  karpet(-15, -1.25, 15, 0.25, '#b7cbd0', true);
  karpet(-15.5, 2.2, -6.6, 9.5, '#afc4bb');
  karpet(-4.6, 2.8, 3.6, 8.8, '#7599ac');
  karpet(5.8, 2.4, 15.3, 9.4, '#96b39a', true);

  const dinding = bahan('#e1e9e9', { kasar: 0.9 });
  const tepi = bahan('#36566a', { kasar: 0.5 });
  kotak(dunia, 32.5, 2.6, 0.25, dinding, 0, 1.3, -10.12);
  kotak(dunia, 32.5, 0.08, 0.3, tepi, 0, 2.62, -10.12);
  for (const sx of [-1, 1]) {
    kotak(dunia, 0.25, 2.6, 20.5, dinding, sx * 16.12, 1.3, 0);
    kotak(dunia, 0.3, 0.08, 20.5, tepi, sx * 16.12, 2.62, 0);
  }
  kotak(dunia, 32.5, 0.55, 0.25, dinding, 0, 0.275, 10.12);
  kotak(dunia, 32.5, 0.06, 0.3, tepi, 0, 0.57, 10.12);
  const kacaJendela = new THREE.MeshStandardMaterial({ color: '#9ed0f5', emissive: '#6fb6ee', emissiveIntensity: 0.35, roughness: 0.15 });
  const jendela = (x, z, rotY) => {
    const g = grup(dunia, x, z, rotY);
    kotak(g, 1.7, 0.8, 0.05, tepi, 0, 1.75, 0, false);
    kotak(g, 1.56, 0.66, 0.06, kacaJendela, 0, 1.75, 0.005, false);
    kotak(g, 0.04, 0.66, 0.07, tepi, 0, 1.75, 0.01, false);
  };
  [-13.5, -8.5, 7.4, 13.6].forEach((x) => jendela(x, -9.97, 0));
  [-7, 5.5].forEach((z) => jendela(-15.97, z, Math.PI / 2));
  [-6, 4, 7.6].forEach((z) => jendela(15.97, z, -Math.PI / 2));

  // partisi kaca: celah = pintu
  SEKAT_ATAS.forEach(([a, b]) => partisiKaca(dunia, a, BATAS_ATAS, b, BATAS_ATAS));
  SEKAT_BAWAH.forEach(([a, b]) => partisiKaca(dunia, a, BATAS_BAWAH, b, BATAS_BAWAH));
  for (const x of [-6, 5]) {
    partisiKaca(dunia, x, -10, x, BATAS_ATAS);
    partisiKaca(dunia, x, BATAS_BAWAH, x, 10);
  }

  // papan nama kantor di partisi koridor
  const papanNama = new Kanvas(1024, 128).gambar((g, w, h) => {
    g.fillStyle = '#193d55'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#a9c7d6'; g.fillRect(0, 0, 18, h);
    g.fillStyle = '#f7fbfd'; g.font = `600 64px ${HURUF}`; g.textBaseline = 'middle';
    g.fillText('KLIPORA  /  STUDIO', 48, h / 2 + 4);
  });
  const nama = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.45), new THREE.MeshBasicMaterial({ map: papanNama.tex, toneMapped: false }));
  nama.position.set(2.5, 1.45, BATAS_ATAS + 0.03);
  dunia.add(nama);

  // ---------- perabot ----------
  const mejaObj = {};
  const objKursi = [];
  for (const [ruang, def] of Object.entries(MEJA)) {
    mejaObj[ruang] = meja(dunia, def);
    objKursi.push(kursi(dunia, def.x, def.z + DUDUK_MEJA, [0, -1]));
  }
  // koordinasi
  const sofaKoor = sofa(dunia, -15.2, -8.2, Math.PI / 2);
  sofaKoor.scale.setScalar(0.8);
  objKursi.push(sofaKoor);
  const globe = grup(dunia, -7.3, -8.9);
  silinder(globe, 0.18, 0.24, 0.05, tepi, 0, 0.03, 0);
  silinder(globe, 0.025, 0.025, 0.85, tepi, 0, 0.45, 0, 8);
  jala(globe, new THREE.SphereGeometry(0.26, 20, 16), bahan('#3f7fd1', { kasar: 0.5 }), 0, 1.02, 0);
  const lampu = grup(dunia, -8.2, -9.2);
  silinder(lampu, 0.16, 0.2, 0.04, tepi, 0, 0.02, 0);
  silinder(lampu, 0.02, 0.02, 1.4, tepi, 0, 0.72, 0, 8);
  silinder(lampu, 0.12, 0.2, 0.25, bahan('#f5ead6', { kasar: 0.7 }), 0, 1.5, 0);
  const lemari = grup(dunia, -10.3, -9.7);
  kotak(lemari, 1.4, 1.1, 0.5, bahan('#ede6da', { kasar: 0.6 }), 0, 0.55, 0);
  for (let i = 0; i < 3; i++) kotak(lemari, 1.3, 0.02, 0.02, tepi, 0, 0.25 + i * 0.35, 0.26, false);
  tanaman(dunia, -15.3, -9.4, 0.9);
  // jam dinding (menunjukkan waktu nyata)
  const jamG = grup(dunia, -11, -9.96);
  const muka = new Kanvas(128, 128).gambar((g, w) => {
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 4, 0, Math.PI * 2); g.fill();
    g.lineWidth = 6; g.strokeStyle = '#2f3540'; g.stroke();
    g.fillStyle = '#2f3540';
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.fillRect(w / 2 + Math.sin(a) * 48 - 2, w / 2 - Math.cos(a) * 48 - 2, 4, 4); }
  });
  const jamMuka = new THREE.Mesh(new THREE.CircleGeometry(0.3, 32), new THREE.MeshBasicMaterial({ map: muka.tex, toneMapped: false }));
  jamMuka.position.set(0, 1.95, 0.02);
  jamG.add(jamMuka);
  const jarum = (pj, tb) => {
    const p = new THREE.Group(); p.position.set(0, 1.95, 0.03); jamG.add(p);
    const m = new THREE.Mesh(new THREE.BoxGeometry(tb, pj, 0.01), new THREE.MeshBasicMaterial({ color: '#2f3540' }));
    m.position.y = pj / 2; p.add(m);
    return p;
  };
  const jarumJam = jarum(0.14, 0.025);
  const jarumMenit = jarum(0.21, 0.016);

  // studio kreasi: papan storyboard, layar pratinjau, meja foto, rak buku
  const papanSb = new Kanvas(1024, 420);
  const bingkaiSb = grup(dunia, -3, -9.97);
  kotak(bingkaiSb, 5.1, 2.1, 0.06, tepi, 0, 1.45, 0, false);
  const permukaanSb = new THREE.Mesh(new THREE.PlaneGeometry(4.95, 1.98), new THREE.MeshBasicMaterial({ map: papanSb.tex, toneMapped: false }));
  permukaanSb.position.set(0, 1.45, 0.035);
  bingkaiSb.add(permukaanSb);
  const layarPrev = new Kanvas(640, 380);
  const tv = grup(dunia, 2.6, -9.97);
  kotak(tv, 2.3, 1.38, 0.08, bahan('#16191f', { kasar: 0.4 }), 0, 1.5, 0, false);
  const permukaanTv = new THREE.Mesh(new THREE.PlaneGeometry(2.18, 1.28), new THREE.MeshBasicMaterial({ map: layarPrev.tex, toneMapped: false }));
  permukaanTv.position.set(0, 1.5, 0.045);
  tv.add(permukaanTv);
  const mejaFotoG = grup(dunia, -1.2, -5.6);
  kotak(mejaFotoG, 2.6, 0.06, 0.95, bahan('#e9cfa8', { kasar: 0.6 }), 0, 0.78, 0);
  for (const [x, z] of [[-1.2, -0.4], [1.2, -0.4], [-1.2, 0.4], [1.2, 0.4]]) kotak(mejaFotoG, 0.06, 0.76, 0.06, tepi, x, 0.38, z);
  const fotoG = new THREE.Group();
  mejaFotoG.add(fotoG);
  const rak = grup(dunia, -5.6, -7.6, Math.PI / 2);
  kotak(rak, 1.5, 1.8, 0.4, bahan('#d8b48a', { kasar: 0.7 }), 0, 0.9, 0);
  const warnaBuku = ['#638fa9', '#2f6fed', '#1f9d6b', '#d1a23b', '#a24bd1', '#c2414b'];
  for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) {
    kotak(rak, 0.12, 0.38 + ((i * 7 + r) % 3) * 0.04, 0.3, bahan(warnaBuku[(i + r) % 6]), -0.6 + i * 0.165, 0.38 + r * 0.55, 0.08, false);
  }
  tanaman(dunia, 4.4, -9.4, 0.85);

  // produksi: papan catatan tempel
  const catatan = new Kanvas(512, 220).gambar((g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    const c = ['#ffd166', '#ff8fa3', '#7aa2ff', '#5ee0b5', '#c39bff', '#ffb26b'];
    for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) { g.fillStyle = c[(i + r * 2) % 6]; g.fillRect(18 + i * 70, 16 + r * 68, 56, 54); }
  });
  const pCatatan = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.65), new THREE.MeshBasicMaterial({ map: catatan.tex, toneMapped: false }));
  pCatatan.position.set(10.5, 1.75, -9.96);
  dunia.add(pCatatan);
  tanaman(dunia, 5.6, -9.4, 0.85);
  const printer = grup(dunia, 15.4, -4.2);
  kotak(printer, 0.6, 0.75, 0.55, bahan('#eceff3', { kasar: 0.5 }), 0, 0.375, 0);
  kotak(printer, 0.5, 0.06, 0.4, bahan('#2f3540'), 0, 0.78, 0);

  // koridor
  const vending = grup(dunia, 15.45, -0.5, -Math.PI / 2);
  kotak(vending, 1, 1.95, 0.7, bahan('#416d88', { kasar: 0.5 }), 0, 0.975, 0);
  kotak(vending, 0.62, 1.1, 0.02, new THREE.MeshStandardMaterial({ color: '#cfe8ff', emissive: '#9fd0ff', emissiveIntensity: 0.4 }), -0.1, 1.2, 0.36, false);
  const bangku = (x, z, pj, rotY = 0) => {
    const g = grup(dunia, x, z, rotY);
    kotak(g, pj, 0.07, 0.5, bahan('#d9a36b', { kasar: 0.6 }), 0, 0.42, 0);
    for (const sx of [-1, 1]) kotak(g, 0.06, 0.42, 0.42, tepi, sx * (pj / 2 - 0.15), 0.21, 0);
    objKursi.push(g);
    return g;
  };
  bangku(7, -2.0, 1.8);

  // lounge
  objKursi.push(sofa(dunia, -15.2, 5.5, Math.PI / 2));
  objKursi.push(sofa(dunia, SOFA_KANAN.x, SOFA_KANAN.z, -Math.PI / 2));
  const mejaBundar = grup(dunia, -12.3, 5.5);
  silinder(mejaBundar, 0.62, 0.62, 0.05, bahan('#e0a774', { kasar: 0.6 }), 0, 0.55, 0, 32);
  silinder(mejaBundar, 0.05, 0.05, 0.52, tepi, 0, 0.27, 0, 8);
  silinder(mejaBundar, 0.3, 0.3, 0.03, tepi, 0, 0.015, 0, 24);
  kotak(mejaBundar, 0.2, 0.04, 0.26, bahan('#d63a3a'), 0.1, 0.6, -0.05);
  silinder(mejaBundar, 0.05, 0.045, 0.1, bahan('#ffffff', { kasar: 0.4 }), -0.2, 0.63, 0.15, 12);
  [[-7.4, 3.0, '#527d91'], [-7.6, 8.7, '#729587']].forEach(([x, z, c]) => {
    const b = jala(dunia, new THREE.SphereGeometry(0.45, 20, 14), bahan(c, { kasar: 0.85 }), x, 0.24, z);
    b.scale.set(1, 0.55, 1);
    objKursi.push(b);
  });
  const arcade = grup(dunia, -15.5, 2.4, Math.PI / 2);
  kotak(arcade, 0.75, 1.75, 0.7, bahan('#5b2bb5', { kasar: 0.5 }), 0, 0.875, 0);
  const layarArcade = kotak(arcade, 0.55, 0.42, 0.02, new THREE.MeshStandardMaterial({ color: '#43e0ff', emissive: '#22c7ff', emissiveIntensity: 0.9 }), 0, 1.3, 0.36, false);
  layarArcade.rotation.x = -0.2;
  kotak(arcade, 0.6, 0.06, 0.3, bahan('#2a1260'), 0, 0.98, 0.4);
  const galon = grup(dunia, -15.4, 3.4);
  kotak(galon, 0.4, 0.95, 0.4, bahan('#f2f2f2', { kasar: 0.5 }), 0, 0.475, 0);
  silinder(galon, 0.16, 0.16, 0.42, new THREE.MeshPhysicalMaterial({ color: '#7cc4ff', transparent: true, opacity: 0.7, roughness: 0.1 }), 0, 1.16, 0, 16);
  tanaman(dunia, -6.6, 2.1, 0.9);

  // ruang rapat
  const mejaRapat = grup(dunia, MEJA_RAPAT.x, MEJA_RAPAT.z);
  const daunMeja = kotak(mejaRapat, 5, 0.08, 1.9, bahan('#d2bda0', { kasar: 0.55 }), 0, 0.74, 0);
  const permukaanMeja = grup(daunMeja, 0, 0);
  permukaanMeja.position.y = 0.04;
  isiMejaRapat(permukaanMeja);
  for (const [x, z] of [[-2.2, -0.7], [2.2, -0.7], [-2.2, 0.7], [2.2, 0.7]]) kotak(mejaRapat, 0.08, 0.72, 0.08, tepi, x, 0.36, z);
  for (const k of Object.values(KURSI_RAPAT)) objKursi.push(kursi(dunia, k.p[0], k.p[1], k.hadap, '#315a70'));
  objKursi.push(kursi(dunia, -3.6, 5.8, [1, 0], '#315a70'));
  objKursi.push(kursi(dunia, 2.6, 5.8, [-1, 0], '#315a70'));
  const layarRapat = new Kanvas(640, 300);
  // dinding TV: panel kayu menempel di partisi kaca, meja media, dan TV di tengahnya
  const tvRapat = grup(dunia, TV_RAPAT_X, BATAS_BAWAH + 0.05);
  kotak(tvRapat, 2.9, 2.0, 0.05, bahan('#7a5539', { kasar: 0.7 }), 0, 1.0, 0, false);
  for (const sx of [-1.2, -0.6, 0, 0.6, 1.2]) kotak(tvRapat, 0.03, 2.0, 0.02, bahan('#5e402b', { kasar: 0.7 }), sx, 1.0, 0.035, false);
  kotak(tvRapat, 2.4, 0.42, 0.42, bahan('#f1ede6', { kasar: 0.5 }), 0, 0.21, 0.26);
  kotak(tvRapat, 2.42, 0.03, 0.44, bahan('#c99a6b', { kasar: 0.5 }), 0, 0.435, 0.26);
  kotak(tvRapat, 0.9, 0.08, 0.1, bahan('#22262e', { kasar: 0.4 }), 0, 0.49, 0.2);
  kotak(tvRapat, 2.24, 1.08, 0.06, bahan('#16191f', { kasar: 0.4 }), 0, 1.4, 0.08, false);
  const permukaanRapat = new THREE.Mesh(new THREE.PlaneGeometry(2.12, 0.98), new THREE.MeshBasicMaterial({ map: layarRapat.tex, toneMapped: false }));
  permukaanRapat.position.set(0, 1.4, 0.115);
  tvRapat.add(permukaanRapat);
  const potTv = grup(tvRapat, 0.95, 0.26);
  potTv.position.y = 0.45;
  silinder(potTv, 0.08, 0.06, 0.14, bahan('#e7e2d8'), 0, 0.07, 0, 12);
  silinder(potTv, 0.02, 0.11, 0.22, bahan('#4c9a5b', { kasar: 0.8 }), 0, 0.25, 0, 8);
  const papanTulis = grup(dunia, 3.9, 7.6, -Math.PI / 2.4);
  kotak(papanTulis, 1.3, 0.85, 0.04, bahan('#fbfbfb', { kasar: 0.3 }), 0, 1.3, 0);
  for (const sx of [-0.6, 0.6]) kotak(papanTulis, 0.04, 1.7, 0.04, tepi, sx, 0.85, 0);
  tanaman(dunia, 4.3, 9.3, 0.95);
  tanaman(dunia, -5.4, 9.3, 0.95);

  // taman
  bangku(10.6, 5.85, 2.6);
  bangku(13.8, 3.1, 1.6, Math.PI / 2);
  POHON_TAMAN.forEach(([x, z]) => tanaman(dunia, x, z, 0.9));
  const batu = bahan('#e2e4d9');
  for (const [x, z] of [[10, 2.65], [9.3, 3.45], [8.6, 4.25], [8.1, 5.2], [7.95, 6.2], [8, 7.2], [8.1, 8.2]]) {
    const pijakan = silinder(dunia, 0.46, 0.46, 0.035, batu, x, 0.03, z, 10);
    pijakan.scale.z = 0.7;
  }
  const [xKolam, zKolam, lebarKolam, dalamKolam] = KOLAM_TAMAN;
  const kolam = grup(dunia, xKolam, zKolam);
  kotak(kolam, lebarKolam, 0.18, dalamKolam, tepi, 0, 0.09, 0);
  kotak(kolam, lebarKolam, 0.07, dalamKolam, batu, 0, 0.215, 0);
  kotak(kolam, lebarKolam - 0.22, 0.015, dalamKolam - 0.22, bahan('#4fa6b6', { kasar: 0.26 }), 0, 0.255, 0, false);
  silinder(kolam, 0.15, 0.27, 0.48, tepi, 0, 0.50, 0);
  silinder(kolam, 0.36, 0.16, 0.16, batu, 0, 0.82, 0);
  const air = bahan('#b8e4ed', { kasar: 0.25 });
  const riak = [-1, 1].map((sisi) => {
    const aliran = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(sisi * 0.08, 0.9, 0), new THREE.Vector3(sisi * 0.65, 1.8, 0),
      new THREE.Vector3(sisi * 1.13, 0.27, 0));
    jala(kolam, new THREE.TubeGeometry(aliran, 16, 0.027, 6, false), air, 0, 0, 0, false);
    const lingkar = jala(kolam, new THREE.RingGeometry(0.26, 0.29, 32), air, sisi * 1.13, 0.275, 0, false);
    lingkar.rotation.x = -Math.PI / 2;
    return lingkar;
  });
  const riakBergerak = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // label ruang
  const objLabel = [];
  for (const [teks, x, z] of LABEL_RUANG) {
    const d = document.createElement('div');
    d.className = 'kv3-ruang';
    d.textContent = teks;
    const o = new CSS2DObject(d);
    o.position.set(x, 0.05, z);
    scene.add(o);
    objLabel.push(o);
  }

  // ---------- karakter ----------
  const karakter = {};
  const cincin = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.5, 40), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, toneMapped: false }));
  cincin.rotation.x = -Math.PI / 2;
  cincin.visible = false;
  scene.add(cincin);
  let dipilih = null;
  let ikuti = false;

  definisi.forEach((def, i) => {
    const k = buatKarakter(def);
    k.id = def.id;
    k.def = def;
    k.fase = i * 1.7;
    k.jalur = [];
    k.akhir = tujuan(def.id, status[def.id]);
    scene.add(k.g);
    const wrap = document.createElement('div');
    wrap.className = 'kv3-label';
    wrap.innerHTML = `<div><div class="kv3-bubble" hidden></div><button type="button" class="kv3-tag" style="--w:${esc(def.warna)}"></button></div>`;
    k.bubble = wrap.querySelector('.kv3-bubble');
    k.tag = wrap.querySelector('.kv3-tag');
    k.tag.addEventListener('click', () => pilih(def.id, true));
    const o = new CSS2DObject(wrap);
    o.position.set(0, 1.98, 0);
    k.g.add(o);
    k.label = o;
    karakter[def.id] = k;
    terapkan(def.id, status[def.id], true);
  });

  function perbaruiLabel(k, s) {
    const st = (s && s.status) || 'santai';
    const peran = PERAN_PENDEK[k.id] || k.def.jabatan || '';
    k.tag.title = `${k.def.nama} · ${peran} · ${st}`;
    k.tag.setAttribute('aria-label', k.tag.title);
    k.tag.innerHTML = `<i></i><b>${esc(k.def.nama)}</b><span class="peran">${esc(peran)}</span>`;
    k.tag.classList.toggle('dipilih', dipilih === k.id);
    const teks = s && s.bubble ? `${PROP[s.aksi] ? PROP[s.aksi] + ' ' : ''}${s.bubble}` : '';
    k.bubble.hidden = !teks;
    k.bubble.textContent = teks.length > 90 ? `${teks.slice(0, 88)}…` : teks;
  }

  function terapkan(id, s, awal) {
    const k = karakter[id];
    if (!k) return;
    k.s = s;
    const tj = tujuan(id, s);
    const lama = k.akhir;
    k.akhir = tj;
    if (awal) {
      k.g.position.set(tj.p[0], tj.duduk ? (tj.y ?? -0.2) : 0, tj.p[1]);
      k.g.rotation.y = sudutHadap(tj.hadap);
      k.jalur = [];
    } else {
      const kini = [k.g.position.x, k.g.position.z];
      k.jalur = Math.hypot(tj.p[0] - kini[0], tj.p[1] - kini[1]) > 0.05 ? rute(k, tj, lama) : [];
      k.menjelajah = false;
      k.jeda = null;
      k.teksTiba = null;
      k.putaran = 0;
      // agent lain yang sedang mampir di titik ini segera pindah
      for (const o of Object.values(karakter)) {
        if (o !== k && o.menjelajah && Math.hypot(o.akhir.p[0] - tj.p[0], o.akhir.p[1] - tj.p[1]) < 0.8) o.jeda = 0;
      }
    }
    perbaruiLabel(k, s);
    perbaruiLayar();
  }

  function perbaruiLayar() {
    for (const [ruang, m] of Object.entries(mejaObj)) {
      const pemilik = Object.keys(RUANG_ASAL).find((a) => RUANG_ASAL[a] === ruang);
      const s = status[pemilik];
      const nyala = s && s.status !== 'santai';
      for (const mat of m.layar) mat.color.set(nyala ? '#ffffff' : '#5d6472');
    }
  }

  function pilih(id, fokus) {
    dipilih = dipilih === id && !fokus ? null : id;
    for (const k of Object.values(karakter)) k.tag.classList.toggle('dipilih', k.id === dipilih);
    const k = karakter[dipilih];
    cincin.visible = !!k;
    if (k) cincin.material.color.set(k.def.warna);
    if (k && fokus) {
      ikuti = false;
      const t = new THREE.Vector3(k.g.position.x, 0.8, k.g.position.z);
      const arah = kamera.position.clone().sub(kontrol.target).normalize();
      terbangKe(t.clone().add(arah.multiplyScalar(11)), t);
    }
    if (opsi.onPilih) opsi.onPilih(dipilih);
  }

  // ---------- studio & rapat ----------
  const cacheGambar = new Map();
  let dataStudio = opsi.studio || null;
  let statusMk = status['mas-kreasi'] || null;
  function gambar(url) {
    let im = cacheGambar.get(url);
    if (!im) {
      im = new Image();
      im.onload = () => { im.siap = true; gambarStudio(); };
      im.src = url;
      cacheGambar.set(url, im);
    }
    return im.siap ? im : null;
  }

  // Papan untuk proyek potong klip: sumber, rentang waktu di pita film, dan 5 tahap agen yang ikut status langsung.
  const LANGKAH_KLIP = [['mas-kreasi', 'Pilih momen'], ['mbak-suara', 'Subtitle'], ['kak-potong', 'Potong 9:16'], ['mbak-kata', 'Caption'], ['pak-nilai', 'Cek mutu']];
  const LABEL_SUB = { karaoke: 'Karaoke', biasa: 'Biasa', estetik: 'Estetik', tegas: 'Tegas', neon: 'Neon', ketik: 'Ketik', paduan: 'Paduan', tangga: 'Tangga', maroon: 'Maroon', klasik: 'Klasik', manis: 'Manis', jumbo: 'Jumbo', kinetik: 'Kinetik', coret: 'Coret' };
  const fmtWaktu = (s) => {
    s = Math.max(0, Math.round(s || 0));
    const j = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), d = String(s % 60).padStart(2, '0');
    return j ? `${j}:${String(m).padStart(2, '0')}:${d}` : `${m}:${d}`;
  };
  const inisial = (n) => String(n || '?').split(/\s+/).map((k) => k[0]).join('').slice(0, 2).toUpperCase();

  function tahapKlip(d) {
    if (['menunggu_review', 'disetujui'].includes(d.status)) return LANGKAH_KLIP.length;
    return LANGKAH_KLIP.findIndex(([a]) => status[a] && status[a].status === 'bekerja' && status[a].proyek === d.id);
  }

  function gambarPapanKlip(g, w, h, d) {
    const k = d.klip;
    g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, w, h);
    g.textBaseline = 'alphabetic';
    g.fillStyle = '#20242c'; g.font = `700 30px ${HURUF}`; g.textAlign = 'left'; g.fillText('PAPAN KLIP', 28, 46);
    g.fillStyle = '#7a8394'; g.font = `500 20px ${HURUF}`; g.textAlign = 'right'; g.fillText(potongTeks(g, d.judul, 600), w - 28, 44);

    const yt = k.sumber === 'youtube';
    const lc = yt ? 112 : 78;
    g.textAlign = 'left';
    g.fillStyle = yt ? '#e5322d' : '#4f6bed'; bulat(g, 28, 64, lc, 30, 15); g.fill();
    g.fillStyle = '#ffffff'; g.font = `700 15px ${HURUF}`; g.fillText(yt ? '▶ YouTube' : '▣ File', 44, 85);
    g.fillStyle = '#2a2f39'; g.font = `600 18px ${HURUF}`; g.fillText(potongTeks(g, k.nama_sumber, 520), 28 + lc + 14, 86);
    g.textAlign = 'right'; g.fillStyle = '#638fa9'; g.font = `700 20px ${HURUF}`;
    g.fillText(`${fmtWaktu(k.mulai)} – ${fmtWaktu(k.mulai + k.durasi)} · ${Math.round(k.durasi)} dtk`, w - 28, 86);

    const fx = 28, fy = 108, fw = w - 56, fh = 64;
    g.fillStyle = '#1d222c'; bulat(g, fx, fy, fw, fh, 10); g.fill();
    g.fillStyle = '#3a4150';
    for (let x = fx + 14; x < fx + fw - 20; x += 26) { bulat(g, x, fy + 6, 12, 8, 2); g.fill(); bulat(g, x, fy + fh - 14, 12, 8, 2); g.fill(); }
    const a = k.total ? Math.min(0.97, k.mulai / k.total) : 0.36;
    const b = k.total ? Math.min(1, (k.mulai + k.durasi) / k.total) : 0.64;
    const sw = Math.max(70, (b - a) * (fw - 16));
    const sx = Math.min(fx + fw - 8 - sw, fx + 8 + a * (fw - 16));
    g.fillStyle = 'rgba(224, 112, 79, 0.92)'; bulat(g, sx, fy + 18, sw, fh - 36, 6); g.fill();
    g.strokeStyle = '#ffd166'; g.lineWidth = 3; bulat(g, sx, fy + 18, sw, fh - 36, 6); g.stroke();
    g.fillStyle = '#ffffff'; g.font = `700 14px ${HURUF}`; g.textAlign = 'center'; g.fillText('✂ KLIP', sx + sw / 2, fy + fh / 2 + 5);

    const chip = ['Format 9:16', k.subtitle ? `Subtitle ${LABEL_SUB[k.subtitle] || k.subtitle}` : 'Tanpa subtitle', k.reframe ? `Reframe ${k.reframe}` : null].filter(Boolean);
    let cx = 28;
    g.textAlign = 'left'; g.font = `600 15px ${HURUF}`;
    for (const c of chip) {
      const cw = g.measureText(c).width + 26;
      g.fillStyle = '#eef0f5'; bulat(g, cx, 184, cw, 30, 15); g.fill();
      g.fillStyle = '#4a5262'; g.fillText(c, cx + 13, 204);
      cx += cw + 10;
    }
    const gagal = d.status === 'gagal';
    if (gagal || d.status === 'produksi') {
      g.textAlign = 'right'; g.font = `600 16px ${HURUF}`;
      g.fillStyle = gagal ? '#c8362f' : '#7a8394';
      g.fillText(potongTeks(g, gagal ? `⚠ ${d.pesan || 'Gagal'}` : `${d.progres}% · ${d.pesan || ''}`, w - cx - 40), w - 28, 204);
    }

    const kini = tahapKlip(d);
    const n = LANGKAH_KLIP.length, jarak = 14, kw = (w - 56 - jarak * (n - 1)) / n, ky = 232, kh = 160;
    LANGKAH_KLIP.forEach(([id, label], i) => {
      const def = definisi.find((x) => x.id === id) || {};
      const warna = def.warna || '#8a93a3';
      const x = 28 + i * (kw + jarak);
      const selesai = i < kini, aktif = i === kini;
      g.fillStyle = 'rgba(0, 0, 0, 0.08)'; bulat(g, x + 2, ky + 4, kw, kh, 14); g.fill();
      g.fillStyle = aktif ? '#fff8f0' : '#ffffff'; bulat(g, x, ky, kw, kh, 14); g.fill();
      g.strokeStyle = aktif ? warna : '#e3e6ec'; g.lineWidth = aktif ? 4 : 2; bulat(g, x, ky, kw, kh, 14); g.stroke();
      g.globalAlpha = selesai || aktif ? 1 : 0.55;
      g.fillStyle = warna; g.beginPath(); g.arc(x + 36, ky + 38, 21, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffffff'; g.font = `700 15px ${HURUF}`; g.textAlign = 'center'; g.fillText(inisial(def.nama), x + 36, ky + 43);
      g.globalAlpha = 1;
      g.fillStyle = '#b3b9c4'; g.font = `700 16px ${HURUF}`; g.textAlign = 'right'; g.fillText(`0${i + 1}`, x + kw - 16, ky + 30);
      g.textAlign = 'left';
      g.fillStyle = '#2a2f39'; g.font = `700 19px ${HURUF}`; g.fillText(potongTeks(g, label, kw - 28), x + 16, ky + 90);
      g.fillStyle = '#7a8394'; g.font = `500 15px ${HURUF}`; g.fillText(potongTeks(g, def.nama || '', kw - 28), x + 16, ky + 113);
      const [teks, latar, tinta] = selesai ? ['✓ Selesai', '#e3f6ea', '#16804a'] : aktif ? ['● Bekerja', warna, '#ffffff'] : gagal ? ['✕ Berhenti', '#fde8e7', '#c8362f'] : ['Menunggu', '#f0f1f4', '#8a93a3'];
      g.font = `700 14px ${HURUF}`;
      const pw = g.measureText(teks).width + 24;
      g.fillStyle = latar; bulat(g, x + 16, ky + kh - 40, pw, 26, 13); g.fill();
      g.fillStyle = tinta; g.fillText(teks, x + 28, ky + kh - 22);
    });
  }

  function gambarStudio() {
    const d = dataStudio;
    papanSb.gambar((g, w, h) => {
      if (d && d.klip) { gambarPapanKlip(g, w, h, d); return; }
      g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#20242c'; g.font = `700 30px ${HURUF}`; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
      g.fillText(d ? 'STORYBOARD' : 'PAPAN KLIP', 28, 46);
      g.fillStyle = '#7a8394'; g.font = `500 20px ${HURUF}`; g.textAlign = 'right';
      if (d) g.fillText(potongTeks(g, d.judul, 560), w - 28, 44);
      g.textAlign = 'left';
      if (!d || !d.adegan.length) {
        g.fillStyle = '#9aa1ae'; g.font = `500 26px ${HURUF}`; g.textAlign = 'center';
        g.fillText(d ? 'Bima Santoso sedang menyusun storyboard…' : 'Belum ada klip — mulai dari menu Potong Klip', w / 2, h / 2 + 24);
        return;
      }
      const adegan = d.adegan.slice(0, 8);
      const kw = 222;
      const kh = 160;
      adegan.forEach((a, i) => {
        const x = 30 + (i % 4) * (kw + 20);
        const y = 72 + Math.floor(i / 4) * (kh + 14);
        g.save();
        g.translate(x + kw / 2, y + kh / 2);
        g.rotate((((i * 37) % 7) - 3) * 0.006);
        g.translate(-kw / 2, -kh / 2);
        g.fillStyle = 'rgba(0,0,0,0.12)'; bulat(g, 3, 4, kw, kh, 10); g.fill();
        g.fillStyle = '#ffffff'; bulat(g, 0, 0, kw, kh, 10); g.fill();
        const url = d.foto[a.foto];
        const im = url && gambar(url);
        g.fillStyle = '#e8ecf3'; g.fillRect(8, 8, kw - 16, 100);
        if (im) gambarCover(g, im, 8, 8, kw - 16, 100);
        g.fillStyle = a.ai ? '#a24bd1' : '#638fa9';
        g.beginPath(); g.arc(24, 24, 15, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#fff'; g.font = `700 16px ${HURUF}`; g.textAlign = 'center'; g.fillText(String(a.no), 24, 30);
        g.textAlign = 'left'; g.fillStyle = '#2a2f39'; g.font = `600 16px ${HURUF}`;
        g.fillText(potongTeks(g, a.teks || a.peran, kw - 20), 10, 132);
        g.fillStyle = '#8a93a3'; g.font = `500 13px ${HURUF}`;
        g.fillText(potongTeks(g, `${a.peran || ''}${a.ai ? ' · klip AI' : ''}`, kw - 20), 10, 151);
        g.fillStyle = 'rgba(255, 209, 102, 0.85)'; g.fillRect(kw / 2 - 26, -6, 52, 14);
        g.restore();
      });
    });

    layarPrev.gambar((g, w, h) => {
      g.fillStyle = '#0f141d'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#7f8aa3'; g.font = `600 18px ${HURUF}`; g.textAlign = 'left'; g.fillText('LAYAR PRATINJAU', 22, 34);
      g.textAlign = 'center';
      if (!d) {
        g.fillStyle = '#638fa9'; g.beginPath(); g.moveTo(w / 2 - 26, h / 2 - 34); g.lineTo(w / 2 + 34, h / 2); g.lineTo(w / 2 - 26, h / 2 + 34); g.closePath(); g.fill();
        g.fillStyle = '#c4cbd8'; g.font = `600 24px ${HURUF}`; g.fillText('Siaga', w / 2, h / 2 + 80);
        return;
      }
      const poster = d.poster && ['menunggu_review', 'disetujui'].includes(d.status) ? gambar(`${d.poster}?v=${encodeURIComponent(d.progres)}`) : null;
      if (poster) {
        const ph = h - 70;
        const pw = ph * (poster.width / poster.height);
        g.drawImage(poster, (w - pw) / 2, 52, pw, ph);
        return;
      }
      g.fillStyle = '#ffffff'; g.font = `700 30px ${HURUF}`;
      if (d.status === 'produksi') {
        g.fillText(`Render ${d.progres}%`, w / 2, h / 2 - 10);
        g.fillStyle = '#273044'; bulat(g, 80, h / 2 + 14, w - 160, 18, 9); g.fill();
        g.fillStyle = '#638fa9'; bulat(g, 80, h / 2 + 14, Math.max(18, (w - 160) * (d.progres / 100)), 18, 9); g.fill();
        g.fillStyle = '#9aa6bf'; g.font = `500 18px ${HURUF}`; g.fillText(potongTeks(g, d.pesan, w - 80), w / 2, h / 2 + 70);
      } else {
        const teks = { menunggu_biaya: '🧮 Menunggu persetujuan biaya', menunggu_storyboard: '🗒️ Storyboard menunggu persetujuan' }[d.status];
        g.fillText(potongTeks(g, teks || d.judul, w - 60), w / 2, h / 2);
        g.fillStyle = '#9aa6bf'; g.font = `500 20px ${HURUF}`; g.fillText(teks ? potongTeks(g, d.judul, w - 60) : d.status, w / 2, h / 2 + 40);
      }
    });

    const kunci = d ? d.foto.join('|') : '';
    if (fotoG.userData.kunci !== kunci) {
      fotoG.userData.kunci = kunci;
      for (const c of [...fotoG.children]) { fotoG.remove(c); c.geometry.dispose(); if (c.material.map) c.material.map.dispose(); c.material.dispose(); }
      (d ? d.foto.slice(0, 6) : []).forEach((url, i) => {
        const tex = new THREE.TextureLoader().load(url);
        tex.colorSpace = THREE.SRGBColorSpace;
        const f = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.36), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, emissive: '#638fa9', emissiveIntensity: 0 }));
        f.rotation.x = -Math.PI / 2;
        f.rotation.z = (((i * 37) % 7) - 3) * 0.05;
        f.position.set(-1.0 + (i % 3) * 0.42 + Math.floor(i / 3) * 0.9, 0.815, -0.2 + Math.floor(i / 3) * 0.38 - (i % 3) * 0.02);
        f.userData.i = i;
        f.receiveShadow = true;
        fotoG.add(f);
      });
    }
    const sAdegan = statusMk && statusMk.adegan;
    const fotoKini = d && sAdegan ? (d.adegan.find((a) => a.no === sAdegan) || {}).foto : null;
    for (const f of fotoG.children) {
      const aktif = f.userData.i === fotoKini && statusMk && statusMk.status !== 'santai';
      f.position.y = aktif ? 0.86 : 0.815;
      f.material.emissiveIntensity = aktif ? 0.35 : 0;
    }
  }

  function gambarRapat(r) {
    layarRapat.gambar((g, w, h) => {
      g.fillStyle = '#152238'; g.fillRect(0, 0, w, h);
      const tinggi = [0.45, 0.7, 0.55, 0.85, 0.6];
      tinggi.forEach((t, i) => { g.fillStyle = i % 2 ? '#4f8df5' : '#7fb0ff'; g.fillRect(w - 260 + i * 46, h - 40 - t * 150, 30, t * 150); });
      g.fillStyle = '#9fb6dc'; g.font = `600 18px ${HURUF}`; g.textAlign = 'left'; g.fillText('RUANG RAPAT', 28, 44);
      g.fillStyle = '#ffffff'; g.font = `700 28px ${HURUF}`;
      let teks = 'Meja rapat kosong';
      if (r && r.status === 'rapat') teks = 'Sedang rapat';
      else if (r && r.status === 'menunggu_storyboard') teks = `${r.jumlah} storyboard siap`;
      g.fillText(teks, 28, 100);
      if (r && r.permintaan) { g.fillStyle = '#c4d3ee'; g.font = `500 18px ${HURUF}`; g.fillText(potongTeks(g, r.permintaan, w - 320), 28, 136); }
    });
  }

  gambarStudio();
  gambarRapat(opsi.rapat || null);

  // ---------- kamera ----------
  let animKam = null;
  function terbangKe(pos, target) { animKam = { p0: kamera.position.clone(), t0: kontrol.target.clone(), p1: pos, t1: target, u: 0 }; }
  kontrol.addEventListener('start', () => { animKam = null; });

  // klik karakter di kanvas
  const ray = new THREE.Raycaster();
  let tekan = null;
  const saatTekan = (e) => { tekan = [e.clientX, e.clientY]; };
  const saatLepas = (e) => {
    if (!tekan || Math.hypot(e.clientX - tekan[0], e.clientY - tekan[1]) > 5) return;
    const r = renderer.domElement.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), kamera);
    const kena = ray.intersectObjects(Object.values(karakter).map((k) => k.g), true).find((x) => x.object.userData.agen);
    if (kena) { pilih(kena.object.userData.agen, true); return; }
    const kenaKursi = ray.intersectObjects(objKursi, true)[0];
    if (kenaKursi) {
      const kr = kursiTerdekat(kenaKursi.point.x, kenaKursi.point.z, 1.6);
      if (kr) { menujuKursi(kr); return; }
    }
    const titik = new THREE.Vector3();
    if (ray.ray.intersectPlane(bidangLantai, titik) && Math.abs(titik.x) < 15.7 && Math.abs(titik.z) < 9.7) jalanKe([titik.x, titik.z]);
  };
  const bidangLantai = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  renderer.domElement.addEventListener('pointerdown', saatTekan);
  renderer.domElement.addEventListener('pointerup', saatLepas);

  // ---------- avatar pengguna ----------
  const namaPemain = (opsi.pemain && opsi.pemain.nama) || 'Anda';
  const pemain = buatKarakter({ id: 'saya', warna: WARNA_SAYA });
  Object.assign(pemain, { id: 'saya', fase: 0.4, jalur: [], s: { status: 'santai' }, macet: 0 });
  scene.add(pemain.g);
  let simpanan = null;
  try { simpanan = JSON.parse(localStorage.getItem('kv3-pemain') || 'null'); } catch (_) { /* abaikan */ }
  if (Array.isArray(simpanan) && simpanan.length === 3 && simpanan.every(Number.isFinite)) {
    pemain.g.position.set(simpanan[0], 0, simpanan[1]);
    pemain.g.rotation.y = simpanan[2];
  } else {
    pemain.g.position.set(-3.6, 0, -0.5);
  }
  const wrapSaya = document.createElement('div');
  wrapSaya.className = 'kv3-label';
  wrapSaya.innerHTML = `<div><div class="kv3-bubble" hidden></div><span class="kv3-tag kv3-saya" style="--w:${WARNA_SAYA}"><i></i><b>${esc(namaPemain)}</b><span class="peran">Anda</span></span></div>`;
  pemain.bubble = wrapSaya.querySelector('.kv3-bubble');
  pemain.label = new CSS2DObject(wrapSaya);
  pemain.label.position.set(0, 1.98, 0);
  pemain.g.add(pemain.label);
  const cincinSaya = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.44, 40), new THREE.MeshBasicMaterial({ color: WARNA_SAYA, transparent: true, opacity: 0.85, toneMapped: false }));
  cincinSaya.rotation.x = -Math.PI / 2;
  scene.add(cincinSaya);
  const penanda = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.28, 32), new THREE.MeshBasicMaterial({ color: WARNA_SAYA, transparent: true, opacity: 0.9, toneMapped: false }));
  penanda.rotation.x = -Math.PI / 2;
  penanda.visible = false;
  scene.add(penanda);

  function tabrakan(p) {
    const R = 0.3;
    for (let ulang = 0; ulang < 3; ulang++) {
      for (const [x1, z1, x2, z2] of SEGMEN_DINDING) {
        const dx = x2 - x1;
        const dz = z2 - z1;
        const u = THREE.MathUtils.clamp(((p.x - x1) * dx + (p.z - z1) * dz) / (dx * dx + dz * dz), 0, 1);
        const ex = p.x - (x1 + dx * u);
        const ez = p.z - (z1 + dz * u);
        const d = Math.hypot(ex, ez);
        const min = R + 0.05;
        if (d < min && d > 1e-5) { p.x += (ex / d) * (min - d); p.z += (ez / d) * (min - d); }
      }
      for (const [cx, cz, w, dd] of HALANGAN) {
        const x0 = cx - w / 2 - R;
        const x1 = cx + w / 2 + R;
        const z0 = cz - dd / 2 - R;
        const z1 = cz + dd / 2 + R;
        if (p.x <= x0 || p.x >= x1 || p.z <= z0 || p.z >= z1) continue;
        const keluar = [[x0 - p.x, 0], [x1 - p.x, 0], [0, z0 - p.z], [0, z1 - p.z]].sort((a, b) => Math.abs(a[0] + a[1]) - Math.abs(b[0] + b[1]))[0];
        p.x += keluar[0];
        p.z += keluar[1];
      }
      for (const k of Object.values(karakter)) {
        const ex = p.x - k.g.position.x;
        const ez = p.z - k.g.position.z;
        const d = Math.hypot(ex, ez);
        if (d < 0.55 && d > 1e-5) { p.x += (ex / d) * (0.55 - d); p.z += (ez / d) * (0.55 - d); }
      }
    }
    p.x = THREE.MathUtils.clamp(p.x, -15.7, 15.7);
    p.z = THREE.MathUtils.clamp(p.z, -9.7, 9.7);
  }
  tabrakan(pemain.g.position);

  function jalanKe(b) {
    berdiri();
    pemain.mauDuduk = null;
    const p = pemain.g.position;
    pemain.jalur = jalurKe([p.x, p.z], b);
    pemain.macet = 0;
    penanda.position.set(b[0], 0.03, b[1]);
    penanda.visible = true;
  }

  const KODE = {
    KeyW: 'maju', ArrowUp: 'maju', KeyS: 'mundur', ArrowDown: 'mundur', KeyA: 'kiri', ArrowLeft: 'kiri',
    KeyD: 'kanan', ArrowRight: 'kanan', ShiftLeft: 'lari', ShiftRight: 'lari',
  };
  const tombol = new Set();
  const sedangKetik = (e) => { const t = e.target; return !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)); };
  const saatTombol = (e) => {
    if (!wadah.isConnected || sedangKetik(e) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'KeyE') { if (dekat) sapa(dekat); return; }
    if (e.code === 'KeyF') { if (pemain.duduk) berdiri(); else if (kursiDekat) menujuKursi(kursiDekat); return; }
    const a = KODE[e.code];
    if (!a) return;
    if (e.code.startsWith('Arrow')) e.preventDefault();
    tombol.add(a);
  };
  const saatLepasTombol = (e) => { const a = KODE[e.code]; if (a) tombol.delete(a); };
  const saatBlur = () => tombol.clear();
  window.addEventListener('keydown', saatTombol);
  window.addEventListener('keyup', saatLepasTombol);
  window.addEventListener('blur', saatBlur);

  // tombol aksi (duduk & sapa) muncul sesuai posisi avatar
  const wadahAksi = document.createElement('div');
  wadahAksi.className = 'kv3-aksi';
  wadah.appendChild(wadahAksi);
  const tombolDuduk = document.createElement('button');
  tombolDuduk.type = 'button';
  tombolDuduk.className = 'kv3-sapa';
  tombolDuduk.hidden = true;
  wadahAksi.appendChild(tombolDuduk);
  const tombolSapa = document.createElement('button');
  tombolSapa.type = 'button';
  tombolSapa.className = 'kv3-sapa';
  tombolSapa.hidden = true;
  wadahAksi.appendChild(tombolSapa);
  let dekat = null;
  let kursiDekat = null;
  let teksDuduk = '';
  tombolSapa.addEventListener('click', () => { if (dekat) sapa(dekat); });
  tombolDuduk.addEventListener('click', () => { if (pemain.duduk) berdiri(); else if (kursiDekat) menujuKursi(kursiDekat); });

  // ---------- duduk ----------
  const pemakaiKursi = (kr) => Object.values(karakter).find((k) => k.akhir && k.akhir.duduk && Math.hypot(k.akhir.p[0] - kr.p[0], k.akhir.p[1] - kr.p[1]) < 0.4) || null;
  function kursiTerdekat(x, z, maks) {
    let hasil = null;
    let min = maks;
    for (const kr of KURSI) {
      const d = Math.min(Math.hypot(kr.p[0] - x, kr.p[1] - z), Math.hypot(kr.dari[0] - x, kr.dari[1] - z) + 0.3);
      if (d < min) { min = d; hasil = kr; }
    }
    return hasil;
  }
  function duduk(kr) {
    pemain.duduk = kr;
    pemain.mauDuduk = null;
    pemain.jalur = [];
    penanda.visible = false;
  }
  function berdiri() {
    const kr = pemain.duduk;
    if (!kr) return;
    pemain.duduk = null;
    pemain.g.position.x = kr.dari[0];
    pemain.g.position.z = kr.dari[1];
    tabrakan(pemain.g.position);
  }
  function menujuKursi(kr) {
    if (pemain.duduk === kr) return;
    const pemakai = pemakaiKursi(kr);
    if (pemakai) {
      bicara(pemain, `${kr.jenis === 'kursi' ? 'Kursi' : 'Tempat'} itu dipakai ${pemakai.def.nama} 🙂`, 2400, () => { pemain.bubble.hidden = true; });
      return;
    }
    berdiri();
    const p = pemain.g.position;
    if (Math.hypot(p.x - kr.dari[0], p.z - kr.dari[1]) < 0.9) { duduk(kr); return; }
    jalanKe(kr.dari);
    pemain.mauDuduk = kr;
  }
  const timerSapa = new Set();
  function bicara(k, teks, lama, kembalikan) {
    k.bubble.hidden = false;
    k.bubble.textContent = teks;
    clearTimeout(k.tSapa);
    timerSapa.delete(k.tSapa);
    k.tSapa = setTimeout(() => { timerSapa.delete(k.tSapa); kembalikan(); }, lama);
    timerSapa.add(k.tSapa);
  }
  function sapa(k) {
    const s = k.s || {};
    const isi = s.bubble || (s.status === 'bekerja' ? 'Lagi fokus kerja nih.' : s.status === 'menunggu' ? 'Lagi menunggu persetujuan kamu.' : 'Lagi santai, belum ada tugas.');
    bicara(pemain, `Hai, ${k.def.nama}! 👋`, 2600, () => { pemain.bubble.hidden = true; });
    bicara(k, `Halo, ${namaPemain}! ${isi}`, 4500, () => perbaruiLabel(k, k.s));
    k.lihat = { sampai: jam.elapsedTime + 4.5 };
    const p = pemain.g.position;
    pemain.g.rotation.y = Math.atan2(k.g.position.x - p.x, k.g.position.z - p.z);
  }

  const vMaju = new THREE.Vector3();
  const vGeser = new THREE.Vector3();
  let simpanTerakhir = 0;
  function gerakPemain(dt, t) {
    const p = pemain.g.position;
    const sebelum = [p.x, p.z];
    const maju = (tombol.has('maju') ? 1 : 0) - (tombol.has('mundur') ? 1 : 0);
    const samping = (tombol.has('kanan') ? 1 : 0) - (tombol.has('kiri') ? 1 : 0);
    pemain.manual = !!(maju || samping);
    if (pemain.manual) {
      berdiri();
      pemain.mauDuduk = null;
      vMaju.copy(kontrol.target).sub(kamera.position).setY(0).normalize();
      vGeser.set(-vMaju.z, 0, vMaju.x);
      vMaju.multiplyScalar(maju).addScaledVector(vGeser, samping).normalize();
      const langkah = (tombol.has('lari') ? 5.6 : 3.2) * dt;
      p.x += vMaju.x * langkah;
      p.z += vMaju.z * langkah;
      pemain.g.rotation.y += selisihSudut(pemain.g.rotation.y, Math.atan2(vMaju.x, vMaju.z)) * Math.min(1, dt * 14);
      pemain.jalur = [];
      penanda.visible = false;
      if (!ikuti) { ikuti = true; animKam = null; }
    }
    const kr = pemain.duduk;
    if (kr) {
      const laju = Math.min(1, dt * 10);
      p.x += (kr.p[0] - p.x) * laju;
      p.z += (kr.p[1] - p.z) * laju;
      pemain.akhir = { ...kr, duduk: true };
      animasiKarakter(pemain, dt, t);
      // agent yang memang punya kursi ini datang: beri tempat
      const pemakai = pemakaiKursi(kr);
      if (pemakai && Math.hypot(pemakai.g.position.x - kr.p[0], pemakai.g.position.z - kr.p[1]) < 2.4) {
        berdiri();
        bicara(pemain, `Silakan, ${pemakai.def.nama} 🙂`, 2400, () => { pemain.bubble.hidden = true; });
      }
    } else {
      pemain.akhir = { p: [p.x, p.z], hadap: [Math.sin(pemain.g.rotation.y), Math.cos(pemain.g.rotation.y)] };
      animasiKarakter(pemain, dt, t);
      tabrakan(p);
      if (pemain.jalur.length) {
        const gerak = Math.hypot(p.x - sebelum[0], p.z - sebelum[1]);
        pemain.macet = gerak < 3.6 * dt * 0.3 ? pemain.macet + dt : 0;
        if (pemain.macet > 0.4) pemain.jalur = [];
      }
      if (pemain.mauDuduk && !pemain.jalur.length) {
        const tj = pemain.mauDuduk;
        pemain.mauDuduk = null;
        if (Math.hypot(p.x - tj.dari[0], p.z - tj.dari[1]) < 0.9 && !pemakaiKursi(tj)) duduk(tj);
      }
      if (!pemain.jalur.length && !pemain.manual) penanda.visible = false;
      pemain.akhir = { p: [p.x, p.z], hadap: [Math.sin(pemain.g.rotation.y), Math.cos(pemain.g.rotation.y)] };
    }
    cincinSaya.position.set(p.x, 0.025, p.z);
    if (penanda.visible) penanda.scale.setScalar(1 + Math.sin(t * 6) * 0.15);

    // kamera mengikuti avatar
    if (ikuti && !animKam) {
      const laju = Math.min(1, dt * 5);
      const dx = (p.x - kontrol.target.x) * laju;
      const dz = (p.z - kontrol.target.z) * laju;
      const dy = (0.8 - kontrol.target.y) * laju;
      kontrol.target.x += dx; kontrol.target.y += dy; kontrol.target.z += dz;
      kamera.position.x += dx; kamera.position.y += dy; kamera.position.z += dz;
      if (pemain.manual) {
        const jarak = kamera.position.distanceTo(kontrol.target);
        if (jarak > 20) kamera.position.sub(kontrol.target).multiplyScalar(1 - Math.min(1, dt * 1.5) * (1 - 20 / jarak)).add(kontrol.target);
      }
    }

    // agent terdekat untuk disapa
    let terdekat = null;
    let min = 1.8;
    for (const k of Object.values(karakter)) {
      const d = Math.hypot(k.g.position.x - p.x, k.g.position.z - p.z);
      if (d < min) { min = d; terdekat = k; }
    }
    if (terdekat !== dekat) {
      dekat = terdekat;
      tombolSapa.hidden = !dekat;
      if (dekat) tombolSapa.innerHTML = `👋 Sapa <b>${esc(dekat.def.nama)}</b> <kbd>E</kbd>`;
    }
    kursiDekat = null;
    if (!pemain.duduk && !pemain.manual) {
      const kr = kursiTerdekat(p.x, p.z, 1.3);
      if (kr && !pemakaiKursi(kr)) kursiDekat = kr;
    }
    const teks = pemain.duduk ? '🧍 Berdiri <kbd>F</kbd>' : kursiDekat ? `🪑 Duduk di <b>${esc(kursiDekat.jenis)}</b> <kbd>F</kbd>` : '';
    if (teks !== teksDuduk) {
      teksDuduk = teks;
      tombolDuduk.hidden = !teks;
      tombolDuduk.innerHTML = teks;
    }
    if (t - simpanTerakhir > 2) {
      simpanTerakhir = t;
      simpanPosisi();
    }
  }
  function simpanPosisi() {
    const q = pemain.duduk ? pemain.duduk.dari : [pemain.g.position.x, pemain.g.position.z];
    try { localStorage.setItem('kv3-pemain', JSON.stringify([+q[0].toFixed(2), +q[1].toFixed(2), +pemain.g.rotation.y.toFixed(2)])); } catch (_) { /* abaikan */ }
  }

  // agent yang santai berkeliling ke berbagai ruangan sebelum kembali ke tempat santainya
  const ruangTitik = ([x, z]) => {
    const w = wilayah([x, z]);
    if (w.baris === 'koridor') return 'koridor';
    return [['koordinasi', 'studio', 'produksi'], ['lounge', 'rapat', 'taman']][w.baris === 'atas' ? 0 : 1][w.kol];
  };
  function titikBebas(k, j) {
    const batas = j.duduk ? 0.6 : 1;
    for (const o of Object.values(karakter)) {
      if (o === k) continue;
      if (Math.hypot(o.akhir.p[0] - j.p[0], o.akhir.p[1] - j.p[1]) < batas) return false;
      const rumah = (o.s || {}).status === 'santai' ? SANTAI[o.id] : null;
      if (rumah && Math.hypot(rumah.p[0] - j.p[0], rumah.p[1] - j.p[1]) < batas) return false;
    }
    const kr = pemain.duduk;
    return !(kr && Math.hypot(kr.p[0] - j.p[0], kr.p[1] - j.p[1]) < 0.6);
  }
  // rute jalan yang memutari perabot; kursi dimasuki/ditinggalkan lewat titik `dari`
  function rute(k, tj, lama = k.akhir) {
    const kini = [k.g.position.x, k.g.position.z];
    const dariKursi = lama && lama.duduk && lama.dari && Math.hypot(lama.p[0] - kini[0], lama.p[1] - kini[1]) < 0.3;
    const mulai = dariKursi ? lama.dari : kini;
    const sasaran = tj.duduk && tj.dari ? tj.dari : tj.p;
    const jalan = cariJalur(mulai, sasaran) || jalurKe(mulai, sasaran);
    return [...(dariKursi ? [mulai] : []), ...jalan, ...(sasaran !== tj.p ? [tj.p] : [])];
  }
  function jelajah(k, dt, t) {
    const s = k.s || {};
    if ((s.status || 'santai') !== 'santai' || k.jalur.length || (k.lihat && t < k.lihat.sampai)) return;
    if (k.teksTiba) {
      const teks = k.teksTiba;
      k.teksTiba = null;
      if (!s.bubble) bicara(k, teks, 3800, () => perbaruiLabel(k, k.s));
    }
    if (k.jeda == null) k.jeda = 6 + Math.random() * 14;
    k.jeda -= dt;
    if (k.jeda > 0) return;
    let tj;
    const lanjut = !k.menjelajah || ((k.putaran || 0) < 4 && Math.random() < 0.65);
    const bebas = lanjut ? JELAJAH.filter((j) => j !== k.akhir && titikBebas(k, j)) : [];
    if (bebas.length) {
      const ruangKini = ruangTitik([k.g.position.x, k.g.position.z]);
      const lain = bebas.filter((j) => j.ruang !== ruangKini);
      const pilihan = lain.length && Math.random() < 0.85 ? lain : bebas;
      tj = pilihan[Math.floor(Math.random() * pilihan.length)];
      k.putaran = k.menjelajah ? (k.putaran || 0) + 1 : 1;
      k.menjelajah = true;
      k.jeda = tj.duduk ? 10 + Math.random() * 10 : 6 + Math.random() * 6;
      k.teksTiba = tj.teks && Math.random() < 0.7 ? tj.teks : null;
    } else if (k.menjelajah) {
      tj = tujuan(k.id, s);
      k.menjelajah = false;
      k.putaran = 0;
      k.jeda = 12 + Math.random() * 16;
    } else {
      k.jeda = 8;
      return;
    }
    k.jalur = rute(k, tj);
    k.akhir = tj;
  }

  function posisiPas() {
    // Cari jarak terdekat agar seluruh denah (termasuk dinding) masuk bingkai.
    const arah = KAMERA_AWAL.pos.clone().sub(KAMERA_AWAL.target).normalize();
    const sudut = [];
    for (const x of [-16.3, 16.3]) for (const z of [-10.3, 10.3]) for (const y of [0, 3]) sudut.push(new THREE.Vector3(x, y, z));
    const uji = new THREE.PerspectiveCamera(kamera.fov, kamera.aspect, 0.5, 400);
    const v = new THREE.Vector3();
    const muat = (jarak) => {
      uji.position.copy(KAMERA_AWAL.target).addScaledVector(arah, jarak);
      uji.lookAt(KAMERA_AWAL.target);
      uji.updateMatrixWorld();
      return sudut.every((p) => { v.copy(p).project(uji); return Math.abs(v.x) <= 0.94 && Math.abs(v.y) <= 0.9; });
    };
    let jarak = 20;
    while (jarak < 120 && !muat(jarak)) jarak += 1;
    return KAMERA_AWAL.target.clone().addScaledVector(arah, jarak);
  }
  let sudahPas = false;
  function ukur() {
    const w = Math.max(1, wadah.clientWidth);
    const h = Math.max(1, wadah.clientHeight);
    renderer.setSize(w, h);
    label.setSize(w, h);
    kamera.aspect = w / h;
    kamera.updateProjectionMatrix();
    if (!sudahPas && w > 1 && h > 1) {
      sudahPas = true;
      kamera.position.copy(posisiPas());
      kontrol.target.copy(KAMERA_AWAL.target);
      kontrol.update();
    }
  }
  const ro = new ResizeObserver(ukur);
  ro.observe(wadah);
  ukur();

  // ---------- animasi ----------
  const jam = new THREE.Clock();
  let raf = 0;
  let detikJam = -1;
  const dekati = (obj, prop, target, laju) => { obj[prop] += (target - obj[prop]) * laju; };

  function animasiKarakter(k, dt, t) {
    const laju = Math.min(1, dt * 10);
    let jalan = false;
    if (k.manual) {
      jalan = true;
    } else if (k.jalur.length) {
      const [tx, tz] = k.jalur[0];
      const dx = tx - k.g.position.x;
      const dz = tz - k.g.position.z;
      const d = Math.hypot(dx, dz);
      const langkah = 3.6 * dt;
      if (d <= langkah) { k.g.position.x = tx; k.g.position.z = tz; k.jalur.shift(); } else {
        k.g.position.x += (dx / d) * langkah;
        k.g.position.z += (dz / d) * langkah;
        k.g.rotation.y += selisihSudut(k.g.rotation.y, Math.atan2(dx, dz)) * Math.min(1, dt * 12);
      }
      jalan = d > 0.001;
    }
    const tj = k.akhir;
    const tiba = !k.jalur.length && !k.manual;
    if (tiba) {
      const menyapa = k.lihat && t < k.lihat.sampai && !tj.duduk;
      const arah = menyapa ? Math.atan2(pemain.g.position.x - k.g.position.x, pemain.g.position.z - k.g.position.z) : sudutHadap(tj.hadap);
      k.g.rotation.y += selisihSudut(k.g.rotation.y, arah) * laju;
    }
    const duduk = tiba && tj.duduk;
    const diLaptop = duduk && tj.laptop;
    const s = k.s || {};
    const kerja = s.status === 'bekerja';
    const aksi = (tiba && tj.aksi) || s.aksi;
    const f = t * 9 + k.fase;
    const pahaT = [0, 0];
    const lututT = [0.05, 0.05];
    const lenganT = [0.04 * Math.sin(t * 1.6 + k.fase), -0.04 * Math.sin(t * 1.6 + k.fase)];
    let y = 0;
    let kepalaX = 0;
    if (jalan && !tiba) {
      const sw = Math.sin(f);
      pahaT[0] = sw * 0.55; pahaT[1] = -sw * 0.55;
      lututT[0] = Math.max(0, sw) * 0.9 + 0.1; lututT[1] = Math.max(0, -sw) * 0.9 + 0.1;
      lenganT[0] = -sw * 0.5; lenganT[1] = sw * 0.5;
      y = Math.abs(Math.cos(f)) * 0.035;
    } else if (duduk) {
      pahaT[0] = pahaT[1] = -1.5;
      lututT[0] = lututT[1] = 1.5;
      y = tj.y ?? -0.2;
      if (diLaptop) {
        const jeda = (t + k.fase) % 4.6 > 3.7;
        const ketukan = jeda ? 0 : Math.sin(t * 13 + k.fase) * 0.16;
        lenganT[0] = -1.59 + ketukan;
        lenganT[1] = -1.59 - ketukan;
        kepalaX = jeda ? -0.13 : 0.15;
      } else if (tj.komputer) {
        // tangan bergantian mengetik di keyboard
        lenganT[0] = -1.08 + Math.max(0, Math.sin(t * 15 + k.fase)) * 0.12;
        lenganT[1] = -1.08 + Math.max(0, Math.sin(t * 15 + k.fase + Math.PI * 0.8)) * 0.12;
        kepalaX = 0.1 + Math.sin(t * 2 + k.fase) * 0.03;
      } else {
        lenganT[0] = lenganT[1] = -0.55;
        kepalaX = Math.sin(t * 0.8 + k.fase) * 0.05;
      }
    } else if (aksi === 'tempel_storyboard') {
      lenganT[1] = -2.55 + Math.sin(t * 3) * 0.25;
      kepalaX = -0.15;
    } else if (aksi === 'atur_foto') {
      lenganT[0] = lenganT[1] = -0.9 + Math.sin(t * 2.5) * 0.1;
      kepalaX = 0.4;
    } else if (aksi === 'baca_panduan') {
      lenganT[0] = lenganT[1] = -1.15;
      kepalaX = 0.35;
    } else if (aksi === 'lihat_layar') {
      lenganT[0] = -1.9;
      kepalaX = -0.12;
    } else if (!kerja) {
      lenganT[0] = -0.25 + Math.sin(t * 2.2 + k.fase) * 0.3;
      kepalaX = Math.sin(t * 1.3 + k.fase) * 0.08;
    }
    k.kaki.forEach((kk, i) => { dekati(kk.paha.rotation, 'x', pahaT[i], laju); dekati(kk.lutut.rotation, 'x', lututT[i], laju); });
    dekati(k.torso.rotation, 'x', diLaptop ? 0.33 : 0, laju);
    k.lengan.forEach((l, i) => {
      dekati(l.rotation, 'x', lenganT[i], laju);
      dekati(l.rotation, 'z', diLaptop ? (i === 0 ? 0.27 : -0.27) : 0, laju);
    });
    dekati(k.kepala.rotation, 'x', kepalaX, laju);
    dekati(k.g.position, 'y', y, jalan && !tiba ? 1 : laju);
    k.badan.scale.y = 1 + Math.sin(t * 2.4 + k.fase) * 0.008;
  }

  function loop() {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(jam.getDelta(), 0.05);
    const t = jam.elapsedTime;
    if (riakBergerak) riak.forEach((r, i) => r.scale.setScalar(1 + 0.2 * Math.sin(t * 2 + i)));
    for (const k of Object.values(karakter)) { jelajah(k, dt, t); animasiKarakter(k, dt, t); }
    gerakPemain(dt, t);
    if (dipilih && karakter[dipilih]) {
      const p = karakter[dipilih].g.position;
      cincin.position.set(p.x, 0.03, p.z);
      cincin.scale.setScalar(1 + Math.sin(t * 4) * 0.06);
    }
    if (animKam) {
      animKam.u = Math.min(1, animKam.u + dt / 1.1);
      const e = halus(animKam.u);
      kamera.position.lerpVectors(animKam.p0, animKam.p1, e);
      kontrol.target.lerpVectors(animKam.t0, animKam.t1, e);
      if (animKam.u >= 1) animKam = null;
    }
    kontrol.target.x = THREE.MathUtils.clamp(kontrol.target.x, -16, 16);
    kontrol.target.z = THREE.MathUtils.clamp(kontrol.target.z, -10, 10);
    kontrol.target.y = THREE.MathUtils.clamp(kontrol.target.y, 0, 3);
    const skr = new Date();
    if (skr.getSeconds() !== detikJam) {
      detikJam = skr.getSeconds();
      jarumMenit.rotation.z = -(skr.getMinutes() / 60) * Math.PI * 2;
      jarumJam.rotation.z = -(((skr.getHours() % 12) + skr.getMinutes() / 60) / 12) * Math.PI * 2;
    }
    kontrol.update();
    renderer.render(scene, kamera);
    label.render(scene, kamera);
    if (++hitungRapikan % 4 === 0) rapikanLabel();
  }
  // Geser label yang bertumpuk ke atas supaya nama tiap karakter tetap terbaca.
  let hitungRapikan = 0;
  const vLabel = new THREE.Vector3();
  function rapikanLabel() {
    const w = renderer.domElement.clientWidth;
    const h = renderer.domElement.clientHeight;
    const item = [...Object.values(karakter), pemain].map((k) => {
      k.label.getWorldPosition(vLabel).project(kamera);
      const isi = k.label.element.firstElementChild;
      return { k, isi, x: (vLabel.x + 1) / 2 * w, y: (1 - vLabel.y) / 2 * h, lebar: isi.offsetWidth, tinggi: isi.offsetHeight, depan: vLabel.z };
    }).filter((a) => a.depan < 1).sort((a, b) => b.y - a.y);
    const terpasang = [];
    for (const a of item) {
      let bawah = a.y;
      let geser = true;
      while (geser) {
        geser = false;
        for (const b of terpasang) {
          const tumpukX = Math.abs(a.x - b.x) < (a.lebar + b.lebar) / 2 + 4;
          const tumpukY = bawah > b.atas - 3 && bawah - a.tinggi < b.bawah + 3;
          if (tumpukX && tumpukY) { bawah = b.atas - 3; geser = true; }
        }
      }
      terpasang.push({ x: a.x, lebar: a.lebar, bawah, atas: bawah - a.tinggi });
      const naik = Math.round(a.y - bawah);
      if (a.k.naik !== naik) {
        a.k.naik = naik;
        a.isi.style.transform = `translate(-50%, ${-naik}px)`;
      }
    }
  }
  loop();

  return {
    agen(s) {
      status[s.agen] = s;
      if (s.agen === 'mas-kreasi') { statusMk = s; gambarStudio(); }
      else if (dataStudio && dataStudio.klip) gambarStudio();
      terapkan(s.agen, s, false);
    },
    studio(d, sMk) {
      dataStudio = d;
      if (sMk) statusMk = sMk;
      gambarStudio();
    },
    rapat(r) { gambarRapat(r); },
    fokus(id) { pilih(id, true); },
    kamera(aksi) {
      if (aksi === 'reset') { ikuti = false; kontrol.autoRotate = false; terbangKe(posisiPas(), KAMERA_AWAL.target.clone()); pilih(null, false); return false; }
      if (aksi === 'putar') { kontrol.autoRotate = !kontrol.autoRotate; return kontrol.autoRotate; }
      if (aksi === 'saya') {
        const p = pemain.g.position;
        const t = new THREE.Vector3(p.x, 0.8, p.z);
        const arah = kamera.position.clone().sub(kontrol.target).normalize();
        terbangKe(t.clone().add(arah.multiplyScalar(14)), t);
        ikuti = true;
        kontrol.autoRotate = false;
        return true;
      }
      return null;
    },
    hancurkan() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      kontrol.dispose();
      window.removeEventListener('keydown', saatTombol);
      window.removeEventListener('keyup', saatLepasTombol);
      window.removeEventListener('blur', saatBlur);
      for (const h of timerSapa) clearTimeout(h);
      for (const k of Object.values(karakter)) clearTimeout(k.tSapa);
      wadahAksi.remove();
      simpanPosisi();
      renderer.domElement.removeEventListener('pointerdown', saatTekan);
      renderer.domElement.removeEventListener('pointerup', saatLepas);
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
        for (const m of mats) { if (m.map) m.map.dispose(); m.dispose(); }
      });
      cacheBahan.clear();
      renderer.dispose();
      renderer.domElement.remove();
      label.domElement.remove();
      for (const o of objLabel) o.element.remove();
    },
  };
}
