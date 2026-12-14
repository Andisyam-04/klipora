/* Halaman Merek Toko: logo/watermark, warna khas, font — dengan pratinjau 9:16 langsung. */
(function () {
  'use strict';
  const { $, $$, esc, get, api } = App;

  const PRESET = ['#9B1C31', '#E76F51', '#F4A261', '#E9C46A', '#2A9D8F', '#06A77D', '#457B9D', '#1D3557', '#6D597A', '#2B2D42'];
  const POSISI = { 'kiri-bawah': 'Kiri', 'tengah-bawah': 'Tengah', 'kanan-bawah': 'Kanan' };
  const UKURAN = { kecil: ['Kecil', 12], sedang: ['Sedang', 16], besar: ['Besar', 20] };
  const FONT = {
    poppins: ['Poppins', '"Poppins"'], anton: ['Anton', '"Anton"'], dmserif: ['DM Serif Display', '"DM Serif Display"'],
    pacifico: ['Pacifico', '"Pacifico"'], righteous: ['Righteous', '"Righteous"'],
  };
  const AKSEN_BAWAAN = '#F4A261';
  const LATAR_BAWAAN = ['#E63946', '#F77F00'];

  // Sama dengan palet() di src/merek.js agar pratinjau = hasil render.
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const hex = (a) => '#' + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();
  const campur = (h, ke, t) => { const a = rgb(h); const b = rgb(ke); return hex(a.map((v, i) => v + (b[i] - v) * t)); };
  const terang = (h) => {
    const [r, g, b] = rgb(h).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  function palet(w) {
    if (!/^#[0-9a-f]{6}$/i.test(w || '')) return null;
    const h = w.toUpperCase();
    const L = terang(h);
    return {
      utama: h, teks: L < 0.18 ? campur(h, '#FFFFFF', 0.55) : L < 0.45 ? campur(h, '#FFFFFF', 0.3) : h, kotak: h, teksKotak: L > 0.4 ? '#1B1B1B' : '#FFFFFF',
      latar: [campur(h, '#000000', L > 0.4 ? 0.5 : 0.15), campur(h, '#000000', 0.7)], aksen: campur(h, '#FFFFFF', L > 0.4 ? 0.15 : 0.6),
    };
  }
  App.paletMerek = palet;
  const fontCss = (id) => `${(FONT[id] || FONT.poppins)[1]}, "Poppins", sans-serif`;
  const fontNama = (id) => (FONT[id] || FONT.poppins)[0];

  /** Kotak pilihan "Pakai merek toko" untuk Buat Video, Template, dan Potong Klip. */
  App.merekDisembunyikan = true;
  App.kotakMerek = (m, pakai) => {
    // Fitur Merek Toko disembunyikan dari aplikasi.
    if (!m || App.merekDisembunyikan) return '';
    if (!m.aktif || !m.terisi) {
      return `<div class="merek-pakai merek-pakai-kosong"><span class="mp-logo">🏷️</span><span class="mp-teks"><b>Merek toko belum diatur</b>
        <small>Pasang logo, warna khas & font agar semua video tampil seragam.</small></span><a href="#/merek" class="tombol kecil">Atur merek</a></div>`;
    }
    const info = [
      m.tampil_nama && m.nama_toko ? esc(m.nama_toko) : '',
      m.warna ? `<i class="mp-warna" style="background:${esc(m.warna)}"></i>${esc(m.warna)}` : '',
      `<span style="font-family:${esc(fontCss(m.font))}">${esc(fontNama(m.font))}</span>`,
    ].filter(Boolean).join(' · ');
    return `<div class="merek-pakai"><label class="mp-label"><input type="checkbox" id="pakai-merek" ${pakai ? 'checked' : ''}>
      <span class="mp-logo">${m.logo_url ? `<img src="${esc(m.logo_url)}" alt="Logo toko">` : '🏷️'}</span>
      <span class="mp-teks"><b>Pakai merek toko</b><small>${info}</small></span></label>
      <a href="#/merek" class="tombol kecil">Ubah</a></div>`;
  };

  // ---------- pratinjau 9:16 ----------
  function pratinjau(S, mode) {
    const p = palet(S.warna);
    const f = fontCss(S.font);
    const lebar = (UKURAN[S.ukuran] || UKURAN.sedang)[1];
    const nama = S.tampil_nama && S.nama_toko ? `<span class="hp-nama" style="font-family:${esc(f)}">${esc(S.nama_toko)}</span>` : '';
    const logo = S.logo_url ? `<img class="hp-logo" src="${esc(S.logo_url)}" alt="" style="max-width:${lebar}cqw;max-height:${lebar}cqw">` : '';
    const merek = S.aktif && (logo || nama) ? `<div class="hp-merek pos-${esc(S.posisi)}" style="opacity:${esc(S.opasitas)}">${logo}${nama}</div>` : '';
    if (mode === 'template') {
      const [c0, c1] = p ? p.latar : LATAR_BAWAAN;
      const aksen = p ? p.aksen : '#FFFFFF';
      return `<div class="hp-layar hp-template" style="background:linear-gradient(160deg,${c0},${c1})">
        <div class="hp-bingkai"></div>
        <div class="hp-kartu" style="font-family:${esc(f)}"><span style="color:${aksen};font-size:8.9cqw">DISKON</span><span style="font-size:23.6cqw;line-height:1">15%</span><span style="font-size:6cqw;color:${aksen}">Kopi Susu Gula Aren</span></div>
        <div class="hp-bawah hp-bawah-tpl">${merek}</div><div class="hp-bilah"></div></div>`;
    }
    const aksen = p || { teks: AKSEN_BAWAAN, kotak: AKSEN_BAWAAN, teksKotak: '#1B1B1B' };
    // Mode "Intro & outro": animasi CSS 6 detik yang meniru render (intro 0–1,5 dtk, outro 4,2–6 dtk).
    let efek = '';
    let kelas = '';
    if (mode === 'efek' && S.aktif && (logo || nama)) {
      const intro = S.intro !== false;
      const outro = S.outro !== false;
      const adaNama = !!nama;
      const xc = S.posisi === 'kiri-bawah' ? 3.9 + lebar / 2 : S.posisi === 'tengah-bawah' ? 50 : 100 - 3.9 - lebar / 2;
      const yc = 177.8 - 3.9 - (adaNama ? 5.1 : 0) - lebar / 2;
      const gaya = `--tx:${(xc - 50).toFixed(1)}cqw;--ty:${(yc - 74.7).toFixed(1)}cqw;--s:${(lebar / 40).toFixed(3)};--op:${esc(S.opasitas)}`;
      const besar = (cls) => `${S.logo_url ? `<img class="hp-logo-besar" src="${esc(S.logo_url)}" alt="">` : ''}${adaNama ? `<span class="hp-nama-besar ${cls}" style="font-family:${esc(f)}">${esc(S.nama_toko)}</span>` : ''}`;
      efek = `<div class="hp-tint"></div>
        ${intro ? `<div class="hp-ib ${S.logo_url ? '' : 'tanpa-logo'}" style="${gaya}">${besar('in')}</div>` : ''}
        ${outro ? `<div class="hp-ob">${besar('on')}</div>` : ''}`;
      kelas = ` hp-efek wm-${intro ? 'i' : ''}${outro ? 'o' : ''}`;
    }
    return `<div class="hp-layar hp-foto${kelas}">
      <div class="hp-blur" style="background-image:url(/contoh/kue/kue_1.jpg)"></div><img class="hp-produk" src="/contoh/kue/kue_1.jpg" alt="">
      ${efek}
      <div class="hp-hook" style="font-family:${esc(f)}"><span>Klepon lembut,</span><span>isi gula merah</span></div>
      <div class="hp-tengah" style="font-family:${esc(f)}"><span class="hp-harga" style="color:${aksen.teks}">Rp20.000</span>
        <span class="hp-cta" style="background:${aksen.kotak};color:${aksen.teksKotak}">Pesan via WA</span></div>
      <div class="hp-bawah"><span class="hp-sub">Dibuat setiap pagi</span>${merek}</div>
      <span class="hp-label">DATA CONTOH</span></div>`;
  }

  App.daftar('merek', async (ctx) => {
    const awal = await get('/api/merek');
    if (!App.aktif(ctx)) return;
    const S = { ...awal };
    const fonts = awal.font_tersedia || [];
    let mode = 'foto';

    ctx.el.innerHTML = `<div class="merek-kepala"><div>${App.judul('merek', 'Merek Toko')}
        <p class="sub">Logo, warna khas, dan font toko Anda dipasang otomatis di setiap video baru — slideshow foto, template, maupun potong klip.</p></div></div>
      <div class="merek-tata">
        <form class="merek-form" id="form-merek" novalidate>
          <div class="panel merek-saklar-panel">
            <label class="merek-saklar"><input type="checkbox" id="m-aktif" ${S.aktif ? 'checked' : ''}><span class="saklar" aria-hidden="true"></span>
              <span><b>Pasang merek di video baru</b><small>Bisa dimatikan per video saat membuat proyek.</small></span></label>
          </div>

          <div class="panel"><div class="merek-judul"><span class="nomor">1</span><div><h2>Logo / watermark</h2><p class="kecil redup">PNG transparan paling rapi. Maks 5 MB, diperkecil otomatis.</p></div></div>
            <div class="merek-logo-baris">
              <div class="merek-logo-kotak" id="m-logo-kotak"></div>
              <div class="merek-logo-aksi">
                <label class="centang kecil"><input type="checkbox" id="m-izin-logo"> <span>Logo ini milik toko saya atau saya berhak memakainya. <span style="color:var(--merah)">*</span></span></label>
                <div class="baris"><label class="tombol" id="m-unggah-label"><svg class="ik"><use href="#i-plus"/></svg><span id="m-unggah-teks">Unggah logo</span><input type="file" id="m-logo" accept="image/png,image/jpeg,image/webp" hidden></label>
                  <button type="button" class="bahaya kecil" id="m-hapus-logo">Hapus logo</button></div>
              </div>
            </div>
          </div>

          <div class="panel"><div class="merek-judul"><span class="nomor">2</span><div><h2>Nama toko</h2><p class="kecil redup">Tampil kecil di bawah logo sebagai watermark teks.</p></div></div>
            <label class="isian"><span>Nama toko / merek</span><input type="text" id="m-nama" maxlength="40" placeholder="mis. Klepon Bu Sari" value="${esc(S.nama_toko)}"></label>
            <label class="centang"><input type="checkbox" id="m-tampil-nama" ${S.tampil_nama ? 'checked' : ''}> <span>Tampilkan nama toko di video</span></label>
          </div>

          <div class="panel"><div class="merek-judul"><span class="nomor">3</span><div><h2>Warna khas</h2><p class="kecil redup">Dipakai untuk harga, tombol ajakan, dan latar video template. Warna teks disesuaikan otomatis agar tetap terbaca.</p></div></div>
            <div class="merek-swatch-daftar" id="m-swatch">
              <button type="button" class="merek-swatch tanpa" data-warna="" title="Ikuti warna gaya video"><span>Ikuti gaya</span></button>
              ${PRESET.map((w) => `<button type="button" class="merek-swatch" data-warna="${w}" style="--w:${w}" title="${w}" aria-label="Warna ${w}"></button>`).join('')}
            </div>
            <div class="merek-warna-kustom">
              <label class="merek-pipet" title="Pilih warna sendiri"><input type="color" id="m-warna-pilih" value="${esc(S.warna || '#9B1C31')}"><span>Warna lain</span></label>
              <input type="text" id="m-warna-hex" maxlength="7" placeholder="#RRGGBB" value="${esc(S.warna)}" spellcheck="false">
            </div>
            <div class="merek-turunan" id="m-turunan"></div>
          </div>

          <div class="panel"><div class="merek-judul"><span class="nomor">4</span><div><h2>Font</h2><p class="kecil redup">Untuk judul, harga, dan ajakan. Subtitle tetap Poppins agar mudah dibaca. Semua font berlisensi SIL OFL.</p></div></div>
            <div class="merek-font-daftar">${fonts.map((x) => `<button type="button" class="merek-font" data-font="${esc(x.id)}">
              <span class="mf-contoh" style="font-family:${esc(fontCss(x.id))}">Promo Spesial</span><b>${esc(x.nama)}</b><small>${esc(x.ket)}</small></button>`).join('')}</div>
          </div>

          <div class="panel"><div class="merek-judul"><span class="nomor">5</span><div><h2>Tata letak</h2><p class="kecil redup">Merek selalu di bawah agar tidak menutupi judul, label "DATA CONTOH", atau label AI. Subtitle bergeser naik otomatis.</p></div></div>
            <div class="merek-atur">
              <div><span class="merek-sub">Posisi</span><div class="segmen" id="m-posisi">${Object.entries(POSISI).map(([k, n]) => `<button type="button" data-posisi="${k}">${n}</button>`).join('')}</div></div>
              <div><span class="merek-sub">Ukuran logo</span><div class="segmen" id="m-ukuran">${Object.entries(UKURAN).map(([k, [n]]) => `<button type="button" data-ukuran="${k}">${n}</button>`).join('')}</div></div>
              <div class="merek-opasitas"><span class="merek-sub">Kejelasan <b id="m-op-nilai"></b></span><input type="range" id="m-opasitas" min="30" max="100" step="5" value="${Math.round(S.opasitas * 100)}"></div>
            </div>
          </div>

          <div class="panel"><div class="merek-judul"><span class="nomor">6</span><div><h2>Intro & outro</h2><p class="kecil redup">Animasi pembuka & penutup untuk video foto dan potong klip. Durasi video tidak bertambah.</p></div></div>
            <div class="efek-opsi">
              <label class="efek-kartu"><input type="checkbox" id="m-intro" ${S.intro ? 'checked' : ''}><span class="ek-ikon">🎬</span>
                <span><b>Intro logo</b><small>1,5 detik pertama: logo muncul besar di tengah, lalu mengecil ke posisi watermark.</small></span></label>
              <label class="efek-kartu"><input type="checkbox" id="m-outro" ${S.outro ? 'checked' : ''}><span class="ek-ikon">🏁</span>
                <span><b>Kartu penutup</b><small>2,5 detik terakhir: latar digelapkan, logo & nama toko tampil besar di atas ajakan beli.</small></span></label>
            </div>
            <button type="button" class="kecil" id="m-lihat-intro" style="margin-top:10px">▶ Putar di pratinjau</button>
          </div>

          <div class="merek-simpan-bar"><span class="kecil" id="m-status"></span><button class="utama" type="submit" id="m-simpan">Simpan merek</button></div>
        </form>

        <aside class="merek-pratinjau-wrap"><div class="panel merek-pratinjau">
          <div class="baris antara"><h3>Pratinjau 9:16</h3><div class="segmen kecil" id="m-mode"><button type="button" data-mode="foto">Video foto</button><button type="button" data-mode="efek">Intro & outro</button><button type="button" data-mode="template">Template</button></div></div>
          <div class="hp" id="m-hp"></div>
          <p class="kecil redup">Perkiraan tampilan. Merek dibekukan ke proyek saat dibuat — mengubahnya nanti tidak mengubah video yang sudah ada.</p>
        </div></aside>
      </div>`;

    const el = ctx.el;
    const tandai = (v = true) => {
      $('#m-status', el).innerHTML = v ? '<span class="badge st-menunggu">Belum disimpan</span>' : '<span class="badge st-selesai">Tersimpan</span>';
    };
    const segarkan = () => {
      $('#m-hp', el).innerHTML = pratinjau(S, mode);
      $('#m-logo-kotak', el).innerHTML = S.logo_url ? `<img src="${esc(S.logo_url)}" alt="Logo toko">` : '<span class="redup kecil">Belum ada logo</span>';
      $('#m-logo-kotak', el).classList.toggle('ada', !!S.logo_url);
      $('#m-hapus-logo', el).hidden = !S.logo_url;
      $('#m-unggah-teks', el).textContent = S.logo_url ? 'Ganti logo' : 'Unggah logo';
      $$('[data-warna]', el).forEach((b) => b.classList.toggle('dipilih', (b.dataset.warna || '') === (S.warna || '')));
      $$('[data-font]', el).forEach((b) => b.classList.toggle('dipilih', b.dataset.font === S.font));
      $$('[data-posisi]', el).forEach((b) => b.classList.toggle('dipilih', b.dataset.posisi === S.posisi));
      $$('[data-ukuran]', el).forEach((b) => b.classList.toggle('dipilih', b.dataset.ukuran === S.ukuran));
      $$('[data-mode]', el).forEach((b) => b.classList.toggle('dipilih', b.dataset.mode === mode));
      $('#m-op-nilai', el).textContent = `${Math.round(S.opasitas * 100)}%`;
      const p = palet(S.warna);
      $('#m-turunan', el).innerHTML = p
        ? `<span><i style="background:${p.teks}"></i>Teks harga</span><span><i style="background:${p.kotak}"></i>Tombol ajakan</span><span><i style="background:linear-gradient(135deg,${p.latar[0]},${p.latar[1]})"></i>Latar template</span>`
        : '<span class="redup">Warna mengikuti gaya video yang dipilih (hangat, energik, elegan, minimalis).</span>';
      el.querySelector('.merek-tata').classList.toggle('nonaktif', !S.aktif);
    };
    const ubah = (patch) => { Object.assign(S, patch); tandai(); segarkan(); };

    $('#m-aktif', el).onchange = (e) => ubah({ aktif: e.target.checked });
    $('#m-nama', el).oninput = (e) => ubah({ nama_toko: e.target.value });
    $('#m-tampil-nama', el).onchange = (e) => ubah({ tampil_nama: e.target.checked });
    $('#m-intro', el).onchange = (e) => { mode = 'efek'; ubah({ intro: e.target.checked }); };
    $('#m-outro', el).onchange = (e) => { mode = 'efek'; ubah({ outro: e.target.checked }); };
    $('#m-lihat-intro', el).onclick = () => {
      mode = 'efek';
      segarkan();
      const hp = $('#m-hp', el);
      if (window.innerWidth < 900) hp.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };
    $$('[data-warna]', el).forEach((b) => { b.onclick = () => { $('#m-warna-hex', el).value = b.dataset.warna; if (b.dataset.warna) $('#m-warna-pilih', el).value = b.dataset.warna; ubah({ warna: b.dataset.warna }); }; });
    $('#m-warna-pilih', el).oninput = (e) => { const w = e.target.value.toUpperCase(); $('#m-warna-hex', el).value = w; ubah({ warna: w }); };
    $('#m-warna-hex', el).oninput = (e) => {
      let w = e.target.value.trim();
      if (w && w[0] !== '#') w = '#' + w;
      e.target.classList.toggle('salah', !!w && !/^#[0-9a-f]{6}$/i.test(w));
      if (!w || /^#[0-9a-f]{6}$/i.test(w)) { if (w) $('#m-warna-pilih', el).value = w; ubah({ warna: w.toUpperCase() }); }
    };
    $$('[data-font]', el).forEach((b) => { b.onclick = () => ubah({ font: b.dataset.font }); });
    $$('[data-posisi]', el).forEach((b) => { b.onclick = () => ubah({ posisi: b.dataset.posisi }); });
    $$('[data-ukuran]', el).forEach((b) => { b.onclick = () => ubah({ ukuran: b.dataset.ukuran }); });
    $('#m-opasitas', el).oninput = (e) => ubah({ opasitas: Number(e.target.value) / 100 });
    $$('[data-mode]', el).forEach((b) => { b.onclick = () => { mode = b.dataset.mode; segarkan(); }; });

    $('#m-logo', el).onchange = async (e) => {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      if (!$('#m-izin-logo', el).checked) { App.toast('Centang dulu pernyataan bahwa logo ini milik toko Anda.', true); return; }
      const fd = new FormData();
      fd.append('logo', file);
      fd.append('izin', 'true');
      const r = await App.sibuk($('#m-unggah-label', el), () => api('POST', '/api/merek/logo', fd));
      if (!r) return;
      S.logo_url = r.logo_url;
      S.ada_logo = r.ada_logo;
      segarkan();
      App.toast('Logo tersimpan.');
    };
    $('#m-hapus-logo', el).onclick = async (e) => {
      if (!confirm('Hapus logo toko? Video yang sudah dibuat tidak berubah.')) return;
      const r = await App.sibuk(e.currentTarget, () => api('DELETE', '/api/merek/logo'));
      if (!r) return;
      S.logo_url = null;
      S.ada_logo = false;
      segarkan();
      App.toast('Logo dihapus.');
    };
    $('#form-merek', el).onsubmit = async (e) => {
      e.preventDefault();
      if (S.warna && !/^#[0-9a-f]{6}$/i.test(S.warna)) { App.toast('Kode warna harus #RRGGBB.', true); return; }
      const body = { aktif: S.aktif, nama_toko: S.nama_toko, tampil_nama: S.tampil_nama, warna: S.warna, font: S.font, posisi: S.posisi, ukuran: S.ukuran, opasitas: S.opasitas, intro: S.intro !== false, outro: S.outro !== false };
      const r = await App.sibuk($('#m-simpan', el), () => api('PUT', '/api/merek', body));
      if (!r) return;
      Object.assign(S, r);
      tandai(false);
      segarkan();
      App.toast('Merek disimpan. Dipakai untuk video baru.');
    };
    segarkan();
  });
})();
