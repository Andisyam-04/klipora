// Ilustrasi produk untuk DATA CONTOH (bukan foto asli). Dibuat sebagai SVG lalu dirasterisasi.
const fs = require('fs');
const path = require('path');

function acak(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

const label = (w, h) => `
  <g font-family="Arial, Helvetica, sans-serif" font-weight="bold">
    <rect x="24" y="${h - 76}" width="360" height="52" rx="10" fill="#C2414B" opacity="0.92"/>
    <text x="44" y="${h - 41}" font-size="26" fill="#fff">DATA CONTOH • ilustrasi</text>
  </g>`;

const kayu = (w, h) => `
  <defs><linearGradient id="kayu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c98b55"/><stop offset="1" stop-color="#8a5a32"/></linearGradient></defs>
  <rect width="${w}" height="${h}" fill="url(#kayu)"/>
  ${Array.from({ length: 14 }, (_, i) => `<rect y="${i * (h / 14)}" width="${w}" height="3" fill="#7a4d2a" opacity="0.35"/>`).join('')}`;

function klepon(cx, cy, r, rnd) {
  const bintik = Array.from({ length: 26 }, () => {
    const a = rnd() * Math.PI * 2; const d = rnd() * r * 0.85;
    return `<circle cx="${(cx + Math.cos(a) * d).toFixed(1)}" cy="${(cy + Math.sin(a) * d).toFixed(1)}" r="${(2 + rnd() * 4).toFixed(1)}" fill="#fffdf4"/>`;
  }).join('');
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#hijau)"/>${bintik}`;
}

const DEF_HIJAU = `<defs><radialGradient id="hijau" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="#7ed38a"/><stop offset="0.6" stop-color="#2f9a45"/><stop offset="1" stop-color="#1d6b2e"/></radialGradient></defs>`;

const KUE = [
  (w = 1080, h = 1350) => {
    const r = acak(7);
    const bola = [[400, 640], [600, 600], [760, 720], [500, 800], [680, 880], [360, 920], [560, 1000]].map(([x, y]) => klepon(x, y, 95, r)).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${kayu(w, h)}${DEF_HIJAU}
      <ellipse cx="540" cy="800" rx="460" ry="400" fill="#f4f1ea"/><ellipse cx="540" cy="800" rx="400" ry="340" fill="#3c8d3f"/>
      <path d="M140 800 Q540 420 940 800 Q540 1180 140 800Z" fill="#4fa34f" opacity="0.7"/>${bola}${label(w, h)}</svg>`;
  },
  (w = 1080, h = 1350) => {
    const lapis = Array.from({ length: 9 }, (_, i) => `<rect x="300" y="${520 + i * 44}" width="480" height="44" fill="${i % 2 ? '#fff1dc' : '#e2466a'}"/>`).join('');
    const lapis2 = Array.from({ length: 9 }, (_, i) => `<rect x="560" y="${640 + i * 40}" width="330" height="40" fill="${i % 2 ? '#fff1dc' : '#3aa35b'}"/>`).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${kayu(w, h)}
      <ellipse cx="560" cy="980" rx="470" ry="170" fill="#f4f1ea"/>${lapis}${lapis2}${label(w, h)}</svg>`;
  },
  (w = 1080, h = 1080) => {
    const r = acak(11);
    const bola = [[380, 520], [540, 520], [700, 520], [460, 650], [620, 650]].map(([x, y]) => klepon(x, y, 72, r)).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="#efe6d8"/>${DEF_HIJAU}
      <rect x="170" y="300" width="740" height="560" rx="18" fill="#c7a073"/><rect x="250" y="400" width="580" height="360" rx="12" fill="#f8f4ec"/>${bola}
      <rect x="290" y="220" width="500" height="120" rx="16" fill="#2f6b3a"/>
      <text x="540" y="298" font-family="Georgia, serif" font-size="54" font-weight="bold" text-anchor="middle" fill="#fff3d6">Klepon Bu Sari</text>
      <text x="540" y="830" font-family="Arial" font-size="34" text-anchor="middle" fill="#5b3b1d">isi 10</text>${label(w, h)}</svg>`;
  },
  (w = 1080, h = 1350) => {
    const r = acak(5);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="#2b1d14"/>${DEF_HIJAU}
      ${klepon(540, 640, 300, r)}<path d="M380 700 Q540 560 700 700 Q620 860 540 980 Q460 860 380 700Z" fill="#7a3e12"/>
      <path d="M470 760 Q540 700 610 760 Q580 900 540 1060 Q500 900 470 760Z" fill="#9b5219" opacity="0.9"/>${label(w, h)}</svg>`;
  },
];

function polaTenun(id, a, b, c) {
  return `<pattern id="${id}" width="120" height="120" patternUnits="userSpaceOnUse">
    <rect width="120" height="120" fill="${a}"/><rect width="120" height="22" y="20" fill="${b}"/><rect width="22" height="120" x="20" fill="${b}" opacity="0.85"/>
    <rect width="120" height="6" y="70" fill="${c}"/><rect width="6" height="120" x="70" fill="${c}" opacity="0.9"/>
    <path d="M0 0L120 120M120 0L0 120" stroke="${c}" stroke-width="1" opacity="0.25"/></pattern>`;
}

const SARUNG = [
  (w = 1080, h = 1350) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs>${polaTenun('p1', '#7b1e2b', '#d9a441', '#f3e3b0')}</defs>
    <rect width="${w}" height="${h}" fill="#f2ede4"/>
    ${[0, 1, 2].map((i) => `<rect x="${200 - i * 10}" y="${420 + i * 170}" width="${680 + i * 20}" height="170" rx="20" fill="url(#p1)" stroke="#4a0f18" stroke-width="4"/>`).join('')}
    ${label(w, h)}</svg>`,
  (w = 1080, h = 1080) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs>${polaTenun('p2', '#7b1e2b', '#d9a441', '#f3e3b0')}
    <pattern id="serat" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="3" fill="#000" opacity="0.08"/></pattern></defs>
    <rect width="${w}" height="${h}" fill="url(#p2)"/><rect width="${w}" height="${h}" fill="url(#serat)"/>${label(w, h)}</svg>`,
  (w = 1350, h = 1080) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs>${polaTenun('p3', '#1f3c6b', '#d9a441', '#ffffff')}</defs>
    <rect width="${w}" height="${h}" fill="#e9e2d4"/>
    <rect x="260" y="380" width="830" height="300" rx="150" fill="url(#p3)" stroke="#132544" stroke-width="5"/>
    <ellipse cx="1090" cy="530" rx="70" ry="150" fill="#16294a"/>
    <g transform="rotate(-8 600 760)"><rect x="470" y="700" width="300" height="120" rx="10" fill="#fff8e6" stroke="#8a6a2a" stroke-width="4"/>
    <text x="620" y="752" font-family="Georgia, serif" font-size="34" font-weight="bold" text-anchor="middle" fill="#7b1e2b">Tenun Sengkang</text>
    <text x="620" y="796" font-family="Arial" font-size="24" text-anchor="middle" fill="#5b4a2a">data contoh</text></g>${label(w, h)}</svg>`,
];

function kapal(x, y, s) {
  const layar = [
    [0, -40, 120, -330, 200, -40], [140, -40, 260, -380, 330, -40], [-120, -40, -20, -280, 40, -40],
    [270, -40, 380, -260, 420, -40], [-200, -40, -150, -200, -100, -40],
  ].map((p) => `<path d="M${x + p[0] * s} ${y + p[1] * s} L${x + p[2] * s} ${y + p[3] * s} L${x + p[4] * s} ${y + p[5] * s}Z" fill="#fbf7ee" stroke="#c9b99a" stroke-width="3"/>`).join('');
  return `${layar}
    <rect x="${x + 110 * s}" y="${y - 400 * s}" width="${8 * s}" height="${380 * s}" fill="#5a3418"/>
    <rect x="${x + 250 * s}" y="${y - 420 * s}" width="${8 * s}" height="${400 * s}" fill="#5a3418"/>
    <path d="M${x - 260 * s} ${y - 40 * s} L${x + 460 * s} ${y - 40 * s} L${x + 380 * s} ${y + 60 * s} L${x - 180 * s} ${y + 60 * s}Z" fill="#7a4520"/>
    <rect x="${x - 240 * s}" y="${y - 40 * s}" width="${690 * s}" height="${16 * s}" fill="#e8c27a"/>`;
}

const PINISI = [
  (w = 1080, h = 1350) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><linearGradient id="langit" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8ec5e8"/><stop offset="1" stop-color="#e8f3f8"/></linearGradient></defs>
    <rect width="${w}" height="${h}" fill="url(#langit)"/>${kapal(420, 900, 1.15)}
    <rect x="160" y="1000" width="760" height="70" rx="8" fill="#6b3f1f"/><rect x="200" y="1070" width="680" height="20" fill="#4a2a12"/>${label(w, h)}</svg>`,
  (w = 1080, h = 1080) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="#d9e8ef"/>${kapal(300, 1050, 2.3)}${label(w, h)}</svg>`,
  (w = 1080, h = 1350) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="#efe7da"/>
    <rect x="120" y="360" width="840" height="700" rx="14" fill="#2c4a6b"/><rect x="160" y="400" width="760" height="560" rx="10" fill="#e8f1f6"/>
    ${kapal(470, 880, 0.95)}<rect x="250" y="890" width="560" height="40" fill="#6b3f1f"/>
    <rect x="120" y="1080" width="840" height="110" rx="10" fill="#1f344d"/>
    <text x="540" y="1150" font-family="Georgia, serif" font-size="46" font-weight="bold" text-anchor="middle" fill="#f3d27a">Miniatur Pinisi 40 cm</text>${label(w, h)}</svg>`,
  (w = 1350, h = 1080) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><linearGradient id="senja" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6b46b"/><stop offset="1" stop-color="#f7e2c4"/></linearGradient></defs>
    <rect width="${w}" height="${h}" fill="url(#senja)"/><rect y="760" width="${w}" height="320" fill="#3f6f8f"/>${kapal(560, 800, 1.2)}${label(w, h)}</svg>`,
];

const PRODUK_ILUSTRASI = { kue: KUE, sarung: SARUNG, pinisi: PINISI };

async function buatIlustrasi(jenis, dir) {
  const sharp = require('sharp');
  fs.mkdirSync(dir, { recursive: true });
  const hasil = [];
  for (const [i, fn] of PRODUK_ILUSTRASI[jenis].entries()) {
    const out = path.join(dir, `${jenis}_${i + 1}.jpg`);
    await sharp(Buffer.from(fn())).jpeg({ quality: 88 }).toFile(out);
    hasil.push(out);
  }
  return hasil;
}

module.exports = { buatIlustrasi, PRODUK_ILUSTRASI };
