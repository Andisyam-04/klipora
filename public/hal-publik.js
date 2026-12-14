/* Halaman publik: halaman depan (landing), Masuk, dan Daftar. Juga ilustrasi pemandangan senja (SVG) bersama. */
(function () {
  'use strict';
  const { $, esc, post } = App;

  // ---------- Ilustrasi pemandangan senja: langit, pita cahaya, laut, kapal Pinisi, bukit berbunga ----------
  function pemandangan(p) {
    let benih = 11;
    const acak = () => { benih = (benih * 16807) % 2147483647; return benih / 2147483647; };
    const punggung = (x) => 868 - 205 * Math.pow(x / 1600, 1.55) + 7 * Math.sin(x / 85);

    const titik = [];
    for (let x = 0; x <= 1600; x += 20) titik.push(`${x} ${punggung(x).toFixed(1)}`);
    const garisBukit = `M${titik.join(' L')}`;

    let rumput = '';
    for (let x = 0; x <= 1600; x += 5) {
      const y = punggung(x);
      rumput += `M${x} ${(y + 3).toFixed(1)} l${(acak() * 6 - 3).toFixed(1)} ${(-5 - acak() * 11).toFixed(1)} `;
    }
    let bunga = '';
    for (let i = 0; i < 110; i++) {
      const x = acak() * 1600;
      const y = punggung(x) + 14 + acak() * (900 - punggung(x));
      const warna = ['#c4d9e2', '#eff6f8', '#a7c3d1', '#d5e6ec'][i % 4];
      bunga += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(1.2 + acak() * 2.4).toFixed(1)}" fill="${warna}" opacity="${(0.45 + acak() * 0.5).toFixed(2)}"/>`;
    }
    let kilau = '';
    for (let i = 0; i < 16; i++) {
      kilau += `<circle class="pm-kilau" style="animation-delay:${(acak() * 4).toFixed(2)}s" cx="${(acak() * 1600).toFixed(0)}" cy="${(30 + acak() * 360).toFixed(0)}" r="${(0.8 + acak() * 1.6).toFixed(1)}"/>`;
    }
    const lebarPita = [2.2, 1.1, 3.6, 1.4, 5.2, 1.2, 2.8, 1.6, 3.2, 1];
    const pita = lebarPita.map((w, k) => {
      const d = k * 9;
      return `<path d="M-220 ${780 + d} C 240 ${730 + d}, 560 ${440 + d * 1.5}, 900 ${480 + d} S 1380 ${255 + d * 1.25}, 1820 ${50 + d * 1.6}" stroke-width="${w}" opacity="${(0.3 + (k % 3) * 0.22).toFixed(2)}"/>`;
    }).join('');
    const awan = [[230, 120, 170, 22], [330, 150, 120, 14], [560, 90, 130, 15], [1150, 160, 210, 22], [1290, 130, 120, 14], [1420, 80, 150, 15], [860, 220, 110, 12], [90, 300, 140, 16]]
      .map(([x, y, rx, ry]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>`).join('');

    const burung = [[1150, 350, 1, 0.58], [1188, 326, 0.82, 0.66], [1200, 376, 0.88, 0.52]].map(([x, y, s, t]) => [x, y + (p === 'lp' ? 238 : 0), s, t])
      .map(([x, y, s, t], i) => `<g transform="translate(${x} ${y}) scale(${s})"><g class="pm-burung" style="animation-delay:${(-i * 1.7).toFixed(1)}s" opacity="${(0.55 + s * 0.4).toFixed(2)}">
      <path d="M-15 -7 Q-7 -10 0 0 Q7 -10 15 -7"><animate attributeName="d" dur="${t}s" begin="${(-i * 0.23).toFixed(2)}s" repeatCount="indefinite" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1"
        values="M-15 -7 Q-7 -10 0 0 Q7 -10 15 -7;M-15 5 Q-7 -1 0 0 Q7 -1 15 5;M-15 -7 Q-7 -10 0 0 Q7 -10 15 -7"/></path></g></g>`).join('');

    // Beranda dasbor ('br'), halaman depan ('lp'), dan Masuk/Daftar ('au') memakai kota senja dan kamera video di atap gedung.
    const pakaiKamera = p === 'br' || p === 'lp' || p === 'au';
    const gulungan = (cx, cy, r) => `<g transform="translate(${cx} ${cy})"><g class="pm-gulung">
      <circle r="${r}" fill="#112a3b"/><circle r="${r - 5}" fill="none" stroke="#a6c4d5" stroke-width="1.5" opacity=".4"/>
      ${[0, 1, 2, 3, 4].map((k) => { const s = (k * 72 * Math.PI) / 180; return `<circle cx="${(Math.cos(s) * r * 0.55).toFixed(1)}" cy="${(Math.sin(s) * r * 0.55).toFixed(1)}" r="${(r * 0.2).toFixed(1)}" fill="#789fb3" opacity=".55"/>`; }).join('')}
      <circle r="5" fill="#a6c4d5" opacity=".6"/></g></g>`;
    // Kota senja: dua lapis gedung (jauh & dekat) dengan jendela menyala, lalu atap tempat kamera berdiri.
    // Halaman depan: atap diturunkan agar kota terlihat penuh sampai ke strip fitur di bawah.
    const ATAP = p === 'lp' ? 888 : 650;
    const geser = ATAP - 650;
    let gedungJauh = '', gedungDekat = '', jendela = '';
    // Gedung direndahkan di belakang teks (kiri) dan di sekitar kamera supaya keduanya tetap jelas.
    // Halaman depan: atap di dasar layar dan teks jauh di atasnya, jadi gedungnya dibuat tinggi (paling tinggi di kanan).
    const redamKiri = p === 'lp' ? 0.75 : 0.6;
    // Halaman depan: kamera & properti studio digeser ke kanan.
    const gx = p === 'lp' ? 120 : 0;
    const redam = (x, kamera, kiri) => (x > 730 + gx && x < 1170 + gx ? kamera : x < 720 + gx ? kiri : 1);
    const tinggiLp = (x, jauh) => (p !== 'lp' ? 1 : x >= 1170 + gx ? (jauh ? 1.45 : 1.6) : x > 730 + gx ? (jauh ? 2 : 1) : 1);
    if (pakaiKamera) {
      for (let x = -20; x < 1620;) {
        const w = 60 + Math.floor(acak() * 80), h = Math.round((150 + acak() * 170) * redam(x, 0.25, redamKiri) * tinggiLp(x, true));
        gedungJauh += `<rect x="${x}" y="${ATAP - h}" width="${w}" height="${h}"/>`;
        if (acak() < 0.3 && redam(x, 0, 1)) gedungJauh += `<rect x="${x + w / 2 - 1.5}" y="${ATAP - h - 34}" width="3" height="34"/>`;
        x += w + (p === 'lp' ? 16 + Math.floor(acak() * 22) : Math.floor(acak() * 14));
      }
      for (let x = -10, n = 0; x < 1620; n++) {
        const w = 52 + Math.floor(acak() * 74), h = Math.round((60 + acak() * 150) * redam(x, 0.12, redamKiri) * tinggiLp(x, false)), atas = ATAP - h;
        gedungDekat += `<rect x="${x}" y="${atas}" width="${w}" height="${h}"/>`;
        if (n % 3 === 1) gedungDekat += `<path d="M${x + 8} ${atas} l${w / 2 - 8} -18 l${w / 2 - 8} 18 Z"/>`;
        for (let wy = atas + 14; wy < ATAP - 16; wy += 18) {
          for (let wx = x + 9; wx < x + w - 12; wx += 14) {
            const r = acak();
            if (r < 0.34) jendela += `<rect${r < 0.03 ? ` class="pm-lampu" style="animation-delay:${(acak() * 6).toFixed(1)}s"` : ''} x="${wx}" y="${wy}" width="6" height="8" rx="1"/>`;
          }
        }
        x += w + (p === 'lp' ? 20 + Math.floor(acak() * 26) : 3 + Math.floor(acak() * 12));
      }
    }
    const kota = `<g fill="#234f69" opacity=".55">${gedungJauh}</g>
  <g fill="#102333">${gedungDekat}</g>
  <g fill="#d5e9f1" opacity=".8">${jendela}</g>`;
    const atap = `<rect y="${ATAP - 2}" width="1600" height="${902 - ATAP}" fill="url(#${p}-bukit)"/>
  <path d="M0 ${ATAP - 2} H1600" stroke="#a6c4d5" stroke-width="2" opacity=".45"/>
  <g fill="#112a3b">${[60, 260, 460, 660, 1260, 1460].map((x) => `<rect x="${x > 700 ? x + gx : x}" y="${ATAP - 16}" width="10" height="16" rx="2"/>`).join('')}
    <path d="M0 ${ATAP - 18} H ${680 + gx} M${1240 + gx} ${ATAP - 18} H 1600" stroke="#112a3b" stroke-width="5"/></g>
  <g transform="translate(${790 + gx} ${ATAP})">
    <ellipse cx="40" cy="-107" rx="26" ry="34" fill="#eff6f8" opacity=".35" filter="url(#${p}-b10)"/>
    <g stroke="#112a3b" stroke-width="5" stroke-linecap="round"><path d="M0 -110 V -4 M0 -18 L -26 -2 M0 -18 L 26 -2"/></g>
    <path d="M-6 -150 L 34 -132 L 34 -82 L -6 -64 Z" fill="#112a3b"/>
    <path d="M34 -132 L 34 -82" stroke="#eff6f8" stroke-width="5" stroke-linecap="round" opacity=".9"/>
  </g>
  <g transform="translate(${870 + gx} ${ATAP})">
    <rect x="-30" y="-46" width="60" height="44" rx="3" fill="#112a3b"/>
    <g stroke="#a6c4d5" stroke-width="2" stroke-linecap="round" opacity=".5"><path d="M-22 -30 H 22 M-22 -20 H 10 M-22 -10 H 16"/></g>
    <g transform="rotate(-18 -30 -48)"><rect x="-30" y="-60" width="62" height="12" rx="2" fill="#112a3b"/>
      <g fill="#eff6f8" opacity=".9">${[-24, -8, 8, 24].map((x) => `<path d="M${x} -60 h7 l-6 12 h-7 Z"/>`).join('')}</g></g>
  </g>
  <g transform="translate(${945 + gx} ${ATAP})" stroke="#112a3b" stroke-linecap="round">
    <path d="M-22 -2 L 22 -44 M22 -2 L -22 -44 M-22 -44 V -84 M22 -44 V -84" stroke-width="5"/>
    <path d="M-28 -44 H 28 M-30 -60 H -14 M14 -60 H 30" stroke-width="6"/>
    <rect x="-24" y="-84" width="48" height="16" rx="2" fill="#456e86" stroke="none"/>
    <path d="M-12 -76 H 12" stroke="#eff6f8" stroke-width="2" opacity=".7"/>
  </g>`;
    // Ikon suka/putar yang melayang naik dari kamera, seperti klip yang sedang ramai ditonton.
    const ikonNaik = [[1020, 470, -30, 0, 'suka'], [1060, 462, 10, 1.5, 'putar'], [1000, 480, -60, 3, 'suka'], [1080, 476, 30, 4.5, 'putar']]
      .map(([x, y, dx, t, j]) => `<g transform="translate(${x + gx} ${y + geser})"><g class="pm-naik" style="--dx:${dx}px;animation-delay:${t}s">${j === 'suka'
        ? '<path d="M0 6 C -11 -2 -13 -10 -7 -13 C -3 -15 0 -12 0 -9 C 0 -12 3 -15 7 -13 C 13 -10 11 -2 0 6 Z" fill="#668fa6"/>'
        : '<circle r="12" fill="#eff6f8"/><path d="M-4 -6 L 7 0 L -4 6 Z" fill="#234f69"/>'}</g></g>`).join('');
    const kamera = `<g transform="translate(${1045 + gx} ${ATAP}) scale(.55)">
    <ellipse cx="0" cy="-190" rx="190" ry="150" fill="#c4d9e2" opacity=".35" filter="url(#${p}-b28)"/>
    <path class="pm-sorot" d="M118 -206 L 540 -340 L 540 -40 L 118 -176 Z" fill="url(#${p}-sorot)" filter="url(#${p}-b10)"/>
    <g stroke="#112a3b" stroke-width="7" stroke-linecap="round"><path d="M0 -140 L -72 -8 M0 -140 L 70 -8 M0 -140 L 6 -6"/></g>
    <path d="M-38 -72 L 38 -72" stroke="#112a3b" stroke-width="4" stroke-linecap="round"/>
    <path d="M-20 -147 L -96 -118" stroke="#112a3b" stroke-width="6" stroke-linecap="round"/>
    <rect x="-22" y="-158" width="44" height="18" rx="4" fill="#112a3b"/>
    <rect x="-98" y="-214" width="24" height="32" rx="5" fill="#112a3b"/>
    <rect x="-80" y="-234" width="154" height="80" rx="12" fill="#112a3b"/>
    <path d="M-66 -234 H 60" stroke="#a6c4d5" stroke-width="2" opacity=".45"/>
    <path d="M72 -214 L 120 -228 L 120 -160 L 72 -174 Z" fill="#112a3b"/>
    <ellipse cx="121" cy="-194" rx="6" ry="33" fill="#a7c3d1" opacity=".6"/>
    <circle class="pm-rec" cx="-56" cy="-212" r="6" fill="#ff4d5e"/>
    ${gulungan(-38, -270, 36)}${gulungan(36, -274, 40)}
  </g>`;
    const kapal = `<g transform="translate(1000 658)"><g class="pm-kapal">
    <g fill="none" stroke="#112a3b" stroke-width="1.2" opacity=".7">
      <path d="M84 -196 L -76 -30 M84 -196 L 266 -20 M168 -178 L 266 -20 M84 -150 L 168 -150"/>
    </g>
    <g fill="url(#${p}-layar)" stroke="#102333" stroke-width="1" stroke-linejoin="round">
      <path d="M82 -188 L -74 -31 L 8 -34 Z"/><path d="M82 -160 L -40 -20 L 38 -24 Z"/><path d="M82 -132 L -6 -12 L 70 -15 Z"/>
      <path d="M88 -170 L 150 -150 L 156 -14 L 88 -14 Z"/><path d="M88 -194 L 88 -173 L 138 -177 Z"/>
      <path d="M172 -156 L 228 -138 L 232 -14 L 172 -14 Z"/><path d="M172 -176 L 172 -158 L 214 -162 Z"/>
    </g>
    <path d="M84 -4 V -200 M168 -4 V -182" stroke="#112a3b" stroke-width="4" stroke-linecap="round"/>
    <rect x="85" y="-212" width="15" height="5" fill="#d62839"/><rect x="85" y="-207" width="15" height="5" fill="#fff"/>
    <path d="M-38 -6 L -80 -31" stroke="#112a3b" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M-40 -4 L 236 -4 L 268 -24 L 262 0 C 250 22 232 34 206 38 L 30 38 C 6 32 -20 16 -40 -4 Z" fill="#112a3b"/>
    <rect x="200" y="-20" width="42" height="16" rx="2" fill="#112a3b"/>
    <path d="M-30 6 L 250 6" stroke="#a7c3d1" stroke-width="1.5" opacity=".55"/>
    <g fill="#112a3b" opacity=".28" filter="url(#${p}-b3)"><path d="M-30 44 L 250 44 L 230 70 L 0 70 Z"/></g>
    <g stroke="#c4d9e2" stroke-width="2" stroke-linecap="round" opacity=".5"><path d="M-60 52 h46 M120 60 h70 M10 80 h40 M220 74 h50"/></g>
  </g></g>`;

    return `<svg class="pemandangan" viewBox="0 0 1600 900" preserveAspectRatio="${p === 'lp' ? 'xMidYMax' : 'xMidYMid'} slice" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${pakaiKamera ? 'Ilustrasi kamera video di atap gedung kota saat senja' : 'Ilustrasi kapal Pinisi berlayar saat senja'}">
  <defs>
    <linearGradient id="${p}-sorot" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#eff6f8" stop-opacity=".55"/><stop offset="1" stop-color="#eff6f8" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="${p}-langit" x1="0" y1="0" x2="0" y2="${600 + geser}" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#17334c"/><stop offset=".3" stop-color="#173047"/><stop offset=".56" stop-color="#234f69"/>
      <stop offset=".76" stop-color="#789cb1"/><stop offset=".9" stop-color="#a9c7d6"/><stop offset="1" stop-color="#e5f1f3"/>
    </linearGradient>
    <linearGradient id="${p}-laut" x1="0" y1="600" x2="0" y2="900" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#96b6c7"/><stop offset=".22" stop-color="#456e86"/><stop offset=".55" stop-color="#173047"/><stop offset="1" stop-color="#102333"/>
    </linearGradient>
    <linearGradient id="${p}-bukit" x1="0" y1="660" x2="0" y2="900" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#102333"/><stop offset=".5" stop-color="#102333"/><stop offset="1" stop-color="#102333"/>
    </linearGradient>
    <linearGradient id="${p}-pita" x1="0" y1="0" x2="1600" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#96b6c7"/><stop offset=".3" stop-color="#d5e9f1"/><stop offset=".55" stop-color="#eff6f8"/>
      <stop offset=".75" stop-color="#96b6c7"/><stop offset="1" stop-color="#c4d9e2"/>
    </linearGradient>
    <linearGradient id="${p}-layar" x1="0" y1="-200" x2="0" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#eff6f8"/><stop offset="1" stop-color="#a7c3d1"/>
    </linearGradient>
    <radialGradient id="${p}-surya" cx="1300" cy="${590 + geser}" r="760" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#eff6f8" stop-opacity=".95"/><stop offset=".12" stop-color="#c4d9e2" stop-opacity=".7"/>
      <stop offset=".45" stop-color="#96b6c7" stop-opacity=".22"/><stop offset="1" stop-color="#96b6c7" stop-opacity="0"/>
    </radialGradient>
    <filter id="${p}-b3" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter>
    <filter id="${p}-b10" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="10"/></filter>
    <filter id="${p}-b28" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="28"/></filter>
  </defs>
  <rect width="1600" height="${600 + geser}" fill="url(#${p}-langit)"/>
  <rect width="1600" height="900" fill="url(#${p}-surya)"/>
  <g class="pm-awan" fill="#d5e6ec" opacity=".32" filter="url(#${p}-b10)">${awan}</g>
  <g fill="#eff6f8">${kilau}</g>
  <g class="pm-pita" fill="none" stroke="url(#${p}-pita)" stroke-linecap="round">
    <path d="M-220 820 C 240 770, 560 500, 900 520 S 1380 300, 1820 110" stroke-width="110" opacity=".22" filter="url(#${p}-b28)"/>
    <g filter="url(#${p}-b3)">${pita}</g>
    ${pita}
  </g>
  <circle cx="1400" cy="${596 + geser}" r="92" fill="#d5e6ec" opacity=".6" filter="url(#${p}-b28)"/>
  <circle cx="1400" cy="${596 + geser}" r="46" fill="#eff6f8"/>
  ${pakaiKamera ? `${kota}
  <g class="pm-kawanan" fill="none" stroke="#112a3b" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${burung}</g>
  ${atap}
  ${kamera}
  ${ikonNaik}` : `<rect y="598" width="1600" height="302" fill="url(#${p}-laut)"/>
  <path d="M0 606 C 90 576 170 560 262 572 C 332 582 388 596 440 606 Z" fill="#173047" opacity=".85"/>
  <path d="M1220 605 C 1290 588 1372 580 1450 590 C 1505 597 1550 601 1600 600 L1600 605 Z" fill="#173047"/>
  <g fill="#d5e6ec" filter="url(#${p}-b3)" opacity=".75" transform="translate(1070 0)">
    <rect x="250" y="612" width="160" height="4" rx="2"/><rect x="270" y="628" width="120" height="3" rx="1.5"/><rect x="236" y="646" width="190" height="4" rx="2"/>
    <rect x="286" y="666" width="90" height="3" rx="1.5"/><rect x="262" y="690" width="140" height="3" rx="1.5"/><rect x="300" y="716" width="64" height="3" rx="1.5"/>
  </g>
  <g class="pm-kawanan" fill="none" stroke="#112a3b" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${burung}</g>
  ${kapal}
  <path d="${garisBukit} L1600 900 L0 900 Z" fill="url(#${p}-bukit)"/>
  <path d="${rumput}" stroke="#112a3b" stroke-width="1.6" stroke-linecap="round" fill="none"/>
  <path d="${garisBukit}" fill="none" stroke="#a6c4d5" stroke-width="2" opacity=".4"/>
  <g>${bunga}</g>`}
</svg>`;
  }
  App.pemandangan = pemandangan;

  const ikon = (id) => `<svg class="ik"><use href="#${id}"/></svg>`;
  const logo = '<span class="logo"><svg viewBox="0 0 380 380" aria-hidden="true"><use href="#logo-klipora-ikon"/></svg></span>';
  const logoKata = '<svg class="logo-kata" viewBox="0 0 1564 452" role="img" aria-label="Klipora"><use href="#logo-klipora"/></svg>';

  const STRIP = [
    { ik: 'i-unduh', judul: 'Video Sendiri', isi: 'MP4, MOV, atau WebM' },
    { ik: 'i-potong', judul: 'Link YouTube', isi: 'Tempel link, langsung proses' },
    { ik: 'i-template', judul: 'Subtitle Otomatis', isi: 'Selaras per kata dengan suara' },
    { ik: 'i-bintang', judul: 'Pilihkan Otomatis', isi: '3–5 klip terbaik' },
  ];

  // Cuplikan ilustrasi (data contoh): adegan video digambar sebagai SVG supaya terlihat seperti potongan klip sungguhan.
  const svgUri = (isi) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 340">${isi}</svg>`)}`;
  function orang(o) {
    const { x, y, r, kulit, rambut, baju } = o;
    const w = o.bahu || r * 1.9;
    const mulut = o.bicara
      ? `<ellipse cx="${x}" cy="${y + r * 0.52}" rx="${r * 0.2}" ry="${r * 0.08}" fill="#7a2030"><animate attributeName="ry" values="${r * 0.05};${r * 0.15};${r * 0.07};${r * 0.13};${r * 0.05}" dur="1.1s" repeatCount="indefinite"/></ellipse>`
      : `<path d="M${x - r * 0.22} ${y + r * 0.48} Q ${x} ${y + r * 0.66} ${x + r * 0.22} ${y + r * 0.48}" stroke="#7a2030" stroke-width="${r * 0.08}" fill="none" stroke-linecap="round"/>`;
    const mata = o.kacamata
      ? `<g fill="#1a0c12"><rect x="${x - r * 0.62}" y="${y - r * 0.12}" width="${r * 0.52}" height="${r * 0.3}" rx="${r * 0.1}"/><rect x="${x + r * 0.1}" y="${y - r * 0.12}" width="${r * 0.52}" height="${r * 0.3}" rx="${r * 0.1}"/></g><path d="M${x - r * 0.1} ${y - r * 0.02} H ${x + r * 0.1}" stroke="#1a0c12" stroke-width="${r * 0.06}"/>`
      : `<g fill="#2a0b18"><circle cx="${x - r * 0.35}" cy="${y + r * 0.02}" r="${r * 0.08}"/><circle cx="${x + r * 0.35}" cy="${y + r * 0.02}" r="${r * 0.08}"/></g>`;
    return `${o.panjang ? `<path d="M${x - r * 1.05} ${y} C ${x - r * 1.2} ${y + r * 1.4}, ${x - r * 0.9} ${y + r * 1.7}, ${x - r * 0.6} ${y + r * 1.6} H ${x + r * 0.6} C ${x + r * 0.9} ${y + r * 1.7}, ${x + r * 1.2} ${y + r * 1.4}, ${x + r * 1.05} ${y} Z" fill="${rambut}"/>` : ''}
      <path d="M${x - w} 340 C ${x - w} ${y + r * 1.9}, ${x - w * 0.6} ${y + r * 1.45}, ${x} ${y + r * 1.4} C ${x + w * 0.6} ${y + r * 1.45}, ${x + w} ${y + r * 1.9}, ${x + w} 340 Z" fill="${baju}"/>
      <rect x="${x - r * 0.3}" y="${y + r * 0.6}" width="${r * 0.6}" height="${r * 0.85}" fill="${kulit}"/>
      <path d="M${x - r * 0.3} ${y + r * 1.42} L ${x} ${y + r * 1.75} L ${x + r * 0.3} ${y + r * 1.42} Z" fill="${o.kerah || kulit}"/>
      <ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 1.12}" fill="${kulit}"/>
      <path d="M${x - r * 1.04} ${y + r * 0.1} C ${x - r * 1.15} ${y - r * 1.55}, ${x + r * 1.15} ${y - r * 1.55}, ${x + r * 1.04} ${y + r * 0.1} C ${x + r * 0.7} ${y - r * 0.55}, ${x - r * 0.4} ${y - r * 0.7}, ${x - r * 1.04} ${y + r * 0.1} Z" fill="${rambut}"/>
      <g fill="#ff8a8a" opacity=".3"><circle cx="${x - r * 0.55}" cy="${y + r * 0.35}" r="${r * 0.14}"/><circle cx="${x + r * 0.55}" cy="${y + r * 0.35}" r="${r * 0.14}"/></g>
      ${mata}${mulut}`;
  }
  const ADEGAN = {
    podcast: svgUri(`<defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#241036"/><stop offset="1" stop-color="#5b1d4e"/></linearGradient>
      <radialGradient id="g" cx=".5" cy=".3" r=".65"><stop offset="0" stop-color="#ff9a6a" stop-opacity=".45"/><stop offset="1" stop-color="#ff9a6a" stop-opacity="0"/></radialGradient></defs>
      <rect width="300" height="340" fill="url(#a)"/>
      <g fill="#fff" opacity=".05">${[0, 1, 2, 3, 4].map((c) => [0, 1, 2].map((b) => `<rect x="${12 + c * 56}" y="${86 + b * 46}" width="50" height="40" rx="5"/>`).join('')).join('')}</g>
      <rect width="300" height="340" fill="url(#g)"/>
      <rect x="176" y="26" width="94" height="32" rx="8" fill="#2a0b18" stroke="#ff5d73" stroke-width="2.5"/>
      <text x="223" y="48" font-family="Arial,sans-serif" font-weight="700" font-size="15" fill="#ff8597" text-anchor="middle" letter-spacing="2">ON AIR</text>
      ${orang({ x: 82, y: 172, r: 30, kulit: '#e8b08a', rambut: '#2a1420', baju: '#3d5a80', bicara: true })}
      <path d="M49 170 A 33 33 0 0 1 115 170" stroke="#15101a" stroke-width="6" fill="none"/><rect x="43" y="160" width="12" height="24" rx="5" fill="#15101a"/><rect x="109" y="160" width="12" height="24" rx="5" fill="#15101a"/>
      ${orang({ x: 220, y: 174, r: 29, kulit: '#b97a56', rambut: '#1a0c12', baju: '#e07a5f', panjang: true })}
      <rect x="0" y="282" width="300" height="58" fill="#1c0b16"/><rect x="0" y="280" width="300" height="4" fill="#f7b267" opacity=".6"/>
      <g stroke="#15101a" stroke-width="4" fill="none" stroke-linecap="round"><path d="M28 282 L 70 246 L 110 222"/><path d="M272 282 L 230 248 L 190 226"/></g>
      <rect x="104" y="196" width="15" height="30" rx="7" fill="#2b2533" transform="rotate(-35 111 211)"/>
      <rect x="182" y="200" width="15" height="30" rx="7" fill="#2b2533" transform="rotate(35 189 215)"/>
      <rect x="140" y="262" width="18" height="20" rx="3" fill="#f2cc8f"/><path d="M158 267 h5 v8 h-5" stroke="#f2cc8f" stroke-width="3" fill="none"/>`),
    vlog: svgUri(`<defs><linearGradient id="l" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b2a6e"/><stop offset=".5" stop-color="#e8656a"/><stop offset="1" stop-color="#ffbf80"/></linearGradient>
      <linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e3735e"/><stop offset="1" stop-color="#4a1530"/></linearGradient></defs>
      <rect width="300" height="210" fill="url(#l)"/>
      <circle cx="205" cy="196" r="70" fill="#ffe1a8" opacity=".3"/><circle cx="205" cy="196" r="36" fill="#fff1c9"/>
      <rect y="206" width="300" height="134" fill="url(#s)"/>
      <path d="M0 208 C 40 194 90 194 130 207 Z" fill="#5c1a37"/>
      <g fill="#ffe1a8" opacity=".6"><rect x="180" y="216" width="56" height="3" rx="1.5"/><rect x="190" y="228" width="40" height="3" rx="1.5"/><rect x="176" y="242" width="64" height="3" rx="1.5"/><rect x="196" y="258" width="30" height="3" rx="1.5"/></g>
      <g fill="#2a0b18" opacity=".8"><path d="M240 120 l6 -4 l6 4 M258 108 l5 -3 l5 3" stroke="#2a0b18" stroke-width="2" fill="none"/></g>
      <path d="M24 340 C 30 290 32 250 44 196" stroke="#2a0b18" stroke-width="8" fill="none" stroke-linecap="round"/>
      <g fill="#2a0b18">${[[-60, 12], [-20, 26], [30, 24], [70, 10], [-100, 0]].map(([a, l]) => `<path transform="rotate(${a} 44 196)" d="M44 196 C 64 ${186 - l / 3} 84 ${190 - l / 4} 98 ${206 - l / 6} C 80 ${198 - l / 6} 62 198 44 196 Z"/>`).join('')}</g>
      <path d="M170 300 C 210 280 250 270 310 262" stroke="#d9956b" stroke-width="24" fill="none" stroke-linecap="round"/>
      ${orang({ x: 128, y: 216, r: 40, kulit: '#d9956b', rambut: '#2a1420', baju: '#ffd166', bahu: 72, kacamata: true, bicara: true })}
      <path d="M86 206 C 86 160 170 160 170 206 Z" fill="#e63946"/><path d="M150 200 Q 190 196 200 206 L 160 210 Z" fill="#c1121f"/>`),
    kelas: svgUri(`<defs><linearGradient id="k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d2b53"/><stop offset="1" stop-color="#3a506b"/></linearGradient>
      <radialGradient id="c" cx=".3" cy=".2" r=".6"><stop offset="0" stop-color="#ffd27a" stop-opacity=".35"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient></defs>
      <rect width="300" height="340" fill="url(#k)"/><rect width="300" height="340" fill="url(#c)"/>
      <rect x="146" y="44" width="140" height="120" rx="10" fill="#fdf6ec"/>
      <rect x="160" y="58" width="60" height="6" rx="3" fill="#3a506b" opacity=".5"/><rect x="160" y="70" width="38" height="5" rx="2.5" fill="#3a506b" opacity=".3"/>
      <g>${[[166, 24, '#81b29a'], [192, 38, '#f2cc8f'], [218, 54, '#e07a5f'], [244, 78, '#e63946']].map(([x, h, w]) => `<rect x="${x}" y="${150 - h}" width="18" height="${h}" rx="3" fill="${w}"/>`).join('')}</g>
      <path d="M168 120 L 200 106 L 226 90 L 264 64" stroke="#3a506b" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M252 62 L 266 62 L 264 76" stroke="#3a506b" stroke-width="3" fill="none" stroke-linecap="round"/>
      ${orang({ x: 92, y: 176, r: 31, kulit: '#f0c29e', rambut: '#3b2314', baju: '#9b1c31', kerah: '#fff', panjang: true, bicara: true })}
      <path d="M124 262 L 150 200" stroke="#9b1c31" stroke-width="15" stroke-linecap="round"/><circle cx="153" cy="193" r="8" fill="#f0c29e"/>
      <rect x="236" y="290" width="36" height="50" rx="4" fill="#c46b4a"/>
      <g fill="#81b29a"><ellipse cx="244" cy="276" rx="9" ry="20" transform="rotate(-25 244 276)"/><ellipse cx="256" cy="268" rx="9" ry="24"/><ellipse cx="268" cy="278" rx="9" ry="19" transform="rotate(25 268 278)"/></g>`),
  };
  const CONTOH = [
    { img: ADEGAN.podcast, judul: 'Podcast Bisnis', sumber: 'YouTube', rentang: '12:04–12:34', sub: ['Kuncinya', 'harus', 'konsisten!'], ket: 'Dipilih otomatis' },
    { img: ADEGAN.vlog, judul: 'Vlog Senja di Losari', sumber: 'File MP4', rentang: '3:05–3:50', sub: ['Senjanya', 'cantik', 'banget', 'hari', 'ini!'], ket: 'Bagian pilihan Anda' },
    { img: ADEGAN.kelas, judul: 'Kelas Jualan', sumber: 'YouTube', rentang: '7:21–8:21', sub: ['Omzet', 'naik', 'tiga', 'kali', 'lipat'], ket: 'Dipilih otomatis' },
  ];

  const TEMPLATE_CONTOH = [
    { id: 'promo', nama: 'Promo Produk', deskripsi: 'Nama, deskripsi singkat, harga, dan cara pesan.', warna: ['#FF7A59', '#7B2CBF'],
      field: [{ key: 'nama', contoh: 'Klepon Bu Sari' }, { key: 'deskripsi', contoh: 'Klepon kenyal isi gula merah cair.' }, { key: 'harga', contoh: '25000' }, { key: 'cara_pesan', contoh: 'WA 0812-0000-0000' }] },
    { id: 'diskon', nama: 'Diskon', deskripsi: 'Harga awal, harga promo, persentase potongan.', warna: ['#E63946', '#F77F00'],
      field: [{ key: 'nama', contoh: 'Sarung Tenun Sengkang' }, { key: 'harga_awal', contoh: '350000' }, { key: 'harga', contoh: '299000' }, { key: 'periode_promo', contoh: '1–7 April' }, { key: 'cara_pesan', contoh: 'DM Instagram' }] },
    { id: 'hitung_mundur', nama: 'Hitung Mundur', deskripsi: 'Menuju tanggal acara atau peluncuran.', warna: ['#0B132B', '#3A506B'],
      field: [{ key: 'acara', contoh: 'Pembukaan Toko Baru' }, { key: 'tanggal', contoh: new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10) }, { key: 'nama', contoh: 'Pinisi Craft' }, { key: 'cara_pesan', contoh: 'Cek profil kami' }] },
    { id: 'testimoni', nama: 'Testimoni', deskripsi: 'Kutipan asli pelanggan, dengan izin.', warna: ['#2D6A4F', '#95D5B2'],
      field: [{ key: 'nama', contoh: 'Klepon Bu Sari' }, { key: 'testimoni_teks', contoh: 'Kleponnya lembut, gula merahnya pas.' }, { key: 'testimoni_nama', contoh: 'Ibu Rina' }, { key: 'izin_testimoni', contoh: 'true' }, { key: 'cara_pesan', contoh: 'WA 0812-0000-0000' }] },
    { id: 'cara_pesan', nama: 'Cara Pesan', deskripsi: 'Langkah memesan, satu langkah per kartu.', warna: ['#3A0CA3', '#4CC9F0'],
      field: [{ key: 'nama', contoh: 'Tenun Sengkang' }, { key: 'langkah', contoh: 'Pilih motif\nKirim pesan WA\nTransfer\nPesanan dikirim' }, { key: 'kontak', contoh: 'WA 0812-0000-0000' }] },
    { id: 'pengumuman', nama: 'Pengumuman', deskripsi: 'Libur, jam buka, atau produk baru.', warna: ['#264653', '#2A9D8F'],
      field: [{ key: 'judul', contoh: 'Toko Libur' }, { key: 'isi', contoh: 'Toko libur tanggal 10–12 April. Pesanan diproses kembali tanggal 13 April.' }, { key: 'tanggal', contoh: '' }, { key: 'nama', contoh: 'Klepon Bu Sari' }] },
  ];

  // ---------- Halaman depan ----------
  async function awal(ctx) {
    const masuk = App.pengguna && !App.pengguna.tamu;
    const ctaUtama = masuk ? ['#/beranda', 'Buka Dasbor'] : ['#/daftar', 'Mulai Gratis'];
    const B = App.bagian;
    ctx.el.innerHTML = `
    <div class="lp">
      <section class="lp-hero" id="lp-atas">
        <div class="lp-latar" aria-hidden="true">${pemandangan('lp')}
          <svg class="lp-bulan" viewBox="-60 0 420 200">
            <defs>
              <radialGradient id="lpb-bulan" cx=".4" cy=".36" r=".72"><stop offset="0" stop-color="#fbfdfe"/><stop offset=".65" stop-color="#e6eff3"/><stop offset="1" stop-color="#c6d7e0"/></radialGradient>
              <filter id="lpb-b3" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation="3"/></filter>
              <filter id="lpb-b9" x="-30%" y="-120%" width="160%" height="340%"><feGaussianBlur stdDeviation="11"/></filter>
              <filter id="lpb-b22" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="22"/></filter>
            </defs>
            <circle cx="160" cy="84" r="74" fill="#d5e6ec" opacity=".28" filter="url(#lpb-b22)"/>
            <circle cx="160" cy="84" r="44" fill="url(#lpb-bulan)"/>
            <g fill="#a9bfcc" opacity=".35" filter="url(#lpb-b3)">
              <path d="M128 70 C 136 58 158 56 170 64 C 178 70 170 80 156 80 C 142 82 124 80 128 70 Z"/>
              <path d="M170 92 C 180 86 194 92 192 102 C 190 110 176 110 170 104 C 166 100 166 95 170 92 Z"/>
              <ellipse cx="146" cy="104" rx="10" ry="6"/>
            </g>
            <g class="lp-bulan-tipis" filter="url(#lpb-b9)">
              <rect x="180" y="20" width="145" height="16" rx="8" fill="#7a8296" opacity=".55"/>
              <rect x="70" y="60" width="220" height="9" rx="4.5" fill="#9aa4b4" opacity=".3"/>
            </g>
            <g class="lp-bulan-awan" filter="url(#lpb-b9)">
              <rect x="-30" y="94" width="270" height="34" rx="17" fill="#737b8f" opacity=".92"/>
              <rect x="110" y="116" width="215" height="32" rx="16" fill="#6c7488" opacity=".9"/>
            </g>
          </svg>
        </div>
        <header class="lp-nav">
          <a class="lp-merek" href="#/awal">${logoKata}</a>
          <nav class="lp-tautan" aria-label="Bagian halaman">
            <button type="button" class="aktif" data-gulir="lp-atas">Beranda</button>
            <button type="button" data-gulir="lp-contoh">Contoh</button>
            <button type="button" data-gulir="lp-fitur">Fitur</button>
            <button type="button" data-gulir="lp-cara">Cara Kerja</button>
            <button type="button" data-gulir="lp-faq">FAQ</button>
          </nav>
          <div class="lp-kanan">
            ${masuk ? '' : '<a class="lp-masuk" href="#/masuk">Masuk</a>'}
            <a class="lp-pil" href="${ctaUtama[0]}">${masuk ? 'Buka Dasbor' : 'Daftar'} ${ikon('i-panah')}</a>
          </div>
        </header>

        <div class="lp-isi">
          <h1>Video Panjang<br><span class="lp-gradien">Jadi Klip Memikat</span></h1>
          <p>Klipora memotong video Anda sendiri atau link YouTube menjadi klip pendek 9:16, lengkap dengan subtitle otomatis dan efek sinematik. Tim agen AI yang mengerjakan, Anda yang menyetujui.</p>
          <div class="lp-aksi">
            <a class="lp-pil besar" href="${ctaUtama[0]}">${ctaUtama[1]} ${ikon('i-panah')}</a>
            <button type="button" class="lp-tonton" data-gulir="lp-contoh"><span class="lp-putar"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg></span>Lihat Contoh Klip</button>
          </div>
        </div>

        <a class="lp-kaca" href="${ctaUtama[0]}">
          <span class="lp-kaca-ikon">${ikon('i-potong')}</span>
          <span class="lp-kaca-teks"><b>Arjuna Hidayat siap bekerja</b><span>Bagian terbaik dipotong &amp; diberi subtitle otomatis.</span></span>
          <span class="lp-kaca-panah">${ikon('i-panah')}</span>
        </a>

        <div class="lp-strip">
          <div class="lp-strip-isi">
            ${STRIP.map((s, i) => `<div class="lp-strip-item${i === 0 ? ' aktif' : ''}" data-i="${i}"><span class="lp-strip-ikon">${ikon(s.ik)}</span><span><b>${s.judul}</b><small>${s.isi}</small></span></div>`).join('')}
          </div>
          <div class="lp-indikator" aria-hidden="true"><span id="lp-no">01</span><div class="lp-bar"><i id="lp-bar"></i></div><span>04</span></div>
        </div>
      </section>

      <div class="lp-panggung">
        <div class="lp-panggung-latar" aria-hidden="true">
          <span class="lp-panggung-sinar a"></span><span class="lp-panggung-sinar b"></span><span class="lp-panggung-sinar c"></span>
          <svg viewBox="0 0 1600 700" preserveAspectRatio="none">
            <defs><linearGradient id="lp-panggung-pita" x1="0" y1="0" x2="1600" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0" stop-color="#96b6c7"/><stop offset=".3" stop-color="#d5e9f1"/><stop offset=".55" stop-color="#eff6f8"/><stop offset=".75" stop-color="#96b6c7"/><stop offset="1" stop-color="#c4d9e2"/>
            </linearGradient></defs>
            <g fill="none" stroke="url(#lp-panggung-pita)" stroke-linecap="round">
              ${[2, 1, 3.2, 1.2, 4.4, 1, 2.4].map((w, k) => `<path d="M-200 ${560 + k * 10} C 260 ${520 + k * 10}, 560 ${300 + k * 14}, 860 ${330 + k * 10} S 1360 ${150 + k * 12}, 1800 ${40 + k * 14}" stroke-width="${w}" opacity="${(0.22 + (k % 3) * 0.16).toFixed(2)}"/>`).join('')}
            </g>
          </svg>
        </div>
        <div class="lp-badan">
        <section class="br-bagian br-muncul" id="lp-contoh">
          <div class="br-judul-bagian tengah"><span class="br-eyebrow kaca">Contoh hasil</span><h2>Satu video panjang, banyak klip siap unggah</h2><p class="redup">Ilustrasi berlabel <b>data contoh</b>. Klip Anda dipotong dari video milik Anda sendiri atau yang sudah diizinkan pemiliknya.</p></div>
          <div class="lp-ponsel-baris">
            ${CONTOH.map((c, i) => `<figure class="lp-ponsel" style="--i:${i};--img:url('${c.img}')">
              <div class="lp-ponsel-foto"><img src="${c.img}" alt="Ilustrasi cuplikan ${esc(c.judul)} (data contoh)" loading="lazy"></div>
              <span class="lp-ponsel-label">data contoh</span>
              <span class="lp-ponsel-sub" aria-hidden="true"><span>${c.sub.map((k, j) => `<i style="--j:${j}">${esc(k)}</i>`).join(' ')}</span></span>
              <figcaption><span class="lp-ponsel-gaya">${esc(c.sumber)} · ${esc(c.rentang)}</span><b>${esc(c.judul)}</b><span class="lp-ponsel-harga">${esc(c.ket)}</span><span class="lp-ponsel-cta">Tinjau &amp; unduh →</span></figcaption>
              <div class="lp-ponsel-bar"><i></i></div>
            </figure>`).join('')}
          </div>
          <div class="lp-angka">
            <div><b>2</b><span>sumber: file atau YouTube</span></div><div><b>3–5</b><span>opsi klip dipilih otomatis</span></div>
            <div><b>90</b><span>detik maksimal, format 9:16</span></div><div><b>100%</b><span>disetujui Anda sebelum unduh</span></div>
          </div>
        </section>
        </div>
      </div>

      <div class="lp-lanjut">
        <div class="lp-lanjut-latar" aria-hidden="true">
          <span class="lp-lanjut-sinar a"></span><span class="lp-lanjut-sinar b"></span><span class="lp-lanjut-sinar c"></span><span class="lp-lanjut-sinar d"></span><span class="lp-lanjut-sinar e"></span>
          ${['satu', 'dua'].map((n) => `<svg class="lp-lanjut-pita ${n}" viewBox="0 0 1600 300" preserveAspectRatio="none">
            <defs><linearGradient id="lp-lanjut-pita-${n}" x1="0" y1="0" x2="1600" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0" stop-color="#85a9bc"/><stop offset=".35" stop-color="#a7c3d1"/><stop offset=".7" stop-color="#789fb3"/><stop offset="1" stop-color="#96b6c7"/>
            </linearGradient></defs>
            <g fill="none" stroke="url(#lp-lanjut-pita-${n})" stroke-linecap="round">
              ${[1.6, 0.8, 2.4, 1, 3].map((w, k) => `<path d="M-200 ${230 + k * 8} C 300 ${200 + k * 8}, 600 ${70 + k * 10}, 900 ${100 + k * 8} S 1400 ${30 + k * 8}, 1800 ${-10 + k * 10}" stroke-width="${w}" opacity="${(0.25 + (k % 3) * 0.12).toFixed(2)}"/>`).join('')}
            </g>
          </svg>`).join('')}
        </div>
      <div class="lp-badan">
        ${B.caraKerja(B.KLIP.cara)}
        ${B.fitur({ ...B.KLIP.fitur, gambar: ADEGAN.vlog, alt: 'Ilustrasi cuplikan vlog senja (data contoh)', contoh: true, sorotNama: 'Vlog Senja di Losari' })}
        ${B.faq('Masih ragu? Daftar gratis dan coba mode demo tanpa API apa pun.', `
          <div class="lp-faq-kartu">
            <span class="lp-faq-ikon">${ikon('i-potong')}</span>
            <b>Coba dulu tanpa risiko</b>
            <p>Mode demo berjalan tanpa API berbayar, jadi Anda bisa melihat seluruh alur kerja tim agen lebih dulu.</p>
            <ul>
              <li>${ikon('i-centang')}Daftar gratis</li>
              <li>${ikon('i-centang')}Persetujuan Anda sebelum klip diunduh</li>
              <li>${ikon('i-centang')}Tidak ada posting otomatis</li>
            </ul>
            <a class="lp-pil" href="${ctaUtama[0]}">${ctaUtama[1]} ${ikon('i-panah')}</a>
          </div>`, B.KLIP.faq)}
        ${B.cta({ ...B.KLIP.cta, href: ctaUtama[0], teks: masuk ? 'Buka Dasbor' : 'Daftar Gratis', kedua: masuk ? null : ['#/masuk', 'Saya sudah punya akun'] })}
        ${B.footer(true)}
      </div>
      </div>
    </div>`;

    const io = B.pasangMuncul(ctx.el);
    const tautan = Array.from(ctx.el.querySelectorAll('.lp-tautan [data-gulir]'));
    ctx.el.querySelectorAll('[data-gulir]').forEach((b) => b.addEventListener('click', () => {
      const t = document.getElementById(b.dataset.gulir);
      if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }));
    const tandai = () => {
      let aktif = tautan[0];
      for (const b of tautan) {
        const t = document.getElementById(b.dataset.gulir);
        if (t && t.getBoundingClientRect().top < window.innerHeight * 0.4) aktif = b;
      }
      tautan.forEach((b) => b.classList.toggle('aktif', b === aktif));
      ctx.el.querySelector('.lp-nav').classList.toggle('lengket', window.scrollY > 40);
    };
    window.addEventListener('scroll', tandai, { passive: true });

    let n = 0;
    const item = Array.from(ctx.el.querySelectorAll('.lp-strip-item'));
    const putar = () => {
      item.forEach((x, i) => x.classList.toggle('aktif', i === n));
      $('#lp-no').textContent = String(n + 1).padStart(2, '0');
      $('#lp-bar').style.width = `${((n + 1) / item.length) * 100}%`;
    };
    putar();
    const timer = setInterval(() => { n = (n + 1) % item.length; putar(); }, 3200);
    item.forEach((x, i) => x.addEventListener('mouseenter', () => { n = i; putar(); }));
    ctx.lepas = () => { clearInterval(timer); window.removeEventListener('scroll', tandai); if (io) io.disconnect(); };
  }

  // ---------- Masuk & Daftar ----------
  function kekuatan(sandi) {
    let n = 0;
    if (sandi.length >= 8) n++;
    if (/[a-z]/.test(sandi) && /[A-Z]/.test(sandi)) n++;
    if (/\d/.test(sandi) && /[a-zA-Z]/.test(sandi)) n++;
    if (/[^a-zA-Z0-9]/.test(sandi) || sandi.length >= 12) n++;
    return n;
  }
  const LABEL_KEKUATAN = ['Terlalu lemah', 'Lemah', 'Cukup', 'Kuat', 'Sangat kuat'];

  const isian = (o) => `<label class="auth-isian"><span>${o.label}</span>
    <span class="auth-input">${ikon(o.ik)}<input type="${o.tipe}" name="${o.nama}" autocomplete="${o.ac}" placeholder="${esc(o.ph)}" ${o.attr || ''} required>
    ${o.tipe === 'password' ? `<button type="button" class="auth-mata" aria-label="Tampilkan kata sandi" data-mata>${ikon('i-mata')}</button>` : ''}</span></label>`;

  function kerangkaAuth(ctx, o) {
    ctx.el.innerHTML = `
    <div class="auth">
      <aside class="auth-seni">
        ${pemandangan('au')}
        <div class="auth-seni-isi">
          <a class="lp-merek" href="#/awal">${logoKata}</a>
          <div class="auth-kutip">
            <span class="lp-chip">${ikon('i-plus')} ${o.chip}</span>
            <h2>${o.judulSeni}</h2>
            <ul class="auth-poin">
              <li>${ikon('i-centang')}Momen terbaik dipilihkan Bima Santoso, Anda yang menyetujui</li>
              <li>${ikon('i-centang')}Subtitle otomatis, format 9:16, dan efek sinematik</li>
              <li>${ikon('i-centang')}Tidak ada posting otomatis, ada persetujuan di setiap langkah</li>
            </ul>
          </div>
          <div class="auth-kaca">
            <img src="${ADEGAN.podcast}" alt="">
            <div><b>Podcast Bisnis · 30 dtk</b><span>Arjuna Hidayat: memotong klip 2 dari 3…</span><div class="auth-kaca-bar"><i></i></div></div>
            <span class="badge contoh">data contoh</span>
          </div>
        </div>
      </aside>
      <div class="auth-panel">
        <div class="auth-atas"><a class="auth-kembali" href="#/awal">${ikon('i-kembali')}Halaman depan</a>
          <span class="redup kecil">${o.ganti}</span></div>
        <div class="auth-kartu">
          <div class="auth-kepala">
            <span class="auth-logo">${logo}</span>
            ${o.lencana ? `<span class="auth-lencana">${ikon('i-bintang')}${o.lencana}</span>` : ''}
          </div>
          <h1>${o.judul}</h1>
          <p class="redup">${o.sub}</p>
          <form id="form-auth" novalidate>
            ${o.isian}
            <div class="auth-galat" role="alert" hidden></div>
            <button class="auth-kirim" type="submit">${o.tombol} ${ikon('i-panah')}</button>
          </form>
          <p class="auth-ganti">${o.ganti}</p>
        </div>
        <p class="auth-catatan">${ikon('i-kunci')}Kata sandi disimpan dalam bentuk hash, dan sesi Anda berlaku 7 hari.</p>
      </div>
    </div>`;

    const form = $('#form-auth');
    form.querySelectorAll('[data-mata]').forEach((b) => b.addEventListener('click', () => {
      const inp = b.parentElement.querySelector('input');
      const lihat = inp.type === 'password';
      inp.type = lihat ? 'text' : 'password';
      b.innerHTML = ikon(lihat ? 'i-mata-tutup' : 'i-mata');
      b.setAttribute('aria-label', lihat ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi');
    }));
    const kotakGalat = form.querySelector('.auth-galat');
    const tampilGalat = (pesan, inp) => {
      kotakGalat.textContent = pesan;
      kotakGalat.hidden = !pesan;
      form.querySelectorAll('.auth-input').forEach((x) => x.classList.remove('salah'));
      if (inp) { const k = inp.closest('.auth-input'); if (k) k.classList.add('salah'); inp.focus(); }
    };
    form.addEventListener('input', () => { if (!kotakGalat.hidden) tampilGalat(''); });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const data = App.form(form);
      const cek = o.periksa(data, form);
      if (cek) { tampilGalat(cek[0], cek[1]); return; }
      tampilGalat('');
      const btn = form.querySelector('.auth-kirim');
      btn.disabled = true;
      btn.classList.add('memuat');
      try {
        const r = await post(o.url, o.kirim(data));
        App.toast(o.sukses(r.pengguna));
        await App.setelahMasuk(r.pengguna, ctx.query.ke);
      } catch (err) {
        tampilGalat(err.message);
      } finally {
        if (document.body.contains(btn)) { btn.disabled = false; btn.classList.remove('memuat'); }
      }
    });
    const pertama = form.querySelector('input');
    if (pertama && window.innerWidth > 860) pertama.focus();
    return form;
  }

  const RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const keQs = (ctx) => (ctx.query.ke ? `?ke=${encodeURIComponent(ctx.query.ke)}` : '');

  async function masuk(ctx) {
    kerangkaAuth(ctx, {
      chip: 'Selamat datang kembali',
      judulSeni: 'Lanjutkan klip<br><span class="lp-gradien">yang sedang Anda buat.</span>',
      judul: 'Masuk ke Klipora',
      sub: 'Masuk untuk melanjutkan proyek klip Anda.',
      isian: isian({ label: 'Email', ik: 'i-surel', tipe: 'email', nama: 'email', ac: 'email',       ph: 'Masukkan alamat email' })
              + isian({ label: 'Kata sandi', ik: 'i-kunci', tipe: 'password', nama: 'sandi', ac: 'current-password', ph: 'Masukkan kata sandi' }),
      tombol: 'Masuk',
      ganti: `Belum punya akun? <a href="#/daftar${keQs(ctx)}">Daftar gratis</a>`,
      url: '/api/auth/masuk',
      periksa: (d, f) => {
        if (!RE_EMAIL.test(d.email.trim())) return ['Masukkan email yang valid.', f.email];
        if (!d.sandi) return ['Masukkan kata sandi Anda.', f.sandi];
        return null;
      },
      kirim: (d) => ({ email: d.email.trim(), sandi: d.sandi }),
      sukses: (u) => `Selamat datang kembali, ${u.nama.split(' ')[0]}!`,
    });
  }

  async function daftar(ctx) {
    const form = kerangkaAuth(ctx, {
      chip: 'Gratis, tanpa kartu kredit',
      judulSeni: 'Klip pendek pertama Anda,<br><span class="lp-gradien">cukup dari satu video.</span>',
      lencana: 'Gratis, tanpa kartu kredit',
      judul: 'Buat akun <span class="auth-aksen">baru</span>',
      sub: 'Mulai memotong video panjang menjadi klip 9:16 bersubtitle.',
      isian: isian({ label: 'Nama lengkap', ik: 'i-orang', tipe: 'text', nama: 'nama', ac: 'name',       ph: 'Masukkan nama lengkap', attr: 'maxlength="60"' })
              + isian({ label: 'Email', ik: 'i-surel', tipe: 'email', nama: 'email', ac: 'email', ph: 'Masukkan alamat email' })
        + isian({ label: 'Kata sandi', ik: 'i-kunci', tipe: 'password', nama: 'sandi', ac: 'new-password', ph: 'Masukkan kata sandi', attr: 'maxlength="128"' })
        + `<div class="auth-kekuatan" aria-live="polite"><div class="auth-kekuatan-bar"><i></i><i></i><i></i><i></i></div><span>Gunakan minimal 8 karakter dengan huruf dan angka.</span></div>`
        + isian({ label: 'Ulangi kata sandi', ik: 'i-kunci', tipe: 'password', nama: 'ulang', ac: 'new-password', ph: 'Masukkan ulang kata sandi', attr: 'maxlength="128"' })
        + `<label class="centang auth-setuju"><input type="checkbox" name="setuju"><span>Saya hanya mengunggah video milik saya atau yang sudah diizinkan pemiliknya, dan menyetujui aturan etika Klipora (tanpa klaim palsu, tanpa deepfake).</span></label>`,
      tombol: 'Buat Akun',
      ganti: `Sudah punya akun? <a href="#/masuk${keQs(ctx)}">Masuk</a>`,
      url: '/api/auth/daftar',
      periksa: (d, f) => {
        if (d.nama.trim().length < 2) return ['Nama minimal 2 karakter.', f.nama];
        if (!RE_EMAIL.test(d.email.trim())) return ['Masukkan email yang valid.', f.email];
        if (d.sandi.length < 8) return ['Kata sandi minimal 8 karakter.', f.sandi];
        if (!/[a-zA-Z]/.test(d.sandi) || !/\d/.test(d.sandi)) return ['Kata sandi harus memuat huruf dan angka.', f.sandi];
        if (d.ulang !== d.sandi) return ['Kedua kata sandi tidak sama.', f.ulang];
        if (!d.setuju) return ['Centang persetujuan terlebih dahulu.', f.setuju];
        return null;
      },
      kirim: (d) => ({ nama: d.nama.trim(), email: d.email.trim(), sandi: d.sandi, setuju: d.setuju }),
      sukses: (u) => `Akun dibuat. Selamat datang, ${u.nama.split(' ')[0]}!`,
    });
    const meter = form.querySelector('.auth-kekuatan');
    form.sandi.addEventListener('input', () => {
      const v = form.sandi.value;
      const n = v ? kekuatan(v) : 0;
      meter.dataset.n = v ? String(n) : '';
      meter.querySelector('span').textContent = v ? `Kekuatan: ${LABEL_KEKUATAN[n]}` : 'Gunakan minimal 8 karakter dengan huruf dan angka.';
    });
  }

  App.daftar('awal', awal);
  App.daftar('masuk', masuk);
  App.daftar('daftar', daftar);
})();
