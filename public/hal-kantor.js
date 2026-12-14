/* Halaman Kantor Virtual 3D */
(function () {
  'use strict';
  const { $, $$, esc, get } = App;

  const LABEL_STATUS = { bekerja: 'Bekerja', menunggu: 'Menunggu', santai: 'Santai', rapat: 'Rapat' };

  App.daftar('kantor', async (ctx) => {
    const data = await get('/api/kantor');
    if (!App.aktif(ctx)) return;
    for (const s of data.agen || []) KantorVirtual.agen(s);
    const definisi = data.definisi || [];
    let dipilih = null;
    let siap = false;

    ctx.el.innerHTML = `<section class="kv3-halaman">
      <header class="kv3-kepala">
        <div>${App.judul('kantor', 'Kantor Virtual')}
          <p class="sub">Jelajahi studio, sapa agen, dan ikuti proses produksi klip secara langsung.</p></div>
        <span class="agen-live"><i></i>Status langsung</span>
      </header>
      <div class="kv3-tata">
        <section class="kv3-denah" aria-labelledby="kv3-judul-denah">
          <div class="kv3-bilah">
            <h2 id="kv3-judul-denah">Denah studio</h2>
            <fieldset class="kv3-alat" aria-label="Tampilan denah" disabled>
              <button type="button" data-kamera="saya" title="Arahkan kamera ke avatar Anda">${App.ikon('orang')} Ke saya</button>
              <button type="button" data-kamera="reset" title="Tampilkan seluruh kantor">${App.ikon('kantor')} Sudut awal</button>
              <button type="button" data-kamera="putar" aria-pressed="false" title="Putar kamera otomatis">${App.ikon('ulang')} Putar</button>
              <button type="button" id="kv3-label" aria-pressed="true" aria-controls="kv3-panggung" title="Tampilkan atau sembunyikan label">${App.ikon('merek')} Label</button>
            </fieldset>
          </div>
          <div class="kv3-panggung" id="kv3-panggung">
            <div class="kv3-memuat" role="status">Menyiapkan kantor 3D…</div>
          </div>
          <details class="kv3-panduan">
            <summary>Cara menjelajah</summary>
            <p>Klik atau ketuk lantai untuk berjalan dan kursi untuk duduk. Seret untuk memutar kamera, lalu gulir atau cubit untuk memperbesar denah.</p>
            <p>Dengan keyboard: <kbd>WASD</kbd> atau tombol panah untuk berjalan, <kbd>Shift</kbd> untuk berlari, <kbd>F</kbd> untuk duduk atau berdiri, dan <kbd>E</kbd> untuk menyapa agen terdekat.</p>
          </details>
        </section>
        <aside class="kv3-tim panel">
          <h2>Tim di kantor</h2>
          <p>Pilih agen untuk melihatnya dari dekat.</p>
          <div id="kv3-daftar"></div>
        </aside>
      </div>
    </section>`;

    const daftar = () => {
      const st = KantorVirtual.status();
      const el = $('#kv3-daftar', ctx.el);
      const fokus = el.contains(document.activeElement) && document.activeElement.dataset.fokus;
      el.innerHTML = definisi.map((d) => {
        const s = st[d.id] || {};
        const status = s.status || 'santai';
        return `<button type="button" class="kv3-anggota${dipilih === d.id ? ' dipilih' : ''}" data-fokus="${esc(d.id)}" aria-pressed="${dipilih === d.id}" ${siap ? '' : 'disabled'} style="--w:${esc(d.warna)}">
          <img class="kv3-avatar" src="/kepala-alur.svg" width="32" height="32" alt="">
          <span class="kv3-info"><b>${esc(d.nama)}</b><small>${esc(d.jabatan)}</small>
            ${s.bubble ? `<em>“${esc(s.bubble)}”</em>` : ''}</span>
          <span class="kv3-status kv3-${esc(status)}">${esc(LABEL_STATUS[status] || status)}</span>
        </button>`;
      }).join('');
      if (fokus) el.querySelector(`[data-fokus="${CSS.escape(fokus)}"]`)?.focus({ preventScroll: true });
    };
    daftar();

    $('#kv3-daftar', ctx.el).addEventListener('click', (e) => {
      const b = e.target.closest('[data-fokus]');
      if (b) KantorVirtual.fokus(b.dataset.fokus);
    });
    $$('[data-kamera]', ctx.el).forEach((b) => {
      b.onclick = () => {
        const hasil = KantorVirtual.kamera(b.dataset.kamera);
        const putar = $('[data-kamera=putar]', ctx.el);
        if (b.dataset.kamera === 'putar') putar.setAttribute('aria-pressed', String(!!hasil));
        else putar.setAttribute('aria-pressed', 'false');
      };
    });

    ctx.onEvent = (evs) => { if (App.adaEvent(evs, 'agen')) daftar(); };
    ctx.lepas = () => KantorVirtual.lepas();

    const panggung = $('#kv3-panggung', ctx.el);
    const label = $('#kv3-label', ctx.el);
    label.onclick = () => {
      label.setAttribute('aria-pressed', String(!panggung.classList.toggle('tanpa-label')));
    };
    try {
      const adegan = await KantorVirtual.pasang(panggung, data, {
        pemain: { nama: (App.pengguna && App.pengguna.nama) || 'Anda' },
        onPilih: (id) => { dipilih = id; if (App.aktif(ctx)) daftar(); },
      });
      if (!adegan || !App.aktif(ctx)) return;
      siap = true;
      $('.kv3-alat', ctx.el).disabled = false;
      daftar();
      const m = $('.kv3-memuat', panggung);
      if (m) m.remove();
    } catch (e) {
      console.error(e);
      if (!App.aktif(ctx)) return;
      const m = $('.kv3-memuat', panggung);
      if (m) m.innerHTML = '<b>Kantor 3D tidak dapat ditampilkan.</b><br>Peramban ini mungkin tidak mendukung WebGL. Coba perbarui peramban atau aktifkan akselerasi grafis.';
    }
  });
})();
