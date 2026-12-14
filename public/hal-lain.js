/* Halaman Template, Potong Klip, Ruang Rapat */
(function () {
  'use strict';
  const { $, $$, esc, get, api, post, badgeStatus, badgeContoh, progres } = App;

  // ---------- Template ----------
  function inputField(f, nilai) {
    const v = nilai == null ? '' : nilai;
    const wajib = f.wajib ? ' <span style="color:var(--merah)">*</span>' : '';
    if (f.tipe === 'area') return `<label class="isian"><span>${esc(f.label)}${wajib}</span><textarea name="${esc(f.key)}" placeholder="${esc(f.contoh || '')}">${esc(v)}</textarea></label>`;
    if (f.tipe === 'centang') return `<label class="centang"><input type="checkbox" name="${esc(f.key)}" ${v === true ? 'checked' : ''}> <span>${esc(f.label)}${wajib}</span></label>`;
    const tipe = f.tipe === 'angka' ? 'number' : f.tipe === 'tanggal' ? 'date' : 'text';
    return `<label class="isian"><span>${esc(f.label)}${wajib}</span><input type="${tipe}" name="${esc(f.key)}" value="${esc(v)}" placeholder="${esc(f.contoh != null && f.tipe !== 'tanggal' ? f.contoh : '')}"></label>`;
  }

  function kartuPratinjau(kartu, warna) {
    return `<div class="sb-daftar">${kartu.map((k, i) => `<div class="sb-kartu"><div class="gambar" style="aspect-ratio:9/12;background:${Array.isArray(warna) ? `linear-gradient(160deg,${esc(warna[0])},${esc(warna[1])})` : esc(warna || '#222')};display:flex;align-items:center;justify-content:center;flex-direction:column;padding:10px;text-align:center;color:#fff">
      ${k.isi.map((x) => `<div style="font-weight:${x.angka ? 800 : 600};font-size:${x.angka ? '1.6rem' : '.95rem'}">${esc(App.teksKartu(x))}</div>`).join('')}
      <div class="pojok"><span class="badge">#${i + 1}</span><span class="badge">${esc(Number(k.durasi).toFixed(1))} dtk</span></div></div></div>`).join('')}</div>`;
  }

  // Kartu sakelar "Efek sinematik" (gaya sama dengan langkah Efek di Buat Video).
  function kartuSinematik(aktif, ket, efekList) {
    return `<label class="efek-kartu sin-kartu" style="margin-top:10px"><input type="checkbox" id="sinematik" ${aktif ? 'checked' : ''}>
      <span class="ek-ikon">🎬</span><span><b>Efek sinematik otomatis</b> <span class="badge">disarankan</span>
      <small>${esc(ket)}</small>
      <span class="sin-chip">${efekList.map((s) => `<i>${esc(s)}</i>`).join('')}</span></span></label>`;
  }

  App.daftar('template', async (ctx) => {
    const [daftar, merek] = await Promise.all([get('/api/template'), get('/api/merek').catch(() => null)]);
    if (!App.aktif(ctx)) return;
    ctx.pakaiMerek = true;
    ctx.sinematik = true;
    const warnaTpl = (t) => {
      const p = ctx.pakaiMerek && merek && merek.aktif && App.paletMerek ? App.paletMerek(merek.warna) : null;
      return p ? p.latar : t.warna;
    };
    ctx.jenis = ctx.query.jenis && daftar.some((t) => t.id === ctx.query.jenis) ? ctx.query.jenis : daftar[0].id;
    ctx.data = {};
    const gambar = () => {
      const t = daftar.find((x) => x.id === ctx.jenis);
      ctx.el.innerHTML = `${App.judul('template', 'Video dari Template')}<p class="sub">Isi data, lalu Arjuna Hidayat merender video teks animasi 9:16 dengan musik bebas royalti. Hanya FFmpeg, tanpa biaya API.</p>
        <div class="panel"><div class="pilihan">${daftar.map((x) => `<button type="button" data-jenis="${esc(x.id)}" class="${x.id === ctx.jenis ? 'dipilih' : ''}"><b>${esc(x.nama)}</b><small>${esc(x.deskripsi)}</small></button>`).join('')}</div></div>
        <div class="grid dua">
          <form class="panel" id="form-tpl"><div class="baris antara"><h2>${esc(t.nama)}</h2><button type="button" class="kecil" id="isi-contoh">✨ Isi data contoh</button></div>
            ${t.field.map((f) => inputField(f, ctx.data[f.key])).join('')}
            ${kartuSinematik(ctx.sinematik, 'Latar diberi kedalaman & cahaya, teks utama tiap kartu muncul memantul.', ['🎨 Grading & vignette', '✨ Kilau antarkartu', '💫 Kilap', '🅰️ Teks pop', '🎞️ Grain halus'])}
            ${App.kotakMerek ? App.kotakMerek(merek, ctx.pakaiMerek) : ''}
            <p class="kecil redup">Teguh Wibowo memeriksa teks: tidak boleh ada klaim yang tidak ada di data Anda.</p>
            <div class="baris"><button type="button" id="pratinjau">${App.ikon('mata')}Pratinjau kartu</button><button class="utama" type="submit">${App.ikon('buat')}Render video</button></div></form>
          <div class="panel"><h3>Pratinjau</h3><div id="hasil-pratinjau"><p class="redup">Klik "Pratinjau kartu" untuk melihat urutan teks.</p></div></div>
        </div>`;
      const form = $('#form-tpl', ctx.el);
      const ambil = () => { ctx.data = App.form(form); return ctx.data; };
      const pm = $('#pakai-merek', ctx.el);
      if (pm) pm.onchange = () => { ctx.pakaiMerek = pm.checked; };
      $('#sinematik', ctx.el).onchange = (e) => { ctx.sinematik = e.target.checked; };
      $$('[data-jenis]', ctx.el).forEach((b) => { b.onclick = () => { ctx.jenis = b.dataset.jenis; ctx.data = {}; gambar(); }; });
      $('#isi-contoh', ctx.el).onclick = () => {
        ctx.data = {};
        for (const f of t.field) ctx.data[f.key] = f.contoh;
        gambar();
        $('#pratinjau', ctx.el).click();
      };
      $('#pratinjau', ctx.el).onclick = async (e) => {
        const r = await App.sibuk(e.currentTarget, () => post('/api/template/pratinjau', { jenis: ctx.jenis, data: ambil() }));
        if (!r) return;
        $('#hasil-pratinjau', ctx.el).innerHTML = r.valid
          ? `${kartuPratinjau(r.kartu, warnaTpl(t))}<p class="kecil redup">Total ±${esc(r.kartu.reduce((s, k) => Math.max(s, k.mulai + k.durasi), 0).toFixed(1))} dtk · musik: ${esc(t.suasana)}</p>`
          : `<div class="galat-kotak">${r.galat.map(esc).join('<br>')}</div>`;
      };
      form.onsubmit = async (e) => {
        e.preventDefault();
        const btn = form.querySelector('[type=submit]');
        const r = await App.sibuk(btn, () => post('/api/template', { jenis: ctx.jenis, data: ambil(), pakai_merek: ctx.pakaiMerek, sinematik: ctx.sinematik }));
        if (r) { App.toast('Template dikirim ke Arjuna Hidayat untuk dirender.'); App.pergi(`#/proyek/${r.id}`); }
      };
    };
    gambar();
  });

  // ---------- Potong Klip ----------
  App.daftar('potong', async (ctx) => {
    const merek = await get('/api/merek').catch(() => null);
    if (!App.aktif(ctx)) return;
    const pref = App.pref();
    ctx.el.innerHTML = `<div class="potong-page">
      <section class="potong-banner">
        <div class="potong-banner-copy">
          <span class="potong-eyebrow">KLIPORA <i></i> EDITOR VERTIKAL</span>
          ${App.judul('potong', 'Potong Klip')}
          <p>Ubah video panjang jadi klip vertikal yang siap menarik perhatian. Atur bagian terbaik, tambahkan subtitle, lalu poles dengan sentuhan sinematik.</p>

        </div>
        <div class="potong-alur" aria-label="Alur potong klip">
          <div class="kini"><b>01</b><span>Pilih video</span></div><i></i>
          <div><b>02</b><span>Atur klip</span></div><i></i>
          <div><b>03</b><span>Siap diproses</span></div>
        </div>
        <span class="potong-orbit potong-orbit-satu" aria-hidden="true"></span>
        <span class="potong-orbit potong-orbit-dua" aria-hidden="true"></span>
      </section>
      <div class="potong-workspace">
        <form class="potong-form" id="form-potong" novalidate>
          <section class="panel pt-langkah" data-langkah="1">
            <header class="pt-kepala"><span class="pt-no"><b>01</b><i aria-hidden="true">✓</i></span><div><h2>Pilih video</h2><p id="ket-sumber">Upload dari perangkat · MP4, MOV, atau WebM</p></div></header>
            <div class="potong-tab" role="tablist" aria-label="Sumber video">
              <button type="button" role="tab" class="dipilih" aria-selected="true" data-sumber="file">${App.ikon('unduh')}Upload file</button>
              <button type="button" role="tab" aria-selected="false" data-sumber="youtube"><span class="yt-logo" aria-hidden="true">▶</span>Link YouTube</button>
            </div>
            <div data-panel="file">
              <div class="pt-drop" id="pt-drop">
                <input type="file" name="video" accept="video/*" required aria-label="Pilih video dari perangkat">
                <span class="pt-drop-kosong"><span class="pt-drop-ikon">${App.ikon('unduh')}</span><b>Seret video ke sini atau <u>pilih dari perangkat</u></b><small>MP4, MOV, atau WebM · otomatis diubah ke vertikal 9:16</small></span>
                <span class="pt-drop-isi" hidden></span>
              </div>
            </div>
            <div data-panel="youtube" class="yt-panel" hidden>
              <div class="yt-masukan">
                <input type="text" inputmode="url" id="yt-url" placeholder="Tempel link YouTube di sini…" autocomplete="off" spellcheck="false" maxlength="500" aria-label="Link YouTube">
                <button type="button" id="yt-ambil">Ambil video</button>
              </div>
              <small class="yt-catatan">Mendukung youtube.com/watch, youtu.be, dan youtube.com/shorts. Hanya bagian yang dipotong yang diunduh (maks. 1080p).</small>
              <div id="yt-info" aria-live="polite"></div>
              <div class="yt-reframe" hidden>
                <span class="yt-reframe-judul">Reframe ke 9:16</span>
                <div class="segmen kecil" id="yt-reframe" role="radiogroup" aria-label="Reframe">
                  ${[['otomatis', 'Otomatis'], ['blur', 'Latar buram'], ['kiri', 'Crop kiri'], ['tengah', 'Crop tengah'], ['kanan', 'Crop kanan']].map(([v, t]) => `<button type="button" role="radio" data-reframe="${v}" class="${v === pref.reframe ? 'dipilih' : ''}" aria-checked="${v === pref.reframe}">${t}</button>`).join('')}
                </div>
                <small class="redup" id="yt-reframe-ket"></small>
              </div>
            </div>
          </section>
          <section class="panel pt-langkah" data-langkah="2">
            <header class="pt-kepala"><span class="pt-no"><b>02</b><i aria-hidden="true">✓</i></span><div><h2>Tentukan bagian klip</h2><p id="pt-ket-langkah2">Geser jendela pada timeline atau ketik titik mulai & durasinya.</p></div></header>
            <div class="yt-mode" data-panel="youtube" hidden>
              <div class="yt-mode-pilih" id="yt-mode" role="radiogroup" aria-label="Cara memilih bagian video">
                ${[['otomatis', '✨', 'Pilihkan otomatis', 'AI mencari 1–5 bagian terbaik untuk Anda'], ['manual', '✂️', 'Atur sendiri', 'Tentukan sendiri titik mulai dan durasinya']].map(([v, ik, t, d]) => `<button type="button" role="radio" data-mode="${v}" class="yt-mode-opsi${v === 'otomatis' ? ' dipilih' : ''}" aria-checked="${v === 'otomatis'}"><span class="ymo-ikon" aria-hidden="true">${ik}</span><span class="ymo-teks"><b>${t}</b><small>${d}</small></span><span class="ymo-radio" aria-hidden="true"></span></button>`).join('')}
              </div>
              <div class="yt-jumlah" id="yt-jumlah-wrap">
                <div class="pt-sublabel"><b>Jumlah opsi klip</b><small>Berapa variasi yang ingin Anda bandingkan</small></div>
                <div class="yt-jumlah-pilih" id="yt-jumlah" role="radiogroup" aria-label="Jumlah opsi klip">
                  ${[1, 3, 4, 5].map((n) => `<button type="button" role="radio" data-jumlah="${n}" class="${n === 3 ? 'dipilih' : ''}" aria-checked="${n === 3}"><span class="yj-tumpuk" aria-hidden="true">${'<i></i>'.repeat(n)}</span><b>${n}</b><small>opsi</small></button>`).join('')}
                </div>
              </div>
              <div class="yt-mode-ket" id="yt-mode-ket"></div>
            </div>
            <div class="pt-timeline" id="pt-timeline" hidden>
              <div class="pt-track" id="pt-track">
                <div class="pt-frames" id="pt-frames"></div>
                <span class="pt-tirai" id="pt-tirai-kiri"></span><span class="pt-tirai" id="pt-tirai-kanan"></span>
                <div class="pt-jendela" id="pt-jendela" role="slider" tabindex="0" aria-label="Rentang klip (panah kiri/kanan menggeser, atas/bawah mengubah durasi)">
                  <span class="pt-pegangan" data-pegang="kiri" aria-hidden="true"></span>
                  <span class="pt-label" id="pt-label"></span>
                  <span class="pt-pegangan" data-pegang="kanan" aria-hidden="true"></span>
                </div>
                <span class="pt-playhead" id="pt-playhead" hidden></span>
              </div>
              <div class="pt-skala"><span>0:00</span><small>Seret untuk menggeser · tarik tepinya untuk mengubah durasi</small><span id="pt-total">0:00</span></div>
            </div>
            <div class="pt-durasi-blok">
              <div class="pt-sublabel"><b>Durasi cepat</b><small>Sesuaikan dengan platform tujuan</small></div>
              <div class="pt-chips" id="pt-chips">${[[15, 'Teaser'], [30, 'Reels'], [45, 'Cerita'], [60, 'Shorts'], [90, 'Maksimal']].map(([n, t]) => `<button type="button" data-durasi="${n}"><b>${n}</b><span>detik</span><small>${t}</small></button>`).join('')}</div>
              <div class="grid k2 potong-rentang">
                <label class="isian" id="isian-mulai"><span>Mulai dari <small>detik atau mm:ss</small></span><input type="text" name="mulai" inputmode="decimal" autocomplete="off" placeholder="0 atau 1:15" value="0"></label>
                <label class="isian"><span id="judul-durasi">Durasi klip <small>maks. 90 detik</small></span><input type="text" name="durasi" inputmode="decimal" autocomplete="off" placeholder="30 atau 0:30" value="${pref.durasi}"></label>
              </div>
              <div class="pt-geser"><span>1 dtk</span><input type="range" id="pt-geser-durasi" min="1" max="90" step="1" value="${pref.durasi}" aria-label="Geser untuk mengatur durasi"><span id="pt-geser-maks">90 dtk</span></div>
            </div>
            <div class="potong-rentang-ket" id="ket-rentang" aria-live="polite"></div>
          </section>
          <section class="panel pt-langkah" data-langkah="3">
            <header class="pt-kepala"><span class="pt-no"><b>03</b><i aria-hidden="true">✓</i></span><div><h2>Subtitle</h2><p>Pilih gayanya — contohnya langsung terlihat di pratinjau.</p></div></header>
            <div class="potong-subgaya">
              <div class="pt-gaya" id="sub-gaya" role="radiogroup" aria-label="Gaya subtitle">
                ${App.gayaSubtitle.map(([v, t, c]) => `<button type="button" role="radio" data-subgaya="${v}" class="${v === 'estetik' ? 'dipilih' : ''}" aria-checked="${v === 'estetik'}"><span class="pt-gaya-contoh gaya-${v}" aria-hidden="true">${c}</span><b>${t}</b></button>`).join('')}
              </div>
              <small class="redup" id="sub-gaya-ket"></small>
            </div>
            <label class="isian potong-transkrip" id="isian-transkrip"><span>Transkrip / subtitle <small>Opsional · satu kalimat per baris</small></span><textarea name="transkrip" rows="4" placeholder="Tulis kalimat yang ingin tampil sebagai subtitle..."></textarea></label>
            <div class="yt-subtitle" id="yt-subtitle" hidden><button type="button" class="kecil" id="yt-ambil-sub">✨ Ambil subtitle otomatis dari YouTube</button><small class="redup" id="yt-sub-ket"></small></div>
          </section>
          <section class="panel pt-langkah" data-langkah="4">
            <header class="pt-kepala"><span class="pt-no"><b>04</b><i aria-hidden="true">✓</i></span><div><h2>Sentuhan akhir</h2><p>Efek, identitas merek, dan konfirmasi izin video.</p></div></header>
            ${kartuSinematik(pref.sinematik, 'Warna lebih hidup tanpa mengubah warna kulit, plus pembuka yang menghentak.', ['🎨 Grading & vignette', '🔎 Zoom hentak', '✨ Kilau pembuka', '▬ Bar progres'])}
            ${App.kotakMerek ? App.kotakMerek(merek, true) : ''}
            <div class="potong-persetujuan" id="pt-izin"><label class="centang"><input type="checkbox" name="izin"><span>Video ini milik saya atau saya sudah mendapat izin dari pemiliknya (termasuk lisensi/izin penggunaan ulang). <b>*</b></span></label></div>
          </section>
          <div class="potong-submit"><div class="pt-ringkas" id="pt-ringkas" aria-live="polite"></div><button class="utama" type="submit">${App.ikon('potong')}<span id="teks-kirim">Potong & buat 9:16</span></button></div>
        </form>
        <aside class="panel potong-aside">
          <div class="potong-aside-head"><div><span class="potong-eyebrow">PRATINJAU</span><h2>Pas untuk layar ponsel</h2></div><span class="potong-format">9:16</span></div>
          <div class="potong-preview-wrap" id="potong-preview">
            <span class="potong-tumpuk" aria-hidden="true">
              <span class="potong-hp-belakang kiri"><i>Klip 2</i><u></u><b></b></span>
              <span class="potong-hp-belakang kanan"><i>Klip 3</i><u></u><b></b></span>
            </span>
            <div class="potong-device" role="img" aria-label="Contoh video vertikal dengan subtitle bergerak sesuai gaya yang dipilih">
              <span class="potong-device-scene" aria-hidden="true"><i></i><u></u></span>
              <span class="potong-device-top" aria-hidden="true"><b>Mengikuti</b><b class="aktif">Untuk Anda</b></span>
              <span class="potong-notif" aria-hidden="true"></span>
              <span class="potong-aksi" aria-hidden="true">
                <span class="potong-avatar">K<b>+</b></span>
                <span class="potong-suka"><svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.6 1.2 4.3 2.4h2c.7-1.2 2.2-2.4 4.3-2.4 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z"/></svg><small id="potong-jml-suka">1.186</small><em></em><em></em><em></em></span>
                <span><svg viewBox="0 0 24 24"><path d="M12 3C6.5 3 2 6.8 2 11.5c0 2.4 1.2 4.6 3.1 6.1L4.5 21l3.9-2c1.1.3 2.3.5 3.6.5 5.5 0 10-3.8 10-8.5S17.5 3 12 3z"/></svg><small>86</small></span>
                <span><svg viewBox="0 0 24 24"><path d="M14 4l8 7.5-8 7.5v-4.5c-5 0-8.5 1.5-11 5 1-5 4-10 11-11V4z"/></svg><small>240</small></span>
              </span>
              <span class="pt-sub" aria-hidden="true"></span>
              <span class="potong-info" aria-hidden="true">
                <b>@tokokamu <i>✓</i></b>
                <small>Momen terbaik hari ini ✨ #fyp</small>
                <span class="potong-musik"><em>♫</em><span class="potong-gelombang">${'<i></i>'.repeat(14)}</span><small>Suara asli</small></span>
              </span>
              <span class="potong-progres" aria-hidden="true"><i></i></span>
            </div>
            <span class="potong-glow" aria-hidden="true"></span>
            <span class="potong-float potong-float-a">✦ <b>Subtitle <em class="potong-gaya-nama">Estetik</em></b></span>
            <span class="potong-float potong-float-c">♫ <b>Selaras suara</b></span>
            <span class="potong-float potong-float-e">✂ <b>Potong otomatis</b></span>
            <span class="potong-float potong-float-d">⏱ <b>15–90 dtk</b></span>
            <span class="potong-float potong-float-b">↗ <b>9:16</b></span>
          </div>
          <div class="yt-proses" id="yt-proses" hidden aria-live="polite"></div>
          <section class="pt-setelan" aria-labelledby="pt-judul-setelan">
            <h3 id="pt-judul-setelan">Ringkasan klip</h3>
            <dl>
              <div><dt>Sumber video</dt><dd id="pt-info-sumber"></dd></div>
              <div><dt>Durasi pilihan</dt><dd id="pt-info-durasi"></dd></div>
              <div><dt>Gaya subtitle</dt><dd id="pt-info-gaya"></dd></div>
              <div><dt>Efek sinematik</dt><dd id="pt-info-efek"></dd></div>
            </dl>
          </section>
          <div class="potong-tips" id="potong-tips">
            <span class="potong-tips-ik" aria-hidden="true">💡</span>
            <p><b>Tips</b><span id="potong-tips-teks" aria-live="polite"></span></p>
            <span class="potong-tips-titik" id="potong-tips-titik"></span>
          </div>
          <div class="potong-benefit">
            <div><span>✦</span><p><b>Fokus ke momen terbaik</b><small>Atur titik mulai dan durasi klip.</small></p></div>
            <div><span>♫</span><p><b>Subtitle lebih hidup</b><small>Pilih dari ${App.gayaSubtitle.length} gaya dan lihat contohnya langsung di pratinjau.</small></p></div>
            <div><span>✓</span><p><b>Anda tetap memegang kendali</b><small>Tinjau hasil sebelum mengunduh.</small></p></div>
          </div>
        </aside>
      </div>
    </div>`;
    const form = $('#form-potong', ctx.el);
    const st = { sumber: pref.sumber, info: null, reframe: pref.reframe, subGaya: pref.subGaya, mode: pref.mode, jumlah: pref.jumlah, job: null, timer: null, file: null, frames: [], tokenFrame: 0, hasil: false, kataSub: null, seret: false };
    const pv = { main: true, t0: 0, waktu: 0, raf: 0 };
    const elInfo = $('#yt-info', form);
    const elUrl = $('#yt-url', form);
    const elSub = $('#yt-subtitle', form);
    const elReframe = $('.yt-reframe', form);
    const tombolKirim = form.querySelector('[type=submit]');
    const elDrop = $('#pt-drop', form);
    const elTimeline = $('#pt-timeline', form);
    const elTrack = $('#pt-track', form);
    const elFrames = $('#pt-frames', form);
    const elJendela = $('#pt-jendela', form);
    const elPlayhead = $('#pt-playhead', form);
    const prev = $('#potong-preview', ctx.el);
    const ilustrasi = prev.innerHTML;
    const lepasFile = () => {
      if (st.file && st.file.url) URL.revokeObjectURL(st.file.url);
      st.file = null;
      st.frames = [];
      st.tokenFrame++;
    };
    const demo = { t0: performance.now(), notif: -1, tip: -1, timer: 0, timerTips: 0 };
    ctx.lepas = () => { clearTimeout(st.timer); cancelAnimationFrame(pv.raf); clearInterval(demo.timer); clearInterval(demo.timerTips); lepasFile(); };

    // ----- Durasi total video sumber (file lokal setelah metadata terbaca, atau info YouTube) -----
    const totalVideo = () => (st.sumber === 'file' ? (st.file && st.file.durasi) || null : st.info ? st.info.duration : null);
    const bulatWaktu = (x) => { const s = totalVideo() > 600 ? 1 : 0.1; return Math.round(x / s) * s; };
    const isiWaktu = (d) => {
      const t = Math.round(Math.max(0, d) * 10) / 10;
      if (t < 60) return String(t);
      const j = Math.floor(t / 3600);
      const m = Math.floor((t % 3600) / 60);
      const s = Math.round((t - j * 3600 - m * 60) * 10) / 10;
      const ss = `${s < 10 ? '0' : ''}${s}`;
      return j ? `${j}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
    };
    function aturRentang(mulai, durasi) {
      if (!otomatis()) form.mulai.value = isiWaktu(mulai);
      form.durasi.value = String(Math.round(durasi * 10) / 10);
      perbaruiRentang();
    }

    // ----- Upload file: drop-zone + kartu file + frame timeline -----
    const fmtUkuran = (b) => (b >= 1073741824 ? `${(b / 1073741824).toFixed(1)} GB` : b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
    function gambarDrop() {
      const f = st.file;
      elDrop.classList.toggle('ada', !!f);
      $('.pt-drop-kosong', elDrop).hidden = !!f;
      const isi = $('.pt-drop-isi', elDrop);
      isi.hidden = !f;
      if (!f) { isi.innerHTML = ''; return; }
      const orientasi = f.w ? (f.w / f.h <= 0.8 ? 'Vertikal' : 'Mendatar') : '';
      isi.innerHTML = `<span class="pt-drop-thumb">${st.frames[0] ? `<img src="${st.frames[0].src}" alt="">` : `<span class="pt-drop-ph">${f.memuat ? '<span class="yt-spinner"></span>' : '🎬'}</span>`}${f.durasi ? `<em>${esc(formatWaktu(f.durasi))}</em>` : ''}</span>
        <span class="pt-drop-meta"><b title="${esc(f.nama)}">${esc(f.nama)}</b>
          <small>${[fmtUkuran(f.ukuran), f.w ? `${f.w}×${f.h}` : '', orientasi].filter(Boolean).map(esc).join(' · ')}${f.memuat ? ' · membaca video…' : ''}</small>
          ${f.galat ? '<small class="pt-drop-warn">Pratinjau tidak tersedia untuk format ini — video tetap bisa diproses.</small>' : '<small class="pt-drop-ok">✓ Siap dipotong</small>'}</span>
        <span class="pt-drop-ganti">Ganti video</span>`;
    }
    async function bacaFile(f) {
      lepasFile();
      elDrop.classList.remove('perlu');
      if (!f) { gambarDrop(); perbaruiRentang(); gambarPratinjau(); return; }
      const url = URL.createObjectURL(f);
      st.file = { nama: f.name, ukuran: f.size, url, durasi: null, w: 0, h: 0, galat: false, memuat: true };
      gambarDrop();
      perbaruiRentang();
      const v = document.createElement('video');
      v.muted = true;
      v.playsInline = true;
      v.preload = 'auto';
      v.src = url;
      const ok = await new Promise((res) => {
        const to = setTimeout(() => res(false), 20000);
        v.onloadedmetadata = () => { clearTimeout(to); res(true); };
        v.onerror = () => { clearTimeout(to); res(false); };
      });
      // WebM hasil rekaman kadang berdurasi Infinity sampai di-seek ke ujung.
      if (ok && v.duration === Infinity) {
        await new Promise((res) => { const to = setTimeout(res, 4000); v.ondurationchange = () => { if (Number.isFinite(v.duration)) { clearTimeout(to); res(); } }; v.currentTime = 1e9; });
      }
      if (!App.aktif(ctx) || !st.file || st.file.url !== url) return;
      st.file.memuat = false;
      if (ok && Number.isFinite(v.duration) && v.duration > 0 && v.videoWidth) {
        Object.assign(st.file, { durasi: v.duration, w: v.videoWidth, h: v.videoHeight });
        const r = bacaRentang();
        const d = Math.min(Number.isFinite(r.durasi) && r.durasi > 0 ? r.durasi : 30, 90, Math.floor(v.duration * 10) / 10);
        const m = Number.isFinite(r.mulai) ? Math.min(r.mulai, Math.max(0, v.duration - d)) : 0;
        aturRentang(m, d);
      } else st.file.galat = true;
      gambarDrop();
      perbaruiRentang();
      gambarPratinjau();
      if (st.file.durasi) buatFrame(v);
    }
    async function buatFrame(v) {
      const token = st.tokenFrame;
      const f = st.file;
      const N = 10;
      const tinggi = 72;
      const lebar = Math.max(40, Math.round(tinggi * (f.w / f.h)));
      const kanvas = document.createElement('canvas');
      kanvas.width = lebar;
      kanvas.height = tinggi;
      const c2 = kanvas.getContext('2d');
      for (let i = 0; i < N; i++) {
        const t = Math.min(f.durasi - 0.05, ((i + 0.5) / N) * f.durasi);
        const ok = await new Promise((res) => {
          const to = setTimeout(() => res(false), 5000);
          v.onseeked = () => { clearTimeout(to); res(true); };
          v.currentTime = t;
        });
        if (token !== st.tokenFrame || !App.aktif(ctx)) return;
        if (!ok) break;
        try { c2.drawImage(v, 0, 0, lebar, tinggi); st.frames.push({ t, src: kanvas.toDataURL('image/jpeg', 0.7) }); } catch (_) { break; }
        gambarFrames();
        if (i === 0) gambarDrop();
      }
      v.removeAttribute('src');
      v.load();
    }
    function gambarFrames() {
      const kunci = st.sumber === 'file' ? `f${st.file ? st.file.url : ''}#${st.frames.length}` : `y${st.info ? st.info.thumbnail : ''}`;
      if (elFrames.dataset.kunci === kunci) return;
      elFrames.dataset.kunci = kunci;
      if (st.sumber === 'file') elFrames.innerHTML = st.frames.map((x) => `<img src="${x.src}" alt="">`).join('');
      else elFrames.innerHTML = st.info ? Array.from({ length: 8 }, () => `<img src="${esc(st.info.thumbnail)}" alt="" referrerpolicy="no-referrer">`).join('') : '';
    }
    form.video.addEventListener('change', () => bacaFile(form.video.files[0]));
    ['dragenter', 'dragover'].forEach((n) => elDrop.addEventListener(n, () => elDrop.classList.add('seret')));
    ['dragleave', 'drop'].forEach((n) => elDrop.addEventListener(n, () => elDrop.classList.remove('seret')));

    // ----- Timeline rentang: jendela bisa digeser, tepinya ditarik untuk mengubah durasi -----
    function gambarTimeline(r) {
      const total = totalVideo();
      const tampil = !!total && !otomatis();
      elTimeline.hidden = !tampil;
      if (!tampil) return;
      gambarFrames();
      const m = Number.isFinite(r.mulai) ? Math.min(Math.max(0, r.mulai), total) : 0;
      const d = Number.isFinite(r.durasi) ? Math.max(0, Math.min(r.durasi, total - m)) : 0;
      elJendela.style.left = `${(m / total) * 100}%`;
      elJendela.style.width = `${(d / total) * 100}%`;
      $('#pt-tirai-kiri', form).style.width = `${(m / total) * 100}%`;
      $('#pt-tirai-kanan', form).style.width = `${Math.max(0, 1 - (m + d) / total) * 100}%`;
      elJendela.classList.toggle('galat', !!r.galat);
      elJendela.classList.toggle('sempit', d / total < 0.14);
      $('#pt-label', form).textContent = `${formatWaktu(m)} – ${formatWaktu(m + d)}`;
      const elLabel = $('#pt-label', form);
      const lebarTrack = elTrack.clientWidth;
      const tengah = ((m + d / 2) / total) * lebarTrack;
      const separuh = elLabel.offsetWidth / 2;
      elLabel.dataset.tepi = tengah < separuh ? 'kiri' : tengah > lebarTrack - separuh ? 'kanan' : '';
      elJendela.setAttribute('aria-valuemin', '0');
      elJendela.setAttribute('aria-valuemax', String(Math.round(total)));
      elJendela.setAttribute('aria-valuenow', String(Math.round(m)));
      elJendela.setAttribute('aria-valuetext', `Mulai ${formatWaktu(m)}, durasi ${Math.round(d * 10) / 10} detik`);
      $('#pt-total', form).textContent = formatWaktu(total);
    }
    elTrack.addEventListener('pointerdown', (e) => {
      const total = totalVideo();
      if (!total || e.button !== 0) return;
      e.preventDefault();
      elJendela.focus({ preventScroll: true });
      const rect = elTrack.getBoundingClientRect();
      const keT = (x) => Math.min(total, Math.max(0, ((x - rect.left) / rect.width) * total));
      const r = bacaRentang();
      const minD = Math.min(1, total);
      const d0 = Math.min(Math.max(minD, Number.isFinite(r.durasi) ? r.durasi : 30), 90, total);
      let m0 = Math.min(Math.max(0, Number.isFinite(r.mulai) ? r.mulai : 0), total - d0);
      const pegang = e.target.closest('[data-pegang]');
      const jenis = pegang ? pegang.dataset.pegang : 'geser';
      const t0 = keT(e.clientX);
      if (!pegang && !e.target.closest('#pt-jendela')) {
        m0 = Math.min(Math.max(0, bulatWaktu(t0 - d0 / 2)), total - d0);
        aturRentang(m0, d0);
      }
      const akhir0 = m0 + d0;
      const v = $('video.pt-utama', prev);
      st.seret = true;
      if (v) v.pause();
      elTrack.setPointerCapture(e.pointerId);
      elTrack.classList.add('seret');
      const intip = (t) => { if (v && v.readyState >= 1) v.currentTime = Math.min(Math.max(0, t), total - 0.05); };
      const gerak = (ev) => {
        const t = keT(ev.clientX);
        if (jenis === 'geser') {
          const m = Math.min(Math.max(0, bulatWaktu(m0 + (t - t0))), total - d0);
          aturRentang(m, d0);
          intip(m);
        } else if (jenis === 'kiri') {
          const m = Math.min(Math.max(0, akhir0 - 90, bulatWaktu(t)), akhir0 - minD);
          aturRentang(m, akhir0 - m);
          intip(m);
        } else {
          const a = Math.min(Math.max(m0 + minD, bulatWaktu(t)), m0 + 90, total);
          aturRentang(m0, a - m0);
          intip(a - 0.1);
        }
      };
      const selesai = () => {
        elTrack.removeEventListener('pointermove', gerak);
        elTrack.removeEventListener('pointerup', selesai);
        elTrack.removeEventListener('pointercancel', selesai);
        elTrack.classList.remove('seret');
        st.seret = false;
        const r2 = bacaRentang();
        if (v && Number.isFinite(r2.mulai)) { v.currentTime = r2.mulai; if (pv.main) v.play().catch(() => {}); }
      };
      elTrack.addEventListener('pointermove', gerak);
      elTrack.addEventListener('pointerup', selesai);
      elTrack.addEventListener('pointercancel', selesai);
    });
    elJendela.addEventListener('keydown', (e) => {
      const total = totalVideo();
      const r = bacaRentang();
      if (!total || !Number.isFinite(r.mulai) || !Number.isFinite(r.durasi)) return;
      const lk = e.shiftKey ? 5 : 1;
      let m = r.mulai;
      let d = Math.min(r.durasi, total);
      if (e.key === 'ArrowLeft') m -= lk;
      else if (e.key === 'ArrowRight') m += lk;
      else if (e.key === 'ArrowUp') d += lk;
      else if (e.key === 'ArrowDown') d -= lk;
      else if (e.key === 'Home') m = 0;
      else if (e.key === 'End') m = total;
      else return;
      e.preventDefault();
      d = Math.min(Math.max(Math.min(1, total), d), 90, total);
      aturRentang(Math.min(Math.max(0, m), total - d), d);
      const v = $('video.pt-utama', prev);
      if (v) v.currentTime = Math.min(Math.max(0, m), total - d);
    });

    // ----- Chip durasi cepat -----
    $$('[data-durasi]', form).forEach((b) => {
      b.onclick = () => {
        const total = totalVideo();
        const d = total ? Math.min(+b.dataset.durasi, Math.floor(total * 10) / 10) : +b.dataset.durasi;
        const r = bacaRentang();
        const m = Number.isFinite(r.mulai) ? r.mulai : 0;
        aturRentang(total ? Math.min(m, Math.max(0, total - d)) : m, d);
      };
    });
    function gambarChip(r) {
      const total = totalVideo();
      $$('[data-durasi]', form).forEach((b) => {
        const n = +b.dataset.durasi;
        b.classList.toggle('dipilih', Number.isFinite(r.durasi) && Math.abs(r.durasi - n) < 0.05);
        b.disabled = !!total && n > total + 0.5;
      });
    }

    // ----- Stepper banner, status tiap langkah, dan ringkasan di bar kirim -----
    const LABEL_GAYA = Object.fromEntries(App.gayaSubtitle.map(([id, nama]) => [id, nama]));
    function perbaruiAlur(r) {
      const siap1 = st.sumber === 'file' ? !!st.file : !!st.info;
      const siap2 = siap1 && !r.galat;
      const izin = form.izin.checked;
      const sinematik = $('#sinematik', form).checked;
      $('#pt-info-sumber', ctx.el).textContent = st.sumber === 'file' ? 'File perangkat' : 'YouTube';
      $('#pt-info-durasi', ctx.el).textContent = r.galat ? 'Periksa rentang' : `${otomatis() ? `${st.jumlah} × ` : ''}${+r.durasi.toFixed(1)} dtk`;
      $('#pt-info-gaya', ctx.el).textContent = LABEL_GAYA[st.subGaya];
      $('#pt-info-efek', ctx.el).textContent = sinematik ? 'Aktif' : 'Nonaktif';
      const tahap = [siap1, siap2, siap2 && izin];
      $$('.potong-alur > div', ctx.el).forEach((el, i) => {
        el.classList.toggle('beres', tahap[i]);
        el.classList.toggle('kini', !tahap[i] && tahap.slice(0, i).every(Boolean));
      });
      const langkah = { 1: siap1, 2: siap2, 3: siap2, 4: izin };
      $$('.pt-langkah', form).forEach((el) => el.classList.toggle('beres', !!langkah[el.dataset.langkah]));
      let teks;
      if (!siap1) teks = `<b>Belum ada video</b><span>${st.sumber === 'file' ? 'Pilih atau seret video ke langkah 01.' : 'Tempel link YouTube lalu klik “Ambil video”.'}</span>`;
      else if (r.galat) teks = `<b class="galat">Periksa rentang klip</b><span>${esc(r.galat)}</span>`;
      else {
        const rentang = otomatis() ? `${st.jumlah} opsi × ${Math.round(r.durasi * 10) / 10} dtk` : `✂ ${formatWaktu(r.mulai)}–${formatWaktu(r.mulai + r.durasi)} · ${Math.round(r.durasi * 10) / 10} dtk`;
        teks = `<b>${rentang}</b><span>Subtitle ${LABEL_GAYA[st.subGaya].toLowerCase()}${sinematik ? ' · Sinematik' : ''}${izin ? ' · Siap diproses' : ' · Centang izin di langkah 04'}</span>`;
      }
      $('#pt-ringkas', form).innerHTML = teks;
    }
    form.izin.addEventListener('change', () => { $('#pt-izin', form).classList.remove('perlu'); perbaruiAlur(bacaRentang()); });
    $('#sinematik', form).addEventListener('change', () => perbaruiAlur(bacaRentang()));

    // ----- Pratinjau langsung 9:16 (perkiraan tampilan; hasil akhir tetap dirender server) -----
    const CONTOH_SUB = 'Ini contoh subtitle yang akan tampil di klip kamu nanti';
    const PASTEL = ['#ffd58b', '#9fe3c8', '#ffb3c7', '#b7c8ff', '#ffc89e'];
    function rentangAman() {
      const r = bacaRentang();
      const total = totalVideo() || Infinity;
      const durasi = Number.isFinite(r.durasi) && r.durasi > 0 ? Math.min(r.durasi, 90, total) : 30;
      const mulai = !otomatis() && Number.isFinite(r.mulai) && r.mulai >= 0 ? Math.min(r.mulai, Math.max(0, total - durasi)) : 0;
      return { mulai, durasi };
    }
    function aturBingkai() {
      const layar = $('.pt-layar', prev);
      if (!layar) return;
      const isi = st.sumber === 'file' ? !!st.file && st.file.w / st.file.h <= 0.8 : ['kiri', 'tengah', 'kanan'].includes(st.reframe);
      layar.dataset.bingkai = isi ? 'isi' : 'utuh';
      layar.dataset.posisi = st.sumber === 'youtube' ? st.reframe : 'tengah';
    }
    function gambarSub(t) {
      const el = $('.pt-sub', prev);
      if (!el) return;
      const kata = st.kataSub || (st.kataSub = (form.transkrip.value.trim() || CONTOH_SUB).split(/\s+/).filter(Boolean).slice(0, 80));
      const GAYA_PRATINJAU = { biasa: [6, 2.6], karaoke: [3, 1.3], tegas: [2, 0.9], neon: [3, 1.5], ketik: [4, 2.2], paduan: [4, 2], tangga: [3, 1.6], maroon: [3, 1.5], klasik: [4, 2.2], manis: [3, 1.4], jumbo: [1, 0.55], kinetik: [5, 2.6], coret: [3, 1.6] };
      const [per, lama] = GAYA_PRATINJAU[st.subGaya] || [4, 1.9];
      const jumlah = Math.ceil(kata.length / per);
      const g = Math.floor(t / lama) % jumlah;
      const grup = kata.slice(g * per, g * per + per);
      const w = Math.min(grup.length - 1, Math.floor(((t % lama) / lama) * grup.length));
      const kunci = `${st.subGaya}|${g}|${['karaoke', 'ketik', 'paduan', 'tangga', 'maroon', 'klasik', 'kinetik', 'coret'].includes(st.subGaya) ? w : ''}|${kata.length}`;
      if (el.dataset.k === kunci) return;
      el.dataset.k = kunci;
      el.className = `pt-sub gaya-${st.subGaya}`;
      if (el.dataset.g !== String(g)) { el.dataset.g = String(g); el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; }
      if (st.subGaya === 'estetik') {
        let iu = 0;
        grup.forEach((k, i) => { if (k.length > grup[iu].length) iu = i; });
        const warna = PASTEL[g % PASTEL.length];
        el.innerHTML = `${iu ? `<i>${esc(grup.slice(0, iu).join(' '))}</i>` : ''}<b style="color:${warna}">${esc(grup[iu])}</b>${iu < grup.length - 1 ? `<i>${esc(grup.slice(iu + 1).join(' '))}</i>` : ''}`;
        el.dataset.tata = g % 2 ? 'b' : 'a';
      } else if (st.subGaya === 'karaoke') {
        el.innerHTML = `<span>${grup.map((k, i) => (i === w ? `<mark>${esc(k)}</mark>` : esc(k))).join(' ')}</span>`;
      } else if (st.subGaya === 'tegas') {
        const bersih = grup.map((k) => k.toUpperCase().replace(/[.,;:]+$/, ''));
        let iu = 0;
        bersih.forEach((k, i) => { if (k.length > bersih[iu].length) iu = i; });
        if (bersih.length === 1 && g % 2 === 0) iu = -1;
        el.innerHTML = `<span>${bersih.map((k, i) => (i === iu ? `<em>${esc(k)}</em>` : esc(k))).join(' ')}</span>`;
      } else if (st.subGaya === 'neon') {
        el.innerHTML = `<span style="--neon:${['#FF4FD8', '#38E8FF', '#B6FF5C'][g % 3]}">${esc(grup.join(' ').toLowerCase().replace(/[.,;:]+$/, ''))}</span>`;
      } else if (st.subGaya === 'ketik') {
        el.innerHTML = `<span>${grup.map((k, i) => (i < w ? esc(k) : i === w ? `<em>${esc(k)}</em>` : `<s>${esc(k)}</s>`)).join(' ')}</span>`;
      } else if (st.subGaya === 'tangga') {
        el.innerHTML = `<span>${grup.map((k, i) => `<b${i > w ? ' class="menunggu"' : ''}>${esc(k)}</b>`).join(' ')}</span>`;
        const baris = el.firstElementChild;
        if (el.clientWidth && baris.offsetWidth > el.clientWidth) baris.style.fontSize = `${6.4 * el.clientWidth / baris.offsetWidth}cqw`;
      } else if (st.subGaya === 'paduan') {
        const bersih = grup.map((k) => k.replace(/[.,;:!?]+$/, ''));
        const n = bersih.length < 2 ? 0 : Math.floor(bersih.length / 2);
        const tulis = (k, i) => (i <= w ? esc(k) : `<s>${esc(k)}</s>`);
        el.innerHTML = `${n ? `<i>${bersih.slice(0, n).map((k, i) => tulis(k.toLowerCase(), i)).join(' ')}</i>` : ''}<span>${bersih.slice(n).map((k, i) => tulis(k.toUpperCase(), n + i)).join(' ')}</span>`;
      } else if (st.subGaya === 'maroon') {
        el.innerHTML = `<span>${grup.map((k, i) => { const K = esc(k.toUpperCase().replace(/[.,;:]+$/, '')); return i < w ? K : i === w ? `<mark>${K}</mark>` : `<s>${K}</s>`; }).join(' ')}</span>`;
      } else if (st.subGaya === 'klasik') {
        el.innerHTML = `<span>${grup.map((k, i) => (i <= w ? esc(k) : `<s>${esc(k)}</s>`)).join(' ')}</span>`;
      } else if (st.subGaya === 'manis') {
        el.innerHTML = `<span style="--manis:${['#FF5C8A', '#8B5CF6', '#FF8A1F'][g % 3]}">${esc(grup.join(' ').toLowerCase().replace(/[.,;:]+$/, ''))}</span>`;
      } else if (st.subGaya === 'jumbo') {
        el.innerHTML = `<span>${esc(grup.join(' ').toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}%]+$/gu, ''))}</span>`;
        const baris = el.firstElementChild;
        if (el.clientWidth && baris.offsetWidth > el.clientWidth) baris.style.fontSize = `${19 * el.clientWidth / baris.offsetWidth}cqw`;
      } else if (st.subGaya === 'kinetik') {
        const n = grup.length;
        const nAtas = n >= 4 ? n - 3 : n >= 2 ? 1 : 0;
        const tampil = (k, i) => (i <= w ? esc(k) : `<s>${esc(k)}</s>`);
        const bersih = (k) => k.replace(/[.,;:!?]+$/, '').toLowerCase() || k;
        el.innerHTML = `<span>${nAtas ? `<i>${grup.slice(0, nAtas).map(tampil).join(' ')}</i>` : ''}<b>${tampil(bersih(grup[nAtas]), nAtas)}</b>${n >= 3 ? `<em>${tampil(bersih(grup[nAtas + 1]), nAtas + 1)}</em>` : ''}${n >= 4 ? `<i>${tampil(grup[n - 1], n - 1)}</i>` : ''}</span>`;
        const blok = el.firstElementChild;
        if (el.clientWidth && blok.offsetWidth > el.clientWidth) blok.style.fontSize = `${19 * el.clientWidth / blok.offsetWidth}cqw`;
      } else if (st.subGaya === 'coret') {
        const huruf = (k, i) => (i % 2 ? k.toLowerCase() : k.toUpperCase().replace(/[OE]/g, (h) => h.toLowerCase()));
        const kata = grup.map((k, i) => {
          const t = esc(huruf(k.replace(/[.,;:]+$/, '') || k, i));
          return i <= w ? t : `<s>${t}</s>`;
        });
        const n1 = kata.length >= 2 ? Math.floor(kata.length / 2) : kata.length;
        el.innerHTML = `<span>${kata.slice(0, n1).join(' ')}${n1 < kata.length ? `<br>${kata.slice(n1).join(' ')}` : ''}</span>`;
        const blok = el.firstElementChild;
        if (el.clientWidth && blok.offsetWidth > el.clientWidth) blok.style.fontSize = `${13 * el.clientWidth / blok.offsetWidth}cqw`;
      } else {
        el.innerHTML = `<span>${esc(grup.join(' '))}</span>`;
      }
    }
    function detak() {
      pv.raf = requestAnimationFrame(detak);
      const layar = $('.pt-layar', prev);
      if (!layar) return;
      const r = rentangAman();
      const v = $('video.pt-utama', prev);
      let t;
      if (v) {
        if (!st.seret && v.readyState >= 1 && (v.currentTime < r.mulai - 0.3 || v.currentTime >= r.mulai + r.durasi - 0.03)) v.currentTime = r.mulai;
        t = Math.min(r.durasi, Math.max(0, v.currentTime - r.mulai));
        if (st.frames.length) {
          let iDek = 0;
          st.frames.forEach((x, i) => { if (Math.abs(x.t - v.currentTime) < Math.abs(st.frames[iDek].t - v.currentTime)) iDek = i; });
          const latar = $('.pt-latar', prev);
          if (latar && latar.dataset.i !== String(iDek)) { latar.dataset.i = String(iDek); latar.src = st.frames[iDek].src; }
        }
        const total = totalVideo();
        if (total) { elPlayhead.hidden = elTimeline.hidden; elPlayhead.style.left = `${(v.currentTime / total) * 100}%`; }
      } else {
        t = pv.main ? (((performance.now() - pv.t0) / 1000) % r.durasi) : pv.waktu % r.durasi;
        elPlayhead.hidden = true;
      }
      $('.pt-bar i', prev).style.width = `${(t / r.durasi) * 100}%`;
      const waktu = `${formatWaktu(t)} / ${formatWaktu(r.durasi)}`;
      const elW = $('.pt-waktu', prev);
      if (elW.textContent !== waktu) elW.textContent = waktu;
      gambarSub(t);
    }
    function aturMain(main) {
      const v = $('video.pt-utama', prev);
      if (!main && !v) pv.waktu = ((performance.now() - pv.t0) / 1000);
      if (main && !v) pv.t0 = performance.now() - pv.waktu * 1000;
      pv.main = main;
      if (v) { if (main) v.play().catch(() => {}); else v.pause(); }
      const b = $('.pt-putar', prev);
      if (b) { b.textContent = main ? '❚❚' : '▶'; b.setAttribute('aria-label', main ? 'Jeda pratinjau' : 'Putar pratinjau'); }
    }
    function gambarPratinjau() {
      if (st.hasil) return;
      const f = st.sumber === 'file' && st.file && st.file.durasi && !st.file.galat ? st.file : null;
      const yt = st.sumber === 'youtube' ? st.info : null;
      if (!f && !yt) {
        cancelAnimationFrame(pv.raf);
        elPlayhead.hidden = true;
        prev.classList.remove('langsung');
        if (prev.dataset.mode !== 'ilustrasi') { prev.dataset.mode = 'ilustrasi'; prev.innerHTML = ilustrasi; }
        return;
      }
      const kunci = f ? f.url : yt.url;
      if (prev.dataset.mode !== kunci) {
        prev.dataset.mode = kunci;
        prev.classList.add('langsung');
        prev.innerHTML = `<div class="pt-hp"><div class="pt-layar">
            <img class="pt-latar" alt="" aria-hidden="true"${yt ? ` src="${esc(yt.thumbnail)}" referrerpolicy="no-referrer"` : ''}>
            ${f ? `<video class="pt-utama" src="${f.url}" muted playsinline preload="auto"></video>` : `<img class="pt-utama" src="${esc(yt.thumbnail)}" alt="" referrerpolicy="no-referrer">`}
            <div class="pt-sub" aria-hidden="true"></div>
            <div class="pt-bar"><i></i></div>
          </div></div>
          <div class="pt-kontrol"><button type="button" class="pt-putar"></button><span class="pt-waktu">0:00</span>${f ? '<button type="button" class="pt-suara" aria-label="Nyalakan suara" title="Suara">🔇</button>' : ''}</div>
          <small class="pt-catatan">${f ? 'Perkiraan tampilan · diputar berulang di rentang klip' : 'Perkiraan tampilan dari thumbnail video'}</small>`;
        $('.pt-putar', prev).onclick = () => aturMain(!pv.main);
        const suara = $('.pt-suara', prev);
        if (suara) suara.onclick = () => { const v = $('video.pt-utama', prev); v.muted = !v.muted; suara.textContent = v.muted ? '🔇' : '🔊'; suara.setAttribute('aria-label', v.muted ? 'Nyalakan suara' : 'Matikan suara'); };
        const v = $('video.pt-utama', prev);
        if (v) v.addEventListener('loadedmetadata', () => { v.currentTime = rentangAman().mulai; }, { once: true });
        pv.waktu = 0;
        aturMain(true);
        cancelAnimationFrame(pv.raf);
        pv.raf = requestAnimationFrame(detak);
      }
      aturBingkai();
    }
    const pratinjauAsli = () => { st.hasil = false; prev.classList.remove('ada-video'); prev.dataset.mode = ''; gambarPratinjau(); };
    const tampilkanPratinjau = (id) => {
      st.hasil = true;
      cancelAnimationFrame(pv.raf);
      elPlayhead.hidden = true;
      prev.classList.remove('langsung');
      prev.classList.add('ada-video');
      prev.dataset.mode = 'hasil';
      prev.innerHTML = `<video class="yt-video" controls playsinline preload="metadata" poster="/api/proyek/${esc(id)}/poster" src="/api/proyek/${esc(id)}/pratinjau"></video>`;
    };

    // ----- Tab sumber video: Upload file | Link YouTube -----
    const gantiSumber = (s) => {
      st.sumber = s;
      $$('[data-sumber]', form).forEach((b) => { const on = b.dataset.sumber === s; b.classList.toggle('dipilih', on); b.setAttribute('aria-selected', String(on)); });
      $$('[data-panel]', form).forEach((p) => { p.hidden = p.dataset.panel !== s; });
      form.video.required = s === 'file';
      $('#ket-sumber', form).textContent = s === 'file' ? 'Upload dari perangkat · MP4, MOV, atau WebM' : 'Tempel link · youtube.com, youtu.be, atau shorts';
      perbaruiMode();
      gambarPratinjau();
    };
    $$('[data-sumber]', form).forEach((b) => { b.onclick = () => gantiSumber(b.dataset.sumber); });

    // ----- Mode YouTube: pilihkan otomatis (beberapa opsi) | atur sendiri -----
    const otomatis = () => st.sumber === 'youtube' && st.mode === 'otomatis';
    function perbaruiMode() {
      const oto = otomatis();
      $$('[data-mode]', form).forEach((b) => { const on = b.dataset.mode === st.mode; b.classList.toggle('dipilih', on); b.setAttribute('aria-checked', String(on)); });
      $$('[data-jumlah]', form).forEach((b) => { const on = +b.dataset.jumlah === st.jumlah; b.classList.toggle('dipilih', on); b.setAttribute('aria-checked', String(on)); });
      $('#yt-jumlah-wrap', form).hidden = st.mode !== 'otomatis';
      const ketMode = $('#yt-mode-ket', form);
      ketMode.className = 'yt-mode-ket' + (st.mode === 'otomatis' ? ' oto' : '');
      ketMode.innerHTML = st.mode === 'otomatis'
        ? `<span class="ymk-judul">AI memilih ${st.jumlah} bagian berdasarkan</span><ul class="ymk-daftar">${['🔥 Paling sering diputar ulang', '💬 Padat ucapan', '🎣 Pembuka bikin penasaran', '✂️ Berhenti di ujung kalimat', '🚫 Tanpa intro & outro'].map((k) => `<li>${k}</li>`).join('')}</ul>`
        : '<span class="ymk-judul">Atur sendiri</span><p>Geser jendela pada timeline atau ketik titik mulai dan durasi klip.</p>';
      $('#isian-mulai', form).hidden = oto;
      $('#isian-transkrip', form).hidden = oto;
      $('#pt-ket-langkah2', form).textContent = oto ? 'Kami carikan bagian terbaiknya — kamu cukup tentukan durasi tiap opsi.' : 'Geser jendela pada timeline atau ketik titik mulai & durasinya.';
      $('.potong-rentang', form).classList.toggle('satu', oto);
      $('#judul-durasi', form).innerHTML = oto ? 'Durasi tiap opsi <small>detik · maks. 90</small>' : 'Durasi klip <small>maks. 90 detik</small>';
      $('#teks-kirim', form).textContent = oto ? `Pilihkan & buat ${st.jumlah} opsi klip` : 'Potong & buat 9:16';
      perbaruiRentang();
      perbaruiTombolSub();
    }
    $$('[data-mode]', form).forEach((b) => { b.onclick = () => { st.mode = b.dataset.mode; perbaruiMode(); }; });
    $$('[data-jumlah]', form).forEach((b) => { b.onclick = () => { st.jumlah = +b.dataset.jumlah; perbaruiMode(); }; });

    // ----- Rentang klip: detik atau mm:ss -----
    const bacaRentang = () => {
      const mulai = otomatis() || form.mulai.value.trim() === '' ? 0 : uraiWaktu(form.mulai.value);
      const durasi = uraiWaktu(form.durasi.value);
      const maksVideo = totalVideo();
      let galat = '';
      if (!Number.isFinite(mulai) || mulai < 0) galat = '"Mulai dari" harus berupa detik (mis. 75) atau mm:ss (mis. 1:15).';
      else if (!Number.isFinite(durasi) || durasi <= 0) galat = '"Durasi klip" harus berupa detik (mis. 30) atau mm:ss (mis. 0:30).';
      else if (durasi < 1) galat = 'Durasi klip minimal 1 detik.';
      else if (durasi > 90) galat = 'Durasi klip maksimal 90 detik.';
      else if (maksVideo && mulai >= maksVideo) galat = `"Mulai dari" melewati akhir video (${formatWaktu(maksVideo)}).`;
      else if (maksVideo && mulai + durasi > maksVideo + 0.5) galat = otomatis() ? `Video hanya ${formatWaktu(maksVideo)} — durasi tiap opsi maksimal ${Math.floor(maksVideo)} detik.` : `Klip melewati akhir video. Dari ${formatWaktu(mulai)}, durasi maksimal ${Math.floor(maksVideo - mulai)} detik.`;
      return { mulai, durasi, galat };
    };
    function perbaruiRentang() {
      const r = bacaRentang();
      const el = $('#ket-rentang', form);
      el.className = 'potong-rentang-ket' + (r.galat ? ' galat' : '');
      gambarTimeline(r);
      gambarChip(r);
      gambarGeser(r);
      perbaruiAlur(r);
      if (r.galat) { el.innerHTML = `<span class="rk-ikon" aria-hidden="true">⚠️</span><span>${esc(r.galat)}</span>`; return r; }
      if (otomatis()) {
        const d = +r.durasi.toFixed(1);
        el.innerHTML = `<span class="rk-blok" aria-hidden="true">${'<i></i>'.repeat(st.jumlah)}</span><span class="rk-teks"><b>${st.jumlah} opsi × ${d} detik</b><small>Titik mulai tiap opsi dipilih otomatis · total ± ${formatWaktu(st.jumlah * d)} untuk ditinjau</small></span>`;
        return r;
      }
      el.innerHTML = Number.isFinite(r.mulai) && Number.isFinite(r.durasi)
        ? `<span class="rk-ikon" aria-hidden="true">✂️</span><span class="rk-teks"><b>Klip ${formatWaktu(r.mulai)} – ${formatWaktu(r.mulai + r.durasi)}</b><small>${+r.durasi.toFixed(1)} detik akan dipotong dan diberi subtitle</small></span>`
        : '';
      return r;
    }
    function gambarGeser(r) {
      const geser = $('#pt-geser-durasi', form);
      const total = totalVideo();
      const maks = total ? Math.max(1, Math.min(90, Math.floor(total))) : 90;
      geser.max = String(maks);
      $('#pt-geser-maks', form).textContent = `${maks} dtk`;
      if (Number.isFinite(r.durasi)) geser.value = String(Math.round(Math.min(maks, Math.max(1, r.durasi))));
      geser.style.setProperty('--isi', `${((+geser.value - 1) / Math.max(1, maks - 1)) * 100}%`);
    }
    $('#pt-geser-durasi', form).oninput = (e) => {
      const total = totalVideo();
      const d = +e.target.value;
      const r = bacaRentang();
      const m = Number.isFinite(r.mulai) ? r.mulai : 0;
      aturRentang(total ? Math.min(m, Math.max(0, total - d)) : m, d);
    };
    form.mulai.oninput = perbaruiRentang;
    form.durasi.oninput = perbaruiRentang;

    // ----- Info video YouTube -----
    const KET_REFRAME = {
      otomatis: 'Video tegak mengisi layar; video mendatar tampil utuh di atas latar buram.',
      blur: 'Seluruh frame terlihat, sisa ruang diisi versi buram videonya.',
      kiri: 'Mengisi penuh layar 9:16, fokus ke sisi kiri video.',
      tengah: 'Mengisi penuh layar 9:16, fokus ke tengah video.',
      kanan: 'Mengisi penuh layar 9:16, fokus ke sisi kanan video.',
    };
    const pilihReframe = (v) => {
      st.reframe = v;
      $$('[data-reframe]', form).forEach((b) => { const on = b.dataset.reframe === v; b.classList.toggle('dipilih', on); b.setAttribute('aria-checked', String(on)); });
      $('#yt-reframe-ket', form).textContent = KET_REFRAME[v];
      const th = $('.yt-thumb', elInfo);
      if (th) th.dataset.reframe = v;
      aturBingkai();
    };
    $$('[data-reframe]', form).forEach((b) => { b.onclick = () => pilihReframe(b.dataset.reframe); });

    // ----- Gaya subtitle -----
    const KET_SUBGAYA = {
      estetik: 'Huruf kecil di tengah layar, perpaduan italic serif & huruf tebal. Tata letak berganti tiap tampilan, kata utama diberi warna pastel.',
      karaoke: '3–4 kata per tampilan, teks putih tebal; kata yang diucapkan disorot kotak hijau (atau warna merek).',
      tegas: '1–2 kata KAPITAL besar bergaris hitam yang muncul memantul, kata utama berwarna kuning. Cocok untuk konten motivasi & edukasi.',
      neon: 'Huruf bulat bercahaya warna-warni seperti lampu neon, menyala berkedip saat muncul. Cocok untuk konten malam, musik & gaming.',
      ketik: 'Kartu gelap di bawah layar, kata muncul satu per satu tepat saat diucapkan seperti diketik. Kata terbaru berwarna kuning.',
      paduan: 'Dua baris bergaya judul poster: baris pertama tulisan tangan kuas putih yang muncul kata demi kata, baris kedua huruf KAPITAL tinggi ramping krem di atas pita gelap yang menyala saat diucapkan.',
      biasa: 'Subtitle klasik di bagian bawah dengan kotak hitam per baris.',
      tangga: 'Hingga tiga kata muncul mengikuti ucapan. Setiap kata berada satu tingkat lebih tinggi, dari putih ke hijau mint lalu biru muda.',
      maroon: 'Hanya dua warna: putih dan merah maroon. Pita maroon dengan kata KAPITAL putih; kata yang sedang diucapkan dibalik jadi kotak putih berhuruf maroon.',
      klasik: 'Huruf serif putih yang elegan. Kata muncul memudar satu per satu tepat saat diucapkan. Cocok untuk quotes, puisi & konten sinematik.',
      manis: 'Tulisan bulat huruf kecil, putih bergaris tebal pink/ungu/oranye yang muncul memantul. Cocok untuk vlog, kuliner & konten santai.',
      jumbo: 'Satu kata per tampilan dengan huruf kecil tebal raksasa berwarna kuning limau, tanpa kotak. Kata berganti tepat saat diucapkan. Cocok untuk travel, sinematik & musik.',
      kinetik: 'Tipografi bertumpuk seperti poster kutipan: baris kecil putih di atas, satu kata putih raksasa, kata kuas merah yang menumpang di kanan, lalu baris kecil di bawah. Tiap kata muncul saat diucapkan.',
      coret: 'Tulisan tangan spidol berwarna ungu muda seperti judul poster film, huruf besar-kecil bercampur (NoTHING ever DoeS), dua baris di tengah. Tiap kata muncul saat diucapkan.',
    };
    const pilihSubGaya = (v) => {
      st.subGaya = v;
      $$('[data-subgaya]', form).forEach((b) => { const on = b.dataset.subgaya === v; b.classList.toggle('dipilih', on); b.setAttribute('aria-checked', String(on)); });
      $('#sub-gaya-ket', form).textContent = KET_SUBGAYA[v];
      const sub = $('.pt-sub', prev);
      if (sub) sub.dataset.k = '';
      perbaruiAlur(bacaRentang());
    };
    $$('[data-subgaya]', form).forEach((b) => { b.onclick = () => pilihSubGaya(b.dataset.subgaya); });
    pilihSubGaya(st.subGaya);

    // ----- HP contoh sebelum ada video: subtitle gaya terpilih, notifikasi bergantian, tips bergilir -----
    const NOTIF = ['<b>＋</b> 58 pengikut baru', '<b>🔥</b> Masuk FYP', '<b>💬</b> “Mau dong kak!”', '<b>🛒</b> 12 orang cek produk'];
    const TIPS = [
      'Klip 15–30 detik lebih mudah ditonton sampai habis.',
      'Mulai klip dari kalimat yang bikin penasaran di 3 detik pertama.',
      'Tempel transkrip sendiri supaya subtitle bebas salah ketik.',
      'Video YouTube panjang? Pakai "Pilihkan otomatis" untuk dapat 3–5 klip terbaik.',
      'Coba gaya Tegas untuk motivasi, Neon untuk musik, dan Paduan untuk konten sinematik.',
    ];
    const tickDemo = () => {
      if (prev.classList.contains('langsung') || !$('.potong-device', prev)) return;
      const t = (performance.now() - demo.t0) / 1000;
      gambarSub(t);
      const nama = $('.potong-gaya-nama', prev);
      const label = $(`[data-subgaya="${st.subGaya}"] > b`, form);
      if (nama && label && nama.textContent !== label.textContent) nama.textContent = label.textContent;
      const suka = $('#potong-jml-suka', prev);
      if (suka) suka.textContent = (1186 + Math.floor(t * 2.4)).toLocaleString('id-ID');
      const n = Math.floor(t / 2.6) % NOTIF.length;
      const el = $('.potong-notif', prev);
      if (el && (n !== demo.notif || !el.innerHTML)) {
        demo.notif = n;
        el.innerHTML = NOTIF[n];
        el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
      }
    };
    const elTips = $('#potong-tips-teks', ctx.el);
    const elTitik = $('#potong-tips-titik', ctx.el);
    elTitik.innerHTML = TIPS.map((_, i) => `<button type="button" aria-label="Tips ${i + 1}"></button>`).join('');
    const tampilTip = (i) => {
      demo.tip = (i + TIPS.length) % TIPS.length;
      elTips.textContent = TIPS[demo.tip];
      elTips.style.animation = 'none'; void elTips.offsetWidth; elTips.style.animation = '';
      $$('button', elTitik).forEach((b, j) => b.classList.toggle('aktif', j === demo.tip));
    };
    const putarTips = () => { clearInterval(demo.timerTips); demo.timerTips = setInterval(() => tampilTip(demo.tip + 1), 6000); };
    $$('button', elTitik).forEach((b, j) => { b.onclick = () => { tampilTip(j); putarTips(); }; });
    tampilTip(0);
    putarTips();
    demo.timer = setInterval(tickDemo, 120);
    tickDemo();

    const kartuInfo = (v) => `<div class="yt-kartu">
        <div class="yt-thumb" data-reframe="${esc(st.reframe)}"><img src="${esc(v.thumbnail)}" alt="" referrerpolicy="no-referrer" loading="lazy"><span class="yt-jendela" aria-hidden="true"></span><span class="yt-durasi">${esc(formatWaktu(v.duration))}</span></div>
        <div class="yt-meta"><b title="${esc(v.title)}">${esc(v.title)}</b><span>${esc(v.channel || 'Channel tidak diketahui')}</span>
          <span class="yt-chip"><i>⏱ ${esc(formatWaktu(v.duration))}</i>${v.subtitle && v.subtitle.tersedia ? `<i>💬 Subtitle ${v.subtitle.otomatis ? 'otomatis' : 'tersedia'}</i>` : '<i>Tanpa subtitle</i>'}</span></div>
        <button type="button" class="kecil yt-ganti" title="Ganti video">✕</button></div>`;

    async function ambilInfo() {
      const url = elUrl.value.trim();
      if (!url) { elInfo.innerHTML = '<div class="galat-kotak kecil">Tempel link YouTube terlebih dahulu.</div>'; elUrl.focus(); return null; }
      if (!/^(https?:\/\/)?((www|m|music)\.)?(youtube\.com\/(watch\?|shorts\/)|youtu\.be\/)/i.test(url)) {
        elInfo.innerHTML = '<div class="galat-kotak kecil">Link tidak valid. Gunakan link youtube.com/watch, youtu.be, atau youtube.com/shorts.</div>';
        return null;
      }
      st.info = null;
      elReframe.hidden = true;
      elInfo.innerHTML = '<div class="yt-memuat"><span class="yt-spinner"></span>Mengambil info video…</div>';
      try {
        const v = await post('/api/youtube/info', { url });
        if (!App.aktif(ctx)) return null;
        st.info = v;
        elInfo.innerHTML = kartuInfo(v);
        $('.yt-ganti', elInfo).onclick = () => { st.info = null; elInfo.innerHTML = ''; elReframe.hidden = true; elUrl.value = ''; elUrl.focus(); perbaruiRentang(); perbaruiTombolSub(); gambarPratinjau(); };
        elReframe.hidden = false;
        pilihReframe(st.reframe);
        perbaruiRentang();
        perbaruiTombolSub();
        gambarPratinjau();
        return v;
      } catch (e) {
        if (App.aktif(ctx)) elInfo.innerHTML = `<div class="galat-kotak kecil">${esc(e.message)}</div>`;
        perbaruiTombolSub();
        return null;
      }
    }
    $('#yt-ambil', form).onclick = (e) => App.sibuk(e.currentTarget, ambilInfo);
    elUrl.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#yt-ambil', form).click(); } };
    elUrl.oninput = () => { if (st.info) { st.info = null; elInfo.innerHTML = ''; elReframe.hidden = true; perbaruiRentang(); perbaruiTombolSub(); gambarPratinjau(); } };

    // ----- Subtitle otomatis dari YouTube (hanya bila kolom transkrip kosong) -----
    function perbaruiTombolSub() {
      const ada = st.sumber === 'youtube' && st.info && !otomatis() && !form.transkrip.value.trim();
      elSub.hidden = !ada;
      if (ada) {
        const s = st.info.subtitle || {};
        $('#yt-ambil-sub', form).disabled = !s.tersedia;
        $('#yt-sub-ket', form).textContent = s.tersedia ? `Jika kolom transkrip dibiarkan kosong, subtitle YouTube dipakai otomatis saat klip dibuat. Waktunya diselaraskan per kata dengan suara${s.otomatis ? ' · teks otomatis, periksa dulu ejaannya' : ''}.` : 'Video ini tidak punya subtitle di YouTube.';
      }
    }
    form.transkrip.addEventListener('input', () => {
      perbaruiTombolSub();
      st.kataSub = null;
      const sub = $('.pt-sub', prev);
      if (sub) sub.dataset.k = '';
    });
    $('#yt-ambil-sub', form).onclick = async (e) => {
      const r = bacaRentang();
      if (r.galat) { App.toast(r.galat, true); return; }
      const hasil = await App.sibuk(e.currentTarget, () => post('/api/youtube/subtitle', { url: st.info.url, start: r.mulai, duration: r.durasi }));
      if (!hasil || !App.aktif(ctx)) return;
      form.transkrip.value = hasil.transkrip;
      perbaruiTombolSub();
      App.toast(`Subtitle ${hasil.otomatis ? 'otomatis ' : ''}(${hasil.bahasa}) dimasukkan ke kolom Transkrip.`);
    };

    // ----- Progres & pratinjau hasil (sumber YouTube) -----
    const TAHAP = [['mengunduh', 'Mengunduh'], ['memotong', 'Memotong'], ['efek', 'Memberi efek'], ['selesai', 'Selesai']];
    const elProses = $('#yt-proses', ctx.el);
    function gambarProses(j) {
      const idx = TAHAP.findIndex(([k]) => k === j.tahap);
      const gagal = j.tahap === 'gagal';
      const kini = gagal ? Math.max(0, TAHAP.findIndex(([k]) => k === st.tahapTerakhir)) : idx;
      elProses.hidden = false;
      elProses.innerHTML = `<div class="yt-proses-kepala"><b>${gagal ? 'Proses gagal' : j.tahap === 'selesai' ? 'Klip siap!' : 'Sedang memproses…'}</b><span>${esc(j.progres)}%</span></div>
        <ol class="yt-tahap">${TAHAP.map(([k, t], i) => `<li class="${i < kini || j.tahap === 'selesai' ? 'beres' : ''}${i === kini && !gagal && j.tahap !== 'selesai' ? ' kini' : ''}${i === kini && gagal ? ' gagal' : ''}"><i>${i < kini || j.tahap === 'selesai' ? '✓' : i === kini && gagal ? '!' : i + 1}</i><span>${t}</span></li>`).join('<li class="yt-panah" aria-hidden="true">→</li>')}</ol>
        <div class="progres${gagal ? ' gagal' : ''}"><div style="width:${Math.max(0, Math.min(100, j.progres))}%"></div></div>
        ${gagal ? `<div class="galat-kotak kecil">${esc(j.galat)}</div><div class="baris"><button type="button" class="kecil" data-ulang>${App.ikon('ulang')}Coba lagi</button></div>` : `<small class="redup">${esc(j.pesan || '')}</small>`}
        ${j.tahap === 'selesai' && j.proyek_id ? `<div class="baris yt-aksi"><a class="tombol utama" href="#/proyek/${esc(j.proyek_id)}">${App.ikon('mata')}Tinjau & setujui untuk mengunduh</a><button type="button" class="kecil" data-baru>Buat klip lain</button></div>` : ''}`;
      if (!gagal) st.tahapTerakhir = j.tahap;
      const ulang = $('[data-ulang]', elProses);
      if (ulang) ulang.onclick = () => form.requestSubmit();
      const baru = $('[data-baru]', elProses);
      if (baru) baru.onclick = () => { elProses.hidden = true; pratinjauAsli(); };
    }
    async function pantauJob(id) {
      clearTimeout(st.timer);
      if (!App.aktif(ctx)) return;
      let j;
      try { j = await get(`/api/youtube/job/${encodeURIComponent(id)}`); } catch (e) {
        if (!App.aktif(ctx)) return;
        gambarProses({ tahap: 'gagal', progres: 0, galat: e.message });
        tombolKirim.disabled = false;
        return;
      }
      if (!App.aktif(ctx)) return;
      gambarProses(j);
      if (j.tahap === 'selesai') { tombolKirim.disabled = false; tampilkanPratinjau(j.proyek_id); App.toast('Klip dari YouTube siap ditinjau.'); return; }
      if (j.tahap === 'gagal') { tombolKirim.disabled = false; return; }
      st.timer = setTimeout(() => pantauJob(id), 1200);
    }

    // ----- "Pilihkan otomatis": beberapa opsi klip dari satu video -----
    const LABEL_TAHAP_KLIP = { antre: 'Menunggu', mengunduh: 'Mengunduh', memotong: 'Memotong', efek: 'Memberi efek', selesai: 'Siap', gagal: 'Gagal' };
    function gambarSorotan(j) {
      const gagal = j.tahap === 'gagal';
      const selesai = j.tahap === 'selesai';
      const sumber = (j.sumber_analisis || []).map((s) => (s === 'paling_diputar' ? '🔥 Paling sering diputar' : '💬 Isi ucapan'));
      elProses.hidden = false;
      elProses.innerHTML = `<div class="yt-proses-kepala"><b>${gagal ? 'Proses gagal' : selesai ? 'Opsi klip siap!' : j.tahap === 'menganalisis' ? 'Mencari bagian terbaik…' : 'Membuat opsi klip…'}</b><span>${esc(j.progres)}%</span></div>
        <div class="progres${gagal ? ' gagal' : ''}"><div style="width:${Math.max(0, Math.min(100, j.progres))}%"></div></div>
        ${gagal ? `<div class="galat-kotak kecil">${esc(j.galat)}</div><div class="baris"><button type="button" class="kecil" data-ulang>${App.ikon('ulang')}Coba lagi</button></div>` : `<small class="redup">${esc(j.pesan || '')}${sumber.length ? ` · Dipilih dari: ${esc(sumber.join(' + '))}` : ''}</small>`}
        <div class="yt-opsi-daftar">${(j.klip || []).map((k) => `<article class="yt-opsi ${esc(k.tahap)}${st.diputar === k.proyek_id && k.proyek_id ? ' diputar' : ''}">
          <div class="yt-opsi-kepala"><b>Opsi ${esc(k.no)}${k.no === 1 ? ' <em>Terbaik</em>' : ''}</b><span>${esc(formatWaktu(k.mulai))}–${esc(formatWaktu(k.mulai + k.durasi))}</span></div>
          ${k.cuplikan ? `<p class="yt-opsi-cuplikan">“${esc(k.cuplikan)}…”</p>` : ''}
          ${(k.alasan || []).length ? `<div class="yt-chip">${k.alasan.slice(0, 3).map((a) => `<i>${esc(a)}</i>`).join('')}</div>` : ''}
          ${k.tahap === 'selesai' && k.proyek_id
            ? `<div class="baris yt-aksi"><button type="button" class="kecil" data-putar="${esc(k.proyek_id)}">▶ Putar</button><a class="tombol kecil utama" href="#/proyek/${esc(k.proyek_id)}">${App.ikon('mata')}Tinjau & unduh</a></div>`
            : k.tahap === 'gagal' ? `<small class="galat-teks">${esc(k.galat || 'Gagal')}</small>`
              : `<div class="yt-opsi-status"><span>${esc(LABEL_TAHAP_KLIP[k.tahap] || k.tahap)}…</span><div class="progres"><div style="width:${Math.max(0, Math.min(100, k.progres || 0))}%"></div></div></div>`}
        </article>`).join('')}</div>
        ${selesai ? '<div class="baris yt-aksi"><button type="button" class="kecil" data-baru>Buat opsi lain</button></div>' : ''}`;
      const ulang = $('[data-ulang]', elProses);
      if (ulang) ulang.onclick = () => form.requestSubmit();
      const baru = $('[data-baru]', elProses);
      if (baru) baru.onclick = () => { elProses.hidden = true; st.diputar = null; pratinjauAsli(); };
      $$('[data-putar]', elProses).forEach((b) => { b.onclick = () => { st.diputar = b.dataset.putar; tampilkanPratinjau(st.diputar); gambarSorotan(j); prev.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }; });
    }
    async function pantauSorotan(id) {
      clearTimeout(st.timer);
      if (!App.aktif(ctx)) return;
      let j;
      try { j = await get(`/api/youtube/sorotan/${encodeURIComponent(id)}`); } catch (e) {
        if (!App.aktif(ctx)) return;
        gambarSorotan({ tahap: 'gagal', progres: 0, galat: e.message, klip: [] });
        tombolKirim.disabled = false;
        return;
      }
      if (!App.aktif(ctx)) return;
      // Putar otomatis opsi pertama yang sudah siap.
      const siap = (j.klip || []).find((k) => k.tahap === 'selesai' && k.proyek_id);
      if (siap && !st.diputar) { st.diputar = siap.proyek_id; tampilkanPratinjau(siap.proyek_id); }
      gambarSorotan(j);
      if (j.tahap === 'selesai') { tombolKirim.disabled = false; App.toast(`${j.klip.filter((k) => k.tahap === 'selesai').length} opsi klip siap ditinjau.`); return; }
      if (j.tahap === 'gagal') { tombolKirim.disabled = false; return; }
      st.timer = setTimeout(() => pantauSorotan(id), 1500);
    }
    async function kirimSorotan(pm, r) {
      const body = {
        url: st.info.url, duration: r.durasi, jumlah: st.jumlah,
        subtitle_gaya: st.subGaya, sinematik: $('#sinematik', form).checked,
        reframe: st.reframe, izin: true, pakai_merek: !!pm && pm.checked,
      };
      const j = await App.sibuk(tombolKirim, () => post('/api/youtube/sorotan', body));
      if (!j) return;
      tombolKirim.disabled = true;
      st.diputar = null;
      pratinjauAsli();
      gambarSorotan(j);
      elProses.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      pantauSorotan(j.id);
    }

    async function kirimYoutube(pm) {
      if (!st.info) { const v = await ambilInfo(); if (!v) return; }
      const r = perbaruiRentang();
      if (r.galat) { App.toast(r.galat, true); return; }
      if (otomatis()) { await kirimSorotan(pm, r); return; }
      const body = {
        url: st.info.url, start: r.mulai, duration: r.durasi, transkrip: form.transkrip.value,
        subtitle_gaya: st.subGaya, sinematik: $('#sinematik', form).checked,
        reframe: st.reframe, izin: true, pakai_merek: !!pm && pm.checked,
      };
      const j = await App.sibuk(tombolKirim, () => post('/api/youtube/clip', body));
      if (!j) return;
      tombolKirim.disabled = true;
      pratinjauAsli();
      st.tahapTerakhir = 'mengunduh';
      gambarProses(j);
      elProses.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      pantauJob(j.id);
    }

    const tandai = (el, pesan) => {
      App.toast(pesan, true);
      el.classList.remove('perlu');
      void el.offsetWidth;
      el.classList.add('perlu');
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };
    form.onsubmit = async (e) => {
      e.preventDefault();
      const pm = $('#pakai-merek', form);
      if (st.sumber === 'file' && !form.video.files.length) { tandai(elDrop, 'Pilih video terlebih dahulu.'); return; }
      if (!form.izin.checked) { tandai($('#pt-izin', form), 'Centang pernyataan izin video.'); return; }
      if (st.sumber === 'youtube') { await kirimYoutube(pm); return; }
      const r = perbaruiRentang();
      if (r.galat) { App.toast(r.galat, true); return; }
      const fd = new FormData(form);
      fd.set('mulai', String(r.mulai));
      fd.set('durasi', String(r.durasi));
      fd.set('izin', form.izin.checked ? 'true' : 'false');
      fd.set('pakai_merek', pm && pm.checked ? 'true' : 'false');
      fd.set('subtitle_gaya', st.subGaya);
      fd.set('sinematik', $('#sinematik', form).checked ? 'true' : 'false');
      const r2 = await App.sibuk(tombolKirim, () => api('POST', '/api/potong', fd));
      if (r2) App.pergi(`#/proyek/${r2.id}`);
    };
    gantiSumber(['youtube', 'file'].includes(ctx.query.sumber) ? ctx.query.sumber : pref.sumber);
  });

  // "90", "1,5", "1:30", "01:02:03" → detik (sama dengan uraiWaktu di src/youtube.js).
  function uraiWaktu(v) {
    const s = String(v == null ? '' : v).trim().replace(',', '.');
    if (/^\d+(\.\d+)?$/.test(s)) return parseFloat(s);
    const m = /^(?:(\d+):)?(\d{1,2}):(\d{1,2}(?:\.\d+)?)$/.exec(s);
    if (!m) return NaN;
    const detik = parseFloat(m[3]);
    if (detik >= 60 || (m[1] && Number(m[2]) >= 60)) return NaN;
    return Number(m[1] || 0) * 3600 + Number(m[2]) * 60 + detik;
  }
  function formatWaktu(d) {
    const t = Math.max(0, Math.round(Number(d) || 0));
    const j = Math.floor(t / 3600);
    const m = Math.floor((t % 3600) / 60);
    const s = String(t % 60).padStart(2, '0');
    return j ? `${j}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
  }

  // ---------- Ruang Rapat ----------
  // Rotasi gaya & durasi sama dengan GAYA_BERGILIR / DURASI_BERGILIR di src/pipeline/lain.js.
  const RAPAT_GAYA = ['hangat', 'energik', 'elegan', 'minimalis'];
  const RAPAT_DURASI = [15, 30, 15, 45];
  const RAPAT_TEMA = ['Lebaran', 'Ramadan', 'Harbolnas 12.12', 'Akhir Tahun', 'Hari Kemerdekaan'];
  const RAPAT_AGEN = ['kak-alur', 'mas-kreasi', 'mbak-suara', 'kak-potong', 'mbak-kata', 'pak-nilai'];
  const inisialAgen = (nama) => String(nama || '?').split(/\s+/).map((k) => k[0]).join('').slice(0, 2).toUpperCase();
  const batasJumlah = (v) => Math.max(2, Math.min(10, Math.round(Number(v) || 2)));

  function rencanaRapat(n) {
    const isi = Array.from({ length: n }, (_, i) => ({ gaya: RAPAT_GAYA[i % RAPAT_GAYA.length], durasi: RAPAT_DURASI[i % RAPAT_DURASI.length] }));
    const total = isi.reduce((s, x) => s + x.durasi, 0);
    return `<div class="rapat-rencana-kepala"><span>Rencana variasi</span><b>${n} video · ±${total} dtk total</b></div>
      <div class="rapat-rencana-isi">${isi.map((x, i) => `<span class="rapat-varian gaya-${esc(x.gaya)}"><i>#${i + 1}</i><b>${esc(x.gaya)}</b><small>${x.durasi} dtk</small></span>`).join('')}</div>`;
  }

  function mejaRapat(aktif) {
    const n = RAPAT_AGEN.length;
    const kursi = RAPAT_AGEN.map((id, i) => {
      const sudut = (-90 + (360 / n) * i) * (Math.PI / 180);
      const x = 50 + 43 * Math.cos(sudut);
      const y = 50 + 40 * Math.sin(sudut);
      return `<span class="rapat-kursi" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;--w:${esc(App.warnaAgen(id))};--d:${i * 0.25}s" title="${esc(App.namaAgen(id))}">${esc(inisialAgen(App.namaAgen(id)))}</span>`;
    }).join('');
    return `<div class="rapat-meja${aktif ? ' aktif' : ''}" aria-hidden="true"><div class="rapat-meja-papan"><span>${aktif ? 'Sedang rapat' : 'Siap rapat'}</span><i></i><i></i><i></i></div>${kursi}</div>`;
  }

  const pesertaRapat = () => RAPAT_AGEN.map((id) => `<span style="--w:${esc(App.warnaAgen(id))}" title="${esc(App.namaAgen(id))}">${esc(inisialAgen(App.namaAgen(id)))}</span>`).join('');

  function kartuRapat(r, peta, sedangDisetujui) {
    const persen = Math.round((r.proyek_ids.length / r.jumlah) * 100);
    const perlu = r.proyek_ids.some((id) => peta[id] && peta[id].status === 'menunggu_storyboard');
    const sibuk = sedangDisetujui.has(r.id);
    return `<article class="rapat-kartu rk-${esc(r.status)}" data-id="${esc(r.id)}">
      <div class="rapat-kartu-kepala">
        <span class="rapat-kartu-ikon">${App.ikon('rapat')}</span>
        <div><b>${esc(r.permintaan)}</b><small>${App.ikon('jam')}${esc(App.waktu(r.dibuat))}${r.tema ? ` · Tema ${esc(r.tema)}` : ''}</small></div>
        ${badgeStatus(r.status)}
      </div>
      <div class="rapat-kartu-meta">
        <div class="rapat-peserta">${pesertaRapat()}</div>
        <span><b>${esc(r.proyek_ids.length)}</b>/${esc(r.jumlah)} storyboard</span>
      </div>
      ${r.status === 'rapat' ? `<div class="rapat-progres">${progres(persen)}<small>${persen}%</small></div>` : ''}
      ${r.galat ? `<div class="galat-kotak kecil">${esc(r.galat)}</div>` : ''}
      ${r.proyek_ids.length ? `<ol class="rapat-sb">${r.proyek_ids.map((id, i) => { const p = peta[id]; return p ? `<li><i>${i + 1}</i><a href="#/proyek/${esc(id)}" title="${esc(p.judul)}">${esc(p.judul)}</a><span>${badgeStatus(p.status)} ${badgeContoh(p.contoh)}</span></li>` : ''; }).join('')}</ol>` : ''}
      ${(r.catatan || []).length ? `<details class="rapat-notulen"><summary>${App.ikon('pengetahuan')}Notulen rapat <small>${r.catatan.length} catatan</small></summary><ul>${r.catatan.map((c) => `<li>${esc(c)}</li>`).join('')}</ul></details>` : ''}
      ${perlu || sibuk ? `<div class="rapat-kartu-aksi"><span>Storyboard menunggu persetujuan Anda.</span><button class="utama kecil" data-setujui="${esc(r.id)}" ${sibuk ? 'disabled' : ''}>${sibuk ? '⏳ ' : ''}${App.ikon('centang')}Setujui semua yang lolos</button></div>` : ''}
    </article>`;
  }

  const kosongRapat = () => `<div class="rapat-kosong">
    <div class="rapat-kosong-ikon">${App.ikon('rapat')}</div>
    <b>Belum ada rapat.</b>
    <p>Isi permintaan di samping, lalu klik <b>Mulai rapat</b>. Keenam agen akan berkumpul di sini.</p>
    <div class="rapat-peserta">${pesertaRapat()}</div>
    <ol><li><i>1</i>Raka Pratama membagi tugas</li><li><i>2</i>Bima Santoso menyiapkan storyboard</li><li><i>3</i>Anda menyetujui, produksi berjalan</li></ol>
  </div>`;

  const keElemen = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };

  // Pertahankan keadaan UI (notulen terbuka, posisi gulir, posisi bar progres) saat kartu diganti.
  // Baca dulu selagi kartu lama masih di DOM (scrollTop elemen terlepas selalu 0).
  function gantiKartu(lama, baru) {
    const nl = $('.rapat-notulen', lama);
    const sl = $('.rapat-sb', lama);
    const pl = $('.progres > div', lama);
    const terbuka = nl ? nl.open : false;
    const gulir = sl ? sl.scrollTop : 0;
    const lebar = pl ? pl.style.width : null;
    lama.replaceWith(baru);
    const nb = $('.rapat-notulen', baru);
    if (nb && nl) nb.open = terbuka;
    const sb = $('.rapat-sb', baru);
    if (sb && gulir) sb.scrollTop = gulir;
    const pb = $('.progres > div', baru);
    if (pb && lebar !== null && lebar !== pb.style.width) {
      const target = pb.style.width;
      pb.style.transition = 'none';
      pb.style.width = lebar;
      void pb.offsetWidth;
      pb.style.transition = '';
      pb.style.width = target;
    }
  }

  App.daftar('rapat', async (ctx) => {
    const sedangDisetujui = new Set();
    let urut = 0;
    let tandaSumber = null;

    function pasangKerangka(sumber) {
      const q = ctx.query;
      const nilai = ctx.nilaiForm || { sumber_id: q.sumber || (sumber[0] && sumber[0].id), jumlah: q.jumlah || 10, tema: q.tema || 'Lebaran', permintaan: '' };
      ctx.el.innerHTML = `<div class="rapat-halaman">
        <section class="rapat-hero">
          <div class="rapat-hero-copy">
            <span class="rapat-eyebrow"><i id="rapat-titik"></i>TIM <b>/</b> <span id="rapat-status">PERMINTAAN BESAR</span></span>
            ${App.judul('rapat', 'Ruang Rapat')}
            <p>Untuk permintaan besar (mis. 10 video promo Lebaran). Semua agen berkumpul, membagi tugas, lalu Bima Santoso menyiapkan storyboard bervariasi (gaya, durasi, hook, foto pembuka). Mode slideshow agar hemat.</p>
            <div class="rapat-statistik">
              <div><b data-stat="rapat">0</b><span>rapat</span></div><i></i>
              <div><b data-stat="storyboard">0</b><span>storyboard</span></div><i></i>
              <div><b data-stat="menunggu">0</b><span>menunggu Anda</span></div>
            </div>
          </div>
          ${mejaRapat(false)}
        </section>
        <div class="rapat-workspace">
          <form class="panel rapat-form" id="form-rapat">
            <div class="rapat-form-judul"><span>01</span><div><h2>Permintaan baru</h2><p>Tentukan produk, jumlah, dan tema. Tim akan membagi tugasnya.</p></div></div>
            <div id="rapat-peringatan"></div>
            <label class="isian">Produk & foto sumber<select name="sumber_id"></select></label>
            <div class="rapat-dua">
              <label class="isian"><span>Jumlah video <small>2–10</small></span>
                <span class="rapat-jumlah"><button type="button" data-geser="-1" aria-label="Kurangi">−</button><input type="number" name="jumlah" min="2" max="10" value="${esc(nilai.jumlah)}"><button type="button" data-geser="1" aria-label="Tambah">+</button></span></label>
              <label class="isian">Tema<input type="text" name="tema" value="${esc(nilai.tema)}" placeholder="mis. Lebaran"></label>
            </div>
            <div class="rapat-chip" role="group" aria-label="Saran tema">${RAPAT_TEMA.map((t) => `<button type="button" data-tema="${esc(t)}" class="${t === nilai.tema ? 'dipilih' : ''}">${esc(t)}</button>`).join('')}</div>
            <label class="isian"><span>Catatan permintaan <small>opsional</small></span><input type="text" name="permintaan" value="${esc(nilai.permintaan)}" placeholder="mis. tonjolkan diskon & gratis ongkir"></label>
            <div class="rapat-rencana" id="rapat-rencana">${rencanaRapat(batasJumlah(nilai.jumlah))}</div>
            <div class="rapat-submit"><span>Pantau progresnya di <a href="#/tugas">Papan Tugas</a>. Setiap storyboard tetap perlu persetujuan Anda.</span><button class="utama" type="submit">${App.ikon('rapat')}Mulai rapat</button></div>
          </form>
          <section class="rapat-riwayat">
            <div class="rapat-riwayat-kepala"><div><span class="rapat-eyebrow">RIWAYAT</span><h2>Notulen & hasil rapat</h2></div><span class="badge" id="rapat-jumlah-badge" hidden></span></div>
            <div class="rapat-daftar" id="rapat-daftar"></div>
          </section>
        </div>
      </div>`;
      $('[name=sumber_id]', ctx.el).dataset.awal = nilai.sumber_id || '';

      const form = $('#form-rapat', ctx.el);
      const inputJumlah = form.jumlah;
      const segarkan = () => {
        $('#rapat-rencana', ctx.el).innerHTML = rencanaRapat(batasJumlah(inputJumlah.value));
        $$('[data-tema]', form).forEach((b) => b.classList.toggle('dipilih', b.dataset.tema === form.tema.value));
        ctx.nilaiForm = App.form(form);
      };
      $$('[data-geser]', form).forEach((b) => {
        b.onclick = () => { inputJumlah.value = batasJumlah(Number(inputJumlah.value) + Number(b.dataset.geser)); segarkan(); };
      });
      $$('[data-tema]', form).forEach((b) => {
        b.onclick = () => { form.tema.value = b.dataset.tema; segarkan(); };
      });
      form.oninput = segarkan;
      form.onsubmit = async (e) => {
        e.preventDefault();
        const r = await App.sibuk(form.querySelector('[type=submit]'), () => post('/api/rapat', App.form(form)));
        if (r) {
          form.permintaan.value = '';
          segarkan();
          App.toast('Rapat dimulai! Pantau di Papan Tugas.');
          muat().catch(() => {});
        }
        aturTombolKirim();
      };

      // Delegasi: tombol di kartu bisa diganti kapan saja oleh pembaruan.
      $('#rapat-daftar', ctx.el).addEventListener('click', async (e) => {
        const b = e.target.closest('[data-setujui]');
        if (!b || b.disabled) return;
        const id = b.dataset.setujui;
        if (!confirm('Setujui semua storyboard yang lolos pemeriksaan dan mulai produksi?')) return;
        sedangDisetujui.add(id);
        b.disabled = true;
        b.insertAdjacentText('afterbegin', '⏳ ');
        try {
          const r = await post(`/api/rapat/${id}/setujui-semua`);
          App.toast(`${r.disetujui} storyboard disetujui. Produksi berjalan berurutan.`);
        } catch (err) { App.galat(err); } finally {
          sedangDisetujui.delete(id);
          if (App.aktif(ctx)) muat().catch(() => {});
        }
      });
    }

    let adaSumber = false;
    function aturTombolKirim() {
      const tombol = $('#form-rapat [type=submit]', ctx.el);
      if (tombol) tombol.disabled = !adaSumber;
    }

    function perbaruiSumber(sumber) {
      const tanda = sumber.map((p) => `${p.id}|${p.judul}|${p.contoh ? 1 : 0}`).join('\n');
      const sel = $('[name=sumber_id]', ctx.el);
      if (tanda === tandaSumber || document.activeElement === sel) return;
      const pilih = tandaSumber === null ? sel.dataset.awal : sel.value;
      sel.innerHTML = sumber.map((p) => `<option value="${esc(p.id)}">${esc(p.judul)}${p.contoh && !/data contoh/i.test(p.judul) ? ' (data contoh)' : ''}</option>`).join('');
      if (sumber.some((p) => p.id === pilih)) sel.value = pilih;
      tandaSumber = tanda;
      adaSumber = sumber.length > 0;
      $('#rapat-peringatan', ctx.el).innerHTML = adaSumber ? '' : '<div class="peringatan">Belum ada proyek "dari foto" untuk dijadikan sumber. <a href="#/buat">Buat dulu</a>.</div>';
      aturTombolKirim();
    }

    function perbaruiHero(rapat, peta) {
      const berlangsung = rapat.some((r) => r.status === 'rapat');
      const totalSb = rapat.reduce((s, r) => s + r.proyek_ids.length, 0);
      const menunggu = rapat.reduce((s, r) => s + r.proyek_ids.filter((id) => peta[id] && peta[id].status === 'menunggu_storyboard').length, 0);
      $('#rapat-status', ctx.el).textContent = berlangsung ? 'RAPAT SEDANG BERLANGSUNG' : 'PERMINTAAN BESAR';
      $('#rapat-titik', ctx.el).classList.toggle('hidup', berlangsung);
      $('[data-stat=rapat]', ctx.el).textContent = rapat.length;
      $('[data-stat=storyboard]', ctx.el).textContent = totalSb;
      $('[data-stat=menunggu]', ctx.el).textContent = menunggu;
      // Toggle kelas saja agar animasi kursi tidak terulang dari awal.
      const meja = $('.rapat-meja', ctx.el);
      meja.classList.toggle('aktif', berlangsung);
      $('.rapat-meja-papan > span', meja).textContent = berlangsung ? 'Sedang rapat' : 'Siap rapat';
    }

    function perbaruiRiwayat(rapat, peta) {
      const daftar = $('#rapat-daftar', ctx.el);
      const badge = $('#rapat-jumlah-badge', ctx.el);
      badge.hidden = !rapat.length;
      badge.textContent = `${rapat.length} rapat`;
      if (!rapat.length) {
        if (!$('.rapat-kosong', daftar)) daftar.innerHTML = kosongRapat();
        return;
      }
      const kosong = $('.rapat-kosong', daftar);
      if (kosong) kosong.remove();
      const lama = new Map($$('.rapat-kartu', daftar).map((k) => [k.dataset.id, k]));
      rapat.forEach((r, i) => {
        const html = kartuRapat(r, peta, sedangDisetujui);
        let kartu = lama.get(r.id);
        lama.delete(r.id);
        if (!kartu || kartu._html !== html) {
          const baru = keElemen(html);
          baru._html = html;
          if (kartu) gantiKartu(kartu, baru);
          else baru.classList.add('baru');
          kartu = baru;
        }
        if (daftar.children[i] !== kartu) daftar.insertBefore(kartu, daftar.children[i] || null);
      });
      lama.forEach((k) => k.remove());
    }

    const muat = async () => {
      const no = ++urut;
      const [rapat, proyek] = await Promise.all([get('/api/rapat'), get('/api/proyek')]);
      if (!App.aktif(ctx) || no !== urut) return;
      const sumber = proyek.filter((p) => p.jenis === 'foto' && !p.rapat_id);
      const peta = Object.fromEntries(proyek.map((p) => [p.id, p]));
      if (!$('#form-rapat', ctx.el)) pasangKerangka(sumber);
      perbaruiSumber(sumber);
      perbaruiHero(rapat, peta);
      perbaruiRiwayat(rapat, peta);
    };
    await muat();
    ctx.onEvent = (evs) => {
      if (App.adaEvent(evs, 'rapat') || App.adaEvent(evs, 'proyek')) muat().catch(() => {});
    };
  });
})();
