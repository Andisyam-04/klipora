/* Halaman Laporan, Agen, Pengaturan */
(function () {
  'use strict';
  const { $, $$, esc, get, uang, badgeStatus, badgeContoh } = App;

  // ---------- Laporan ----------
  const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const keTanggal = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const tglPendek = (k) => { const d = keTanggal(k); return `${d.getDate()} ${BULAN[d.getMonth()]}`; };
  const tglPanjang = (k) => { const d = keTanggal(k); return `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`; };
  const jumlahkan = (arr, f) => arr.reduce((s, h) => s + (h[f] || 0), 0);
  const bulat = (v) => Math.round(v).toLocaleString('id-ID');
  const ringkas = (v) => (v >= 1000 ? `${(v / 1000).toLocaleString('id-ID', { maximumFractionDigits: 1 })}rb` : v.toLocaleString('id-ID', { maximumFractionDigits: v && v < 1 ? 4 : 2 }));
  const atapRapi = (v) => { if (!(v > 0)) return 1; const e = 10 ** Math.floor(Math.log10(v)); const f = v / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * e; };
  const PALET = ['#234f75', '#f2b632', '#3563e9', '#1f9d61', '#7c4dff', '#729bb1', '#0ea5a4'];

  // Kurva halus monoton (Fritsch–Carlson): tidak melampaui titik data, jadi garis tidak pernah turun di bawah nol.
  function jalurHalus(p) {
    const n = p.length;
    if (n < 2) return n ? `M${p[0][0]},${p[0][1]}` : '';
    const dx = [], m = [];
    for (let i = 0; i < n - 1; i++) { dx.push(p[i + 1][0] - p[i][0]); m.push((p[i + 1][1] - p[i][1]) / dx[i]); }
    const t = [m[0]];
    for (let i = 1; i < n - 1; i++) t.push(m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2);
    t.push(m[n - 2]);
    for (let i = 0; i < n - 1; i++) {
      if (m[i] === 0) { t[i] = 0; t[i + 1] = 0; continue; }
      const a = t[i] / m[i], b = t[i + 1] / m[i], s = a * a + b * b;
      if (s > 9) { const k = 3 / Math.sqrt(s); t[i] = k * a * m[i]; t[i + 1] = k * b * m[i]; }
    }
    const f = (v) => v.toFixed(1);
    let d = `M${f(p[0][0])},${f(p[0][1])}`;
    for (let i = 0; i < n - 1; i++) {
      const h = dx[i] / 3;
      d += ` C${f(p[i][0] + h)},${f(p[i][1] + t[i] * h)} ${f(p[i + 1][0] - h)},${f(p[i + 1][1] - t[i + 1] * h)} ${f(p[i + 1][0])},${f(p[i + 1][1])}`;
    }
    return d;
  }

  function perubahan(kini, lalu, naikBaik = true) {
    if (!kini && !lalu) return { kelas: 'datar', teks: '— stabil' };
    if (!lalu) return { kelas: naikBaik ? 'baik' : 'buruk', teks: '▲ baru' };
    const p = ((kini - lalu) / lalu) * 100;
    if (Math.abs(p) < 0.5) return { kelas: 'datar', teks: '— 0%' };
    return { kelas: (p > 0) === naikBaik ? 'baik' : 'buruk', teks: `${p > 0 ? '▲' : '▼'} ${Math.abs(p).toFixed(0)}%` };
  }

  function garisMini(nilai, warna, id) {
    const W = 120, H = 40, maks = Math.max(...nilai, 0) || 1;
    const p = nilai.map((v, i) => [(i / (nilai.length - 1)) * W, H - 3 - (v / maks) * (H - 8)]);
    const d = jalurHalus(p);
    return `<svg class="lap-mini" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${warna}" stop-opacity=".32"/><stop offset="1" stop-color="${warna}" stop-opacity="0"/></linearGradient></defs>
      <path d="${d} L${W},${H} L0,${H} Z" fill="url(#${id})"/>
      <path d="${d}" fill="none" stroke="${warna}" stroke-width="2" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`;
  }

  function gambarTren(wadah, data, met) {
    const W = Math.max(wadah.clientWidth, 280), H = 270, kiri = 46, kanan = 14, atas = 16, bawah = 30;
    const lebar = W - kiri - kanan, tinggi = H - atas - bawah, n = data.length;
    const nilai = data.map((h) => h[met.kunci] || 0);
    const langkah = met.desimal ? atapRapi(Math.max(...nilai) / 4) : Math.max(1, atapRapi(Math.max(...nilai) / 4));
    const maks = langkah * 4;
    const x = (i) => kiri + (n === 1 ? lebar / 2 : (i / (n - 1)) * lebar);
    const y = (v) => atas + tinggi - (v / maks) * tinggi;
    const p = nilai.map((v, i) => [x(i), y(v)]);
    const d = jalurHalus(p);
    const grid = [0, 1, 2, 3, 4].map((k) => `<line x1="${kiri}" x2="${W - kanan}" y1="${y(langkah * k).toFixed(1)}" y2="${y(langkah * k).toFixed(1)}"/>
      <text class="lap-sumbu" x="${kiri - 8}" y="${(y(langkah * k) + 4).toFixed(1)}" text-anchor="end">${ringkas(langkah * k)}</text>`).join('');
    const tiap = Math.max(Math.ceil(n / 7), Math.ceil(n / Math.max(Math.floor(lebar / 64), 2)));
    const labelX = data.map((h, i) => ((n - 1 - i) % tiap === 0 ? `<text class="lap-sumbu" x="${x(i).toFixed(1)}" y="${H - 8}" text-anchor="middle">${tglPendek(h.tanggal)}</text>` : '')).join('');
    const titik = p.map(([px, py], i) => (nilai[i] > 0 ? `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3.5"/>` : '')).join('');
    const kosong = nilai.every((v) => !v);
    wadah.innerHTML = `<svg class="lap-svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Grafik tren ${esc(met.label)}">
      <defs>
        <linearGradient id="lap-tren-garis" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${met.warna[0]}"/><stop offset="1" stop-color="${met.warna[1]}"/></linearGradient>
        <linearGradient id="lap-tren-isi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${met.warna[1]}" stop-opacity=".28"/><stop offset="1" stop-color="${met.warna[1]}" stop-opacity="0"/></linearGradient>
      </defs>
      <g class="lap-grid">${grid}</g>${labelX}
      <path class="lap-isi" d="${d} L${x(n - 1).toFixed(1)},${y(0).toFixed(1)} L${kiri},${y(0).toFixed(1)} Z" fill="url(#lap-tren-isi)"/>
      <path class="lap-garis" d="${d}" pathLength="1" fill="none" stroke="url(#lap-tren-garis)" stroke-width="3" stroke-linecap="round"/>
      <g class="lap-titik" fill="var(--panel)" stroke="${met.warna[1]}" stroke-width="2">${titik}</g>
      <line class="lap-kursor" x1="0" x2="0" y1="${atas}" y2="${atas + tinggi}"/>
      <circle class="lap-titik-aktif" r="6" fill="${met.warna[1]}"/>
    </svg>
    ${kosong ? '<div class="lap-kosong">Belum ada data pada periode ini</div>' : ''}
    <div class="lap-tooltip" role="status"></div>`;

    const svg = wadah.querySelector('svg'), kursor = svg.querySelector('.lap-kursor'), aktif = svg.querySelector('.lap-titik-aktif'), tip = wadah.querySelector('.lap-tooltip');
    const sembunyi = () => wadah.classList.remove('melayang');
    wadah.onpointerleave = sembunyi;
    wadah.onpointermove = (e) => {
      const r = svg.getBoundingClientRect();
      const i = Math.min(n - 1, Math.max(0, Math.round(((e.clientX - r.left - kiri) / lebar) * (n - 1))));
      const h = data[i], px = x(i), py = y(nilai[i]);
      kursor.setAttribute('x1', px); kursor.setAttribute('x2', px);
      aktif.setAttribute('cx', px); aktif.setAttribute('cy', py);
      const agen = met.kunci === 'aksi' ? Object.entries(h.per_agen || {}).sort((a, b) => b[1] - a[1]).slice(0, 3)
        .map(([a, k]) => `<div class="lap-tip-agen"><i style="background:${esc(App.warnaAgen(a))}"></i>${esc(App.namaAgen(a))}<b>${k}</b></div>`).join('') : '';
      tip.innerHTML = `<div class="kecil redup">${tglPanjang(h.tanggal)}</div><b>${met.fmt(nilai[i])}</b>${agen}`;
      tip.style.left = `${Math.min(Math.max(px, 90), W - 90)}px`;
      tip.style.top = `${Math.max(py - 12, 10)}px`;
      wadah.classList.add('melayang');
    };
  }

  function donat(aksiAgen) {
    const isi = Object.entries(aksiAgen).sort((a, b) => b[1] - a[1]);
    const total = isi.reduce((s, [, n]) => s + n, 0);
    if (!total) return '<p class="kosong">Belum ada aktivitas agen.</p>';
    const R = 52, C = 2 * Math.PI * R;
    let geser = 0;
    const busur = isi.map(([a, n]) => {
      const pjg = (n / total) * C;
      const s = `<circle cx="70" cy="70" r="${R}" stroke="${esc(App.warnaAgen(a))}" stroke-dasharray="${Math.max(pjg - 2, 0.1).toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-geser).toFixed(2)}"><title>${esc(App.namaAgen(a))}: ${n}</title></circle>`;
      geser += pjg;
      return s;
    }).join('');
    return `<div class="lap-donat">
      <div class="lap-donat-gbr"><svg viewBox="0 0 140 140" aria-hidden="true"><circle cx="70" cy="70" r="${R}" class="lap-donat-dasar"/><g transform="rotate(-90 70 70)" fill="none" stroke-width="18">${busur}</g></svg>
        <div class="lap-donat-tengah"><b>${bulat(total)}</b><span>aksi</span></div></div>
      <ul class="lap-legenda">${isi.map(([a, n]) => { const pct = (n / total) * 100; const w = esc(App.warnaAgen(a)); return `<li>
        <span class="lap-legenda-nama"><i style="background:${w}"></i>${esc(App.namaAgen(a))}</span><b>${n}</b><small>${pct.toFixed(0)}%</small>
        <span class="lap-bar"><i style="width:${pct.toFixed(1)}%;background:${w}"></i></span></li>`; }).join('')}</ul></div>`;
  }

  const pilihanLaporan = { metrik: 'aksi', rentang: 14 };

  App.daftar('laporan', async (ctx) => {
    let ro = null;
    const muat = async () => {
      const L = await get('/api/laporan');
      if (!App.aktif(ctx)) return;
      const r = L.ringkasan;
      const mu = r.mata_uang;
      const tren = L.tren || [];
      const akhir14 = tren.slice(-14), akhir7 = tren.slice(-7), lalu7 = tren.slice(-14, -7);
      const fmtBiaya = (v) => uang(v, mu);
      const METRIK = {
        aksi: { kunci: 'aksi', label: 'Aktivitas agen', fmt: (v) => `${bulat(v)} aksi`, warna: ['#729bb1', '#234f75'] },
        biaya: { kunci: 'biaya', label: 'Biaya', fmt: fmtBiaya, warna: ['#a78bfa', '#7c4dff'], desimal: true, naikBaik: false },
        karakter: { kunci: 'karakter', label: 'Voice-over', fmt: (v) => `${bulat(v)} karakter`, warna: ['#60a5fa', '#3563e9'] },
        proyek_baru: { kunci: 'proyek_baru', label: 'Proyek baru', fmt: (v) => `${bulat(v)} proyek`, warna: ['#4ade80', '#1f9d61'] },
      };
      const kpi = (o) => {
        const dl = perubahan(jumlahkan(akhir7, o.kunci), jumlahkan(lalu7, o.kunci), o.naikBaik !== false);
        return `<div class="panel lap-kpi" style="--w:${o.warna}">
          <div class="lap-kpi-atas"><span class="lap-kpi-ikon">${App.ikon(o.ikon)}</span><span class="lap-delta ${dl.kelas}" title="7 hari terakhir dibanding 7 hari sebelumnya">${dl.teks}</span></div>
          <div class="redup kecil">${esc(o.judul)}</div><div class="lap-kpi-nilai">${o.nilai}</div><div class="kecil redup">${o.ket}</div>
          ${garisMini(akhir14.map((h) => h[o.kunci] || 0), o.warna, `lap-mini-${o.kunci}`)}</div>`;
      };
      const adaContoh = L.pemakaian.some((l) => l.contoh) || L.per_proyek.some((p) => p.contoh);
      const totalStatus = Object.values(L.status_proyek).reduce((s, n) => s + n, 0);
      const statusIsi = Object.entries(L.status_proyek).sort((a, b) => b[1] - a[1]);

      ctx.el.innerHTML = `${App.judul('laporan', 'Laporan')}<p class="sub">Pemakaian klip AI & suara, biaya, dan aktivitas agen. Semua tercatat di log agent.</p>
        ${adaContoh ? '<div class="peringatan">Sebagian baris berlabel <span class="badge contoh">data contoh</span> — berasal dari data awal atau mode demo, bukan tagihan nyata.</div>' : ''}
        <div class="grid k4 lap-kpi-grid">
          ${kpi({ kunci: 'biaya_nyata', ikon: 'laporan', judul: 'Biaya nyata', nilai: uang(r.biaya_nyata, mu), ket: 'dari penyedia sungguhan', warna: '#1f9d61', naikBaik: false })}
          ${kpi({ kunci: 'biaya_contoh', ikon: 'proyek', judul: 'Biaya data contoh', nilai: uang(r.biaya_contoh, mu), ket: 'mode demo / data awal', warna: '#7c4dff', naikBaik: false })}
          ${kpi({ kunci: 'detik_ai', ikon: 'bintang', judul: 'Detik klip AI', nilai: esc(r.detik_klip_ai), ket: `${esc(r.video_dengan_ai)} video berlabel AI`, warna: '#729bb1' })}
          ${kpi({ kunci: 'render', ikon: 'buat', judul: 'Video selesai', nilai: esc(r.video_selesai), ket: `${esc(r.karakter_suara)} karakter voice-over`, warna: '#234f75' })}
        </div>
        <div class="lap-baris">
          <div class="panel lap-tren">
            <div class="lap-tren-kepala">
              <div><h2>Tren</h2><div class="lap-tren-total"><b id="lap-total"></b><span id="lap-delta" class="lap-delta"></span></div><div class="kecil redup" id="lap-ket"></div></div>
              <div class="lap-kontrol">
                <div class="lap-seg" id="lap-metrik">${Object.entries(METRIK).map(([k, m]) => `<button type="button" data-v="${k}">${esc(m.label)}</button>`).join('')}</div>
                <div class="lap-seg" id="lap-rentang">${[7, 14, 30].map((n) => `<button type="button" data-v="${n}">${n}H</button>`).join('')}</div>
              </div>
            </div>
            <div class="lap-grafik" id="lap-grafik"></div>
          </div>
          <div class="panel lap-agen"><h2>Komposisi aktivitas agen</h2><p class="kecil redup">Jumlah aksi tiap agen di log.</p>${donat(L.aksi_agen)}</div>
        </div>
        <div class="panel"><h2>Anggaran per proyek</h2>${L.per_proyek.length ? `<div style="overflow-x:auto"><table>
          <thead><tr><th>Proyek</th><th>Status</th><th class="angka">Anggaran</th><th>Terpakai</th><th class="angka">Klip diterima</th><th class="angka">Klip ditolak</th><th class="angka">Kembali ke slideshow</th><th>Catatan</th></tr></thead>
          <tbody>${L.per_proyek.map((p) => {
            const pct = p.anggaran ? Math.min((p.terpakai / p.anggaran) * 100, 100) : 0;
            const tingkat = p.dihentikan_anggaran || pct >= 100 ? 'habis' : pct >= 70 ? 'waspada' : 'aman';
            return `<tr><td><a href="#/proyek/${esc(p.id)}">${esc(p.judul)}</a> ${badgeContoh(p.contoh)}</td><td>${badgeStatus(p.status)}</td>
            <td class="angka">${p.anggaran == null ? '-' : uang(p.anggaran, mu)}</td>
            <td class="lap-pakai"><span class="angka">${uang(p.terpakai, mu)}</span>${p.anggaran ? `<span class="lap-anggaran ${tingkat}" title="${pct.toFixed(1)}% dari anggaran"><i style="width:${Math.max(pct, 1.5).toFixed(1)}%"></i></span><small class="redup">${pct.toFixed(pct < 10 ? 1 : 0)}% anggaran</small>` : ''}</td>
            <td class="angka">${esc(p.klip_diterima)}</td><td class="angka">${esc(p.klip_ditolak)}</td><td class="angka">${esc(p.kembali_slideshow)}</td>
            <td>${p.dihentikan_anggaran ? '<span class="badge st-gagal">dihentikan: anggaran</span>' : ''}</td></tr>`;
          }).join('')}</tbody></table></div>` : '<p class="kosong">Belum ada pemakaian.</p>'}</div>
        <div class="grid k2">
          <div class="panel"><h2>Pemakaian (klip AI & suara)</h2>${L.pemakaian.length ? `<div style="overflow-x:auto;max-height:420px"><table>
            <thead><tr><th>Waktu</th><th>Agen</th><th>Aksi</th><th>Detail</th><th class="angka">Jumlah</th><th class="angka">Biaya</th></tr></thead>
            <tbody>${L.pemakaian.map((l) => `<tr><td class="kecil">${esc(App.waktu(l.dibuat))}</td><td>${esc(App.namaAgen(l.agen))}</td><td>${esc(l.aksi)} ${badgeContoh(l.contoh)}</td>
              <td class="kecil">${esc(l.detail)}</td><td class="angka">${l.jumlah ? `${esc(l.jumlah)} ${esc(l.satuan || '')}` : ''}</td><td class="angka">${uang(l.biaya, l.mata_uang)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="kosong">Belum ada.</p>'}</div>
          <div class="panel"><h2>Aktivitas</h2>
            <h3>Status proyek</h3>
            ${totalStatus ? `<div class="lap-status-bar">${statusIsi.map(([s, n], i) => `<i style="flex:${n};background:${PALET[i % PALET.length]}" title="${esc(s)}: ${n}"></i>`).join('')}</div>
            <ul class="lap-status">${statusIsi.map(([s, n], i) => `<li><i style="background:${PALET[i % PALET.length]}"></i>${badgeStatus(s)}<b>${esc(n)}</b></li>`).join('')}</ul>` : '<p class="redup">-</p>'}
            <details><summary>Log agent terbaru (${L.log.length})</summary><div class="feed">${L.log.map((l) => `<div class="item"><span class="redup">${esc(App.waktu(l.dibuat))}</span> <b>${esc(App.namaAgen(l.agen))}</b> · ${esc(l.aksi)} ${badgeContoh(l.contoh)}<div class="kecil">${esc(l.detail)}</div></div>`).join('')}</div></details>
          </div></div>`;

      const wadah = $('#lap-grafik');
      const perbarui = () => {
        const met = METRIK[pilihanLaporan.metrik], n = pilihanLaporan.rentang;
        const data = tren.slice(-n), sebelum = tren.slice(-2 * n, -n);
        const total = jumlahkan(data, met.kunci);
        const dl = perubahan(total, jumlahkan(sebelum, met.kunci), met.naikBaik !== false);
        $('#lap-total').textContent = met.fmt(total).replace(/&amp;/g, '&');
        const delta = $('#lap-delta');
        delta.className = `lap-delta ${dl.kelas}`; delta.textContent = dl.teks;
        $('#lap-ket').textContent = `${met.label}, ${n} hari terakhir · dibanding ${n} hari sebelumnya`;
        ctx.el.querySelectorAll('#lap-metrik button').forEach((b) => b.classList.toggle('aktif', b.dataset.v === pilihanLaporan.metrik));
        ctx.el.querySelectorAll('#lap-rentang button').forEach((b) => b.classList.toggle('aktif', Number(b.dataset.v) === n));
        gambarTren(wadah, data, met);
      };
      ctx.el.querySelectorAll('#lap-metrik button').forEach((b) => b.addEventListener('click', () => { pilihanLaporan.metrik = b.dataset.v; perbarui(); }));
      ctx.el.querySelectorAll('#lap-rentang button').forEach((b) => b.addEventListener('click', () => { pilihanLaporan.rentang = Number(b.dataset.v); perbarui(); }));
      perbarui();

      if (ro) ro.disconnect();
      if (window.ResizeObserver) {
        let lebarLalu = wadah.clientWidth;
        ro = new ResizeObserver(() => { if (wadah.clientWidth !== lebarLalu) { lebarLalu = wadah.clientWidth; gambarTren(wadah, tren.slice(-pilihanLaporan.rentang), METRIK[pilihanLaporan.metrik]); } });
        ro.observe(wadah);
      }
    };
    await muat();
    ctx.onEvent = (evs) => { if (App.adaEvent(evs, 'log')) muat().catch(() => {}); };
    ctx.lepas = () => { if (ro) ro.disconnect(); };
  });

  // ---------- Agen ----------
  const RUANG_AGEN = { koordinasi: '🧭 Koordinasi', 'studio-kreasi': '🎬 Studio Kreasi', 'ruang-suara': '🎙️ Ruang Suara', 'ruang-edit': '✂️ Ruang Edit', 'meja-naskah': '✍️ Meja Naskah', 'ruang-mutu': '🛡️ Ruang Mutu', 'ruang-rapat': '👥 Ruang Rapat' };
  const TUGAS_AGEN = { 'kak-alur': 'Bagi tugas', 'mas-kreasi': 'Pilih momen', 'mbak-suara': 'Subtitle', 'kak-potong': 'Potong 9:16', 'mbak-kata': 'Caption', 'pak-nilai': 'Cek mutu' };
  const STATUS_AGEN = { bekerja: 'Bekerja', menunggu: 'Menunggu Anda', rapat: 'Rapat', santai: 'Siaga' };
  const kepalaAlur = '<img class="agen-alur-titik" src="/kepala-alur.svg" width="44" height="44" alt="">';

  App.daftar('agen', async (ctx) => {
    const gambar = () => {
      const st = (window.KantorVirtual && KantorVirtual.status()) || {};
      const terbuka = new Set(Array.from(ctx.el.querySelectorAll('.agen-card details[open]'), (d) => `${d.dataset.agen}:${d.dataset.bagian}`));
      const jumlahTools = App.agen.reduce((jumlah, a) => jumlah + a.tools.length, 0);
      const sibuk = App.agen.filter((a) => st[a.id] && ['bekerja', 'rapat'].includes(st[a.id].status)).length;
      ctx.el.innerHTML = `<section class="agen-halaman">
        <header class="agen-hero">
          <div class="agen-hero-copy">
            <span class="agen-eyebrow"><i></i> KLIPORA <b>/</b> AI VIRTUAL OFFICE</span>
            ${App.judul('agen', 'Kenali tim agen')}
            <p>Enam spesialis AI bekerja bersama di setiap klip, mulai dari memilih momen terbaik, menyelaraskan subtitle, memotong ke 9:16, sampai memeriksa mutu dan etika. Anda tetap memberi persetujuan akhir.</p>
          </div>
          <div class="agen-ring" aria-hidden="true">${App.agen.map((a, i) => `<img src="/kepala-alur.svg" width="40" height="40" alt="" style="--agen-warna:${esc(a.warna)};--i:${i}">`).join('')}<span>✦</span></div>
          <div class="agen-hero-stats">
            <div><b>${App.agen.length}</b><span>agen spesialis</span></div>
            <i></i>
            <div><b>${jumlahTools}</b><span>tools kerja</span></div>
            <i></i>
            <div><b>${sibuk}</b><span>sedang bekerja</span></div>
          </div>
        </header>

        <div class="agen-section-head"><div><span class="agen-eyebrow">ALUR KERJA TIAP KLIP</span><h2>Dari video panjang ke klip siap unggah</h2></div></div>
        <ol class="agen-alur">${App.agen.map((a) => {
          const s = st[a.id];
          const aktif = s && ['bekerja', 'rapat'].includes(s.status);
          return `<li class="${aktif ? 'aktif' : ''}" style="--agen-warna:${esc(a.warna)}">${kepalaAlur}<b>${esc(a.nama)}</b><small>${esc(TUGAS_AGEN[a.id] || a.jabatan)}</small></li>`;
        }).join('')}<li>${kepalaAlur}<b>Anda</b><small>Setujui & unduh</small></li></ol>

        <div class="agen-section-head"><div><span class="agen-eyebrow">ORANG-ORANG DI BALIK KLIP</span><h2>Tim produksi</h2></div><span class="agen-live"><i></i>Status langsung</span></div>
        <div class="agen-grid">${App.agen.map((a, i) => {
          const s = st[a.id];
          const kode = (s && s.status) || 'santai';
          const warna = esc(a.warna);
          const ruang = RUANG_AGEN[(s && s.ruang) || a.ruang] || RUANG_AGEN[a.ruang] || '';
          const detail = (bagian, ikon, judul, jumlah, isi) => `<details class="agen-detail" data-agen="${esc(a.id)}" data-bagian="${bagian}" ${terbuka.has(`${a.id}:${bagian}`) ? 'open' : ''}>
            <summary><span><em aria-hidden="true">${ikon}</em>${judul}</span><small>${jumlah}</small><i aria-hidden="true"></i></summary><div class="agen-detail-body">${isi}</div></details>`;
          const namaTool = (t) => t.nama.replace(/\(.*$/, '');
          return `<article class="agen-card agen-st-${esc(kode)}" style="--agen-warna:${warna}">
            <div class="agen-card-glow" aria-hidden="true"></div>
            <div class="agen-card-top">
              <span class="agen-avatar" aria-hidden="true"><img src="/kepala-alur.svg" width="54" height="54" alt=""><i></i></span>
              <div class="agen-card-nama"><h3>${esc(a.nama)}</h3><small>${esc(a.jabatan)}</small></div>
              <span class="agen-langkah">Langkah<b>${String(i + 1).padStart(2, '0')}</b></span>
            </div>
            <div class="agen-meta"><span class="agen-ruang">${esc(ruang)}</span><span class="agen-status agen-status-${esc(kode)}"><i></i>${esc(STATUS_AGEN[kode] || kode)}</span></div>
            ${s && s.bubble ? `<div class="agen-bubble"><i>“</i><span>${esc(s.bubble)}</span></div>` : ''}
            <p class="agen-peran">${esc(a.peran)}</p>
            <div class="agen-goal"><span>🎯 Target</span><p>${esc(a.goal)}</p></div>
            <div class="agen-chip-tools">${a.tools.slice(0, 3).map((t) => `<code title="${esc(t.fungsi)}">${esc(namaTool(t))}</code>`).join('')}${a.tools.length > 3 ? `<code class="lagi">+${a.tools.length - 3}</code>` : ''}</div>
            <div class="agen-details">
              ${detail('instruksi', '📋', 'Panduan kerja', `${a.instruksi.length} poin`, `<b class="agen-detail-label">Yang dikerjakan</b><ul>${a.instruksi.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><b class="agen-detail-label agen-larangan-label">Batasan</b><ul class="agen-larangan">${a.larangan.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`)}
              ${detail('tools', '🛠️', 'Tools', `${a.tools.length} tools`, `<ul class="agen-tools">${a.tools.map((t) => `<li><code>${esc(t.nama)}</code><span>${esc(t.fungsi)}</span></li>`).join('')}</ul>`)}
              ${detail('memori', '🧠', 'Memori bersama', `${a.memori.baca.length + a.memori.tulis.length} catatan`, `<div class="agen-memori"><div><b>MEMBACA</b><p>${a.memori.baca.map(esc).join('<span> · </span>')}</p></div><div><b>MENULIS</b><p>${a.memori.tulis.map(esc).join('<span> · </span>')}</p></div></div>`)}
            </div>
          </article>`;
        }).join('')}</div>
        <div class="agen-cta"><div><b>Lihat mereka bekerja secara langsung</b><span>Masuk ke kantor virtual 3D dan ikuti setiap agen saat klip Anda diproses.</span></div><a class="tombol utama" href="#/kantor">Masuk Kantor Virtual →</a></div>
      </section>`;
    };
    if (!Object.keys((window.KantorVirtual && KantorVirtual.status()) || {}).length) {
      try {
        const k = await get('/api/kantor');
        for (const s of k.agen) KantorVirtual.agen(s);
      } catch (_) { /* abaikan */ }
    }
    if (!App.aktif(ctx)) return;
    gambar();
    ctx.onEvent = (evs) => { if (App.adaEvent(evs, 'agen')) gambar(); };
  });

  // ---------- Pengaturan ----------
  const ATUR_TEMA = [['terang', 'Terang', '☀️'], ['gelap', 'Gelap', '🌙'], ['sistem', 'Ikuti perangkat', '💻']];

  const inisialNama = (n) => String(n || '?').split(/\s+/).filter(Boolean).map((k) => k[0]).join('').slice(0, 2).toUpperCase();
  const tglGabung = (t) => { try { return new Date(t).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (_) { return ''; } };
  const kepala = (ikon, judul, ket, ekstra = '') => `<header class="atur-kepala"><span class="atur-ikon">${ikon}</span><div><h2>${judul}</h2><p>${ket}</p></div>${ekstra}</header>`;

  function bagianProfil(u) {
    if (!u || u.tamu) {
      return `<section class="panel atur-bagian" id="atur-profil">${kepala(App.ikon('orang'), 'Profil', 'Mode tanpa login sedang aktif, jadi tidak ada akun yang bisa diubah.')}</section>`;
    }
    const hari = hariBergabung(u.dibuat);
    const stat = (kunci, ikon, warna, label) => `<div class="profil-stat profil-stat-${warna}"><span>${App.ikon(ikon)}</span><div><b data-stat="${kunci}">—</b><small>${label}</small></div></div>`;
    const labelIkon = (ikon, judul, ket) => `<div class="atur-label profil-label"><span class="profil-label-ikon">${App.ikon(ikon)}</span><div><b>${judul}</b><small>${ket}</small></div></div>`;
    const sandi = (nama, ph, ac) => `<label class="profil-input">${App.ikon('kunci')}<input type="password" name="${nama}" placeholder="${ph}" autocomplete="${ac}" aria-label="${ph}"><button type="button" class="profil-mata" data-mata aria-label="Tampilkan kata sandi">${App.ikon('mata')}</button></label>`;
    return `<section class="panel atur-bagian atur-profil" id="atur-profil">
      ${kepala(App.ikon('orang'), 'Profil', 'Nama ini dipakai agen saat menyapa Anda di kantor virtual.')}
      <div class="profil-hero">
        <div class="profil-sampul" aria-hidden="true"><i></i><i></i><i></i><span>${App.ikon('potong')}</span></div>
        <div class="profil-identitas">
          <span class="profil-avatar-cincin"><span class="atur-avatar" id="atur-avatar">${esc(inisialNama(u.nama))}</span><i title="Akun aktif"></i></span>
          <div class="profil-nama">
            <div class="profil-nama-atas"><b id="atur-nama-tampil">${esc(u.nama)}</b><span class="profil-lencana">${App.ikon('centang')}Akun aktif</span></div>
            <span class="profil-surel">${App.ikon('surel')}${esc(u.email)}</span>
            ${u.dibuat ? `<small class="profil-gabung">${App.ikon('jam')}Bergabung sejak ${esc(tglGabung(u.dibuat))}</small>` : ''}
          </div>
          <button type="button" class="kecil profil-keluar" data-keluar-atur>${App.ikon('kembali')}Keluar</button>
        </div>
        <div class="profil-statistik">
          ${stat('proyek', 'proyek', 'utama', 'Proyek di studio')}
          ${stat('siap', 'unduh', 'hijau', 'Video siap unduh')}
          ${stat('jalan', 'jam', 'biru', 'Sedang berjalan')}
          <div class="profil-stat profil-stat-kuning"><span>${App.ikon('bintang')}</span><div><b>${hari === null ? '—' : hari}</b><small>Hari bergabung</small></div></div>
        </div>
      </div>
      <form id="form-nama" class="atur-baris" novalidate>
        ${labelIkon('orang', 'Nama tampilan', 'Dipakai agen untuk menyapa Anda')}
        <div>
          <div class="atur-sebaris"><label class="profil-input">${App.ikon('orang')}<input type="text" name="nama" maxlength="60" value="${esc(u.nama)}" autocomplete="name" aria-label="Nama tampilan"><em class="profil-hitung" id="profil-hitung">${String(u.nama || '').length}/60</em></label><button type="submit" class="utama">${App.ikon('centang')}Simpan nama</button></div>
        </div>
      </form>
      <div class="atur-baris">
        ${labelIkon('surel', 'Email', 'Dipakai untuk masuk ke akun')}
        <div><label class="profil-input profil-input-kunci">${App.ikon('surel')}<input type="email" value="${esc(u.email)}" disabled aria-label="Email"><span class="profil-tag">${App.ikon('kunci')}Terkunci</span></label></div>
      </div>
      <form id="form-sandi" class="atur-baris" novalidate>
        ${labelIkon('kunci', 'Ganti kata sandi', 'Min. 8 karakter, huruf &amp; angka. Perangkat lain otomatis keluar.')}
        <div class="profil-sandi-kotak">
          <div class="atur-sandi">
            ${sandi('sandi_lama', 'Kata sandi saat ini', 'current-password')}
            ${sandi('sandi_baru', 'Kata sandi baru', 'new-password')}
            ${sandi('ulang', 'Ulangi kata sandi baru', 'new-password')}
          </div>
          <div class="profil-kekuatan" data-n="-1" aria-live="polite"><div><i></i><i></i><i></i><i></i></div><span>Ketik kata sandi baru untuk melihat kekuatannya.</span></div>
          <div class="profil-sandi-aksi"><small>${App.ikon('centang')}Kata sandi disimpan terenkripsi</small><button type="submit">${App.ikon('kunci')}Ganti kata sandi</button></div>
        </div>
      </form>
    </section>`;
  }

  const hariBergabung = (t) => {
    const ms = Date.now() - new Date(t).getTime();
    return t && Number.isFinite(ms) ? Math.max(1, Math.ceil(ms / 86400000)) : null;
  };
  const kekuatanSandi = (s) => {
    let n = 0;
    if (s.length >= 8) n++;
    if (/[a-z]/.test(s) && /[A-Z]/.test(s)) n++;
    if (/\d/.test(s) && /[a-zA-Z]/.test(s)) n++;
    if (/[^a-zA-Z0-9]/.test(s) || s.length >= 12) n++;
    return n;
  };
  const LABEL_KEKUATAN = ['Terlalu lemah', 'Lemah', 'Cukup', 'Kuat', 'Sangat kuat'];

  function bagianTampilan() {
    const t = App.pilihanTema();
    return `<section class="panel atur-bagian" id="atur-tampilan">
      ${kepala('🎨', 'Tampilan', 'Pilih tema yang nyaman untuk mata Anda.')}
      <div class="atur-tema" role="radiogroup" data-grup="tema">${ATUR_TEMA.map(([v, n, ik]) => `<button type="button" role="radio" data-v="${v}" class="${v === t ? 'dipilih' : ''}" aria-checked="${v === t}">
        <span class="atur-tema-contoh tema-${v}" aria-hidden="true"><i></i><u></u><u></u><em></em></span><b>${ik} ${n}</b></button>`).join('')}</div>
    </section>`;
  }

  function bagianEtika() {
    return `<section class="panel atur-bagian" id="atur-etika">
      ${kepala('🛡️', 'Privasi & etika', 'Aturan yang dijaga tim agen untuk setiap klip.', '<a class="kecil" href="#/agen">Lihat Teguh Wibowo →</a>')}
      <ul class="atur-etika">
        <li><span>🎬</span><div><b>Hanya video milik Anda</b><small>Atau yang sudah diizinkan pemiliknya. Izin dicek sebelum klip dibuat.</small></div></li>
        <li><span>✅</span><div><b>Anda yang memutuskan</b><small>Unduhan terbuka setelah Anda menyetujui hasil. Tidak ada posting otomatis.</small></div></li>
        <li><span>💬</span><div><b>Caption jujur</b><small>Tanpa klaim di luar isi video. Sumber YouTube selalu dicantumkan.</small></div></li>
        <li><span>🚫</span><div><b>Tanpa deepfake</b><small>Tidak ada peniruan wajah atau suara orang nyata. Klip generatif berlabel AI.</small></div></li>
      </ul>
    </section>`;
  }

  App.daftar('pengaturan', async (ctx) => {
    const c = await get('/api/config');
    if (!App.aktif(ctx)) return;
    App.config = c;
    const u = App.pengguna;
    const NAV = [['atur-profil', 'Profil', App.ikon('orang')], ['atur-tampilan', 'Tampilan', '🎨'], ['atur-etika', 'Privasi & etika', '🛡️']];
    ctx.el.innerHTML = `${App.judul('pengaturan', 'Pengaturan')}<p class="sub">Atur akun dan tampilan Klipora sesuai cara kerja Anda.</p>
      <div class="atur">
        <nav class="atur-nav" aria-label="Bagian pengaturan">${NAV.map(([id, n, ik], i) => `<a href="#${id}" data-ke="${id}" class="${i ? '' : 'aktif'}"><span>${ik}</span>${n}</a>`).join('')}</nav>
        <div class="atur-isi">${bagianProfil(u)}${bagianTampilan()}${bagianEtika()}</div>
      </div>`;
    const el = ctx.el;

    // Navigasi samping: gulir ke bagian tanpa mengubah hash rute.
    const tandaiNav = (id) => $$('[data-ke]', el).forEach((a) => a.classList.toggle('aktif', a.dataset.ke === id));
    let kunciNav = 0;
    $$('[data-ke]', el).forEach((a) => {
      a.onclick = (e) => {
        e.preventDefault();
        tandaiNav(a.dataset.ke);
        kunciNav = Date.now() + 1000;
        $(`#${a.dataset.ke}`, el).scrollIntoView({ behavior: 'smooth', block: 'start' });
      };
    });
    // Bagian aktif = bagian terakhir yang judulnya sudah melewati sepertiga atas layar; di dasar halaman, bagian terakhir.
    const bagian = $$('.atur-bagian', el);
    const saatGulir = () => {
      if (Date.now() < kunciNav) { kunciNav = Date.now() + 150; return; }
      if (!document.contains(el) || !bagian.length) return;
      const diDasar = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      const kini = diDasar ? bagian[bagian.length - 1] : bagian.filter((s) => s.getBoundingClientRect().top <= window.innerHeight / 3).pop() || bagian[0];
      tandaiNav(kini.id);
    };
    window.addEventListener('scroll', saatGulir, { passive: true });
    ctx.lepas = () => window.removeEventListener('scroll', saatGulir);

    const pilihDi = (grup, v) => $$(`[data-grup="${grup}"] > [data-v]`, el).forEach((b) => {
      const on = b.dataset.v === String(v);
      b.classList.toggle('dipilih', on);
      b.setAttribute('aria-checked', String(on));
    });
    // Tema
    $$('[data-grup="tema"] > [data-v]', el).forEach((b) => {
      b.onclick = () => { App.aturTema(b.dataset.v); pilihDi('tema', b.dataset.v); };
    });

    // Akun
    if (!u || u.tamu) return;
    $('[data-keluar-atur]', el).onclick = () => App.keluar();
    get('/api/proyek').then((daftar) => {
      if (!App.aktif(ctx) || !Array.isArray(daftar)) return;
      const isi = { proyek: daftar.length, siap: daftar.filter((p) => p.status === 'disetujui').length, jalan: daftar.filter((p) => !['disetujui', 'gagal'].includes(p.status)).length };
      for (const [k, v] of Object.entries(isi)) { const b = $(`[data-stat="${k}"]`, el); if (b) b.textContent = v; }
    }).catch(() => {});
    $$('[data-mata]', el).forEach((b) => {
      b.onclick = () => {
        const inp = b.parentElement.querySelector('input');
        const lihat = inp.type === 'password';
        inp.type = lihat ? 'text' : 'password';
        b.innerHTML = App.ikon(lihat ? 'mata-tutup' : 'mata');
        b.setAttribute('aria-label', lihat ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi');
      };
    });
    const fNama = $('#form-nama', el);
    const hitung = $('#profil-hitung', el);
    fNama.nama.oninput = () => { hitung.textContent = `${fNama.nama.value.length}/60`; };
    fNama.onsubmit = async (e) => {
      e.preventDefault();
      const nama = fNama.nama.value.trim().replace(/\s+/g, ' ');
      if (nama.length < 2) { App.toast('Nama minimal 2 karakter.', true); return; }
      const r = await App.sibuk(fNama.querySelector('[type=submit]'), () => App.api('PATCH', '/api/auth/profil', { nama }));
      if (!r) return;
      App.pengguna = { ...App.pengguna, ...r.pengguna };
      App.renderPengguna();
      fNama.nama.value = r.pengguna.nama;
      $('#atur-nama-tampil', el).textContent = r.pengguna.nama;
      $('#atur-avatar', el).textContent = inisialNama(r.pengguna.nama);
      App.toast('Nama berhasil diperbarui.');
    };
    const fSandi = $('#form-sandi', el);
    const meter = $('.profil-kekuatan', el);
    const perbaruiMeter = () => {
      const v = fSandi.sandi_baru.value;
      const n = v ? kekuatanSandi(v) : -1;
      meter.dataset.n = n;
      meter.querySelector('span').textContent = n < 0 ? 'Ketik kata sandi baru untuk melihat kekuatannya.' : `Kekuatan: ${LABEL_KEKUATAN[n]}`;
    };
    fSandi.sandi_baru.oninput = perbaruiMeter;
    fSandi.onsubmit = async (e) => {
      e.preventDefault();
      const lama = fSandi.sandi_lama.value;
      const baru = fSandi.sandi_baru.value;
      if (!lama || !baru) { App.toast('Isi kata sandi saat ini dan kata sandi baru.', true); return; }
      if (baru !== fSandi.ulang.value) { App.toast('Ulangi kata sandi baru dengan benar.', true); return; }
      const r = await App.sibuk(fSandi.querySelector('[type=submit]'), () => App.post('/api/auth/sandi', { sandi_lama: lama, sandi_baru: baru }));
      if (!r) return;
      fSandi.reset();
      perbaruiMeter();
      App.toast('Kata sandi berhasil diganti.');
    };
  });
})();
