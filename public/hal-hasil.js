/* Detail proyek: langkah e (biaya), f (proses), g (hasil) + tampilan proyek template/potong */
(function () {
  'use strict';
  const { $, esc, get, post, progres, uang, badgeStatus } = App;
  const P = (App.P = App.P || {});

  P.viewGagal = (p) => `<div class="galat-kotak"><b>Proses gagal.</b> ${esc(p.galat || p.pesan || '')}
    <div class="baris" style="margin-top:8px"><button class="utama" id="coba-lagi">${App.ikon('ulang')}Coba lagi</button>
    ${p.jenis === 'foto' ? '<span class="redup kecil">atau minta revisi storyboard di bawah</span>' : ''}</div>
    ${p.jenis === 'foto' ? `<div class="chat-alur" style="margin-top:8px"><input type="text" id="catatan-revisi" placeholder="Catatan revisi (opsional)"><button id="revisi-sb">Minta revisi storyboard</button></div>` : ''}</div>`;

  // ---------- e. estimasi biaya ----------
  P.viewBiaya = (p) => {
    const e = p.estimasi;
    if (!e) return '<div class="panel"><p class="redup">Menghitung estimasi…</p></div>';
    const terpakai = Number(p.biaya_terpakai) || 0;
    const baris = e.klip.map((k) => `<tr><td>Adegan ${esc(k.adegan)}</td><td class="angka">${esc(k.durasi_adegan)} dtk</td><td class="angka">${esc(k.detik_tagihan)} dtk</td><td class="angka">${uang(k.biaya, e.mata_uang)}</td></tr>`).join('');
    return `<div class="panel"><h2>e. Estimasi biaya klip AI</h2>
      <p class="sub">Klip AI belum dibuat. Bima Santoso meminta persetujuan Anda dulu.</p>
      ${e.demo ? '<div class="peringatan">Penyedia video dalam <b>mode demo</b>: tidak ada tagihan nyata. Angka di bawah memakai harga konfigurasi dan dicatat sebagai <b>data contoh</b>.</div>' : ''}
      <div class="grid k2"><div>
        <table><thead><tr><th>Klip</th><th>Durasi adegan</th><th>Detik ditagih</th><th>Biaya</th></tr></thead>
          <tbody>${baris}</tbody>
          <tfoot><tr><th>Total</th><th></th><th class="angka">${esc(e.total_detik)} dtk</th><th class="angka">${uang(e.total, e.mata_uang)}</th></tr></tfoot></table>
        <p class="kecil"><b>Rumus:</b> ${esc(e.rumus)}</p>
        <p class="kecil redup">Penyedia: ${esc(e.penyedia)} · model ${esc(e.model)} · ${esc(e.harga_per_detik)} ${esc(e.mata_uang)}/dtk</p>
        ${e.biaya_suara ? `<p class="kecil">Voice-over (TTS): ${uang(e.biaya_suara, e.mata_uang)}</p>` : ''}
        <p class="kecil">Batas terburuk jika ada buat ulang (maks ${esc((App.config && App.config.batas.buat_ulang) || 2)}×/klip): ${uang(e.maksimum_dengan_buat_ulang, e.mata_uang)}</p>
        ${(e.catatan || []).length ? `<ul class="kecil redup">${[].concat(e.catatan).map((c) => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}
      </div><div>
        <label class="isian">Anggaran maksimum proyek (${esc(e.mata_uang)}) <small>Produksi klip AI dihentikan otomatis bila terlampaui; adegan sisanya memakai slideshow.</small>
          <input type="number" id="anggaran-biaya" min="0" step="0.05" value="${esc(p.anggaran)}"></label>
        <p class="kecil">Sudah terpakai: ${uang(terpakai, e.mata_uang)}</p>
        <div id="cek-anggaran"></div>
        <div class="baris" style="margin-top:10px">
          <button class="utama" id="setujui-biaya">${App.ikon('centang')}Setujui biaya & buat video</button>
          <button id="tolak-biaya">Tolak — pakai slideshow saja (gratis)</button></div>
        <div class="chat-alur" style="margin-top:10px"><input type="text" id="catatan-revisi" placeholder="Atau minta revisi storyboard (mis. kurangi klip AI)"><button id="revisi-sb">🔁 Revisi</button></div>
      </div></div></div>`;
  };

  function cekAnggaran(ctx) {
    const p = ctx.p;
    const e = p.estimasi;
    const box = $('#cek-anggaran', ctx.el);
    const inp = $('#anggaran-biaya', ctx.el);
    if (!e || !box || !inp) return;
    const perlu = e.total + (e.biaya_suara || 0) + (Number(p.biaya_terpakai) || 0);
    const ok = Number(inp.value) + 1e-9 >= perlu;
    box.innerHTML = ok
      ? `<div class="info-kotak kecil">Estimasi ${uang(perlu, e.mata_uang)} ≤ anggaran ${uang(inp.value, e.mata_uang)} ✅</div>`
      : `<div class="galat-kotak kecil">Estimasi ${uang(perlu, e.mata_uang)} melebihi anggaran ${uang(inp.value, e.mata_uang)}. Naikkan anggaran atau kurangi klip AI.</div>`;
    $('#setujui-biaya', ctx.el).disabled = !ok;
  }

  // ---------- f. produksi ----------
  P.viewProduksi = (p) => `<div class="panel"><h2>f. Tim sedang memproduksi video</h2>
      <p>${esc(p.pesan || '')}</p>${progres(p.progres)}
      <p class="kecil redup">${esc(Math.round(p.progres || 0))}% · Pantau Bima Santoso, Laras Wulandari, Arjuna Hidayat, dan Teguh Wibowo bekerja di <a href="#/beranda">Beranda</a>.</p>
      <h3>Tugas proyek ini</h3><div id="tugas-proyek"><p class="redup">Memuat…</p></div></div>${P.viewKlipAi(p)}`;

  P.segarkanTugas = async (ctx) => {
    const box = $('#tugas-proyek', ctx.el);
    if (!box) return;
    const tugas = (await get('/api/tugas')).filter((t) => t.proyek_id === ctx.p.id);
    if (!App.aktif(ctx)) return;
    box.innerHTML = tugas.length ? tugas.map((t) => `<div class="kartu-tugas" style="--warna:${esc(App.warnaAgen(t.agen))}">
      <div class="baris antara"><span class="judul">${esc(t.judul)}</span>${badgeStatus(t.status)}</div>
      <div class="redup kecil">${esc(App.namaAgen(t.agen))}${t.pesan ? ' · ' + esc(t.pesan) : ''}</div>
      ${t.status === 'berjalan' ? progres(t.progres) : ''}</div>`).join('') : '<p class="redup">Belum ada tugas.</p>';
  };

  P.viewKlipAi = (p) => {
    const k = p.klip_ai || {};
    const nos = Object.keys(k);
    if (!nos.length) return '';
    const fmt = (x, d = 2) => (x == null ? '-' : Number(x).toFixed(d));
    const rows = nos.map((no) => {
      const c = k[no];
      const perc = (c.percobaan || []).map((t) => `<li>Percobaan ${esc(t.ke)}: ${badgeStatus(t.status === 'diterima' ? 'selesai' : t.status === 'ditolak' ? 'gagal' : t.status)} <b>${esc(t.status)}</b>
        ${t.biaya ? ` · ${esc(t.biaya)} ${esc(p.mata_uang || '')}` : ''}${t.detik ? ` · ${esc(t.detik)} dtk` : ''}
        ${t.skor ? `<div class="kecil redup">kemiripan warna ${fmt(t.skor.kemiripanWarna)} · geser warna ${fmt(t.skor.geserWarna)} · detail ${fmt(t.skor.rasioDetailMin)}–${fmt(t.skor.rasioDetailMaks)}${t.skor.hashAwal != null ? ` · hash awal ${esc(t.skor.hashAwal)}` : ''}</div>` : ''}
        ${(t.alasan || []).length ? `<div class="masalah">${t.alasan.map(esc).join('; ')}</div>` : ''}${t.galat ? `<div class="masalah">${esc(t.galat)}</div>` : ''}
        ${t.file ? `<a class="kecil" href="/api/proyek/${esc(p.id)}/klip/${esc(t.file)}" target="_blank">lihat klip</a>` : ''}</li>`).join('');
      return `<div class="kartu-tugas" style="--warna:#9b5de5"><div class="baris antara"><span class="judul">Klip AI adegan ${esc(no)}</span>
        <span>${esc(c.status)}${c.demo ? ' <span class="badge contoh">data contoh</span>' : ''}</span></div>
        ${c.alasan ? `<div class="peringatan kecil">${esc(c.alasan)} → adegan memakai slideshow.</div>` : ''}<ul class="kecil">${perc}</ul></div>`;
    }).join('');
    return `<div class="panel"><h3>✨ Klip AI & pemeriksaan kemiripan produk (Teguh Wibowo)</h3>
      <p class="kecil redup">Setiap klip dimulai dari foto asli. Jika bentuk/warna/label berubah terlalu jauh, klip dibuat ulang (maks ${esc((App.config && App.config.batas.buat_ulang) || 2)}×) atau diganti slideshow.
      Terpakai: ${uang(p.biaya_terpakai, p.mata_uang)} dari anggaran ${uang(p.anggaran, p.mata_uang)}.</p>${rows}</div>`;
  };

  // ---------- g. hasil ----------
  P.viewHasil = (p) => {
    const h = p.hasil;
    if (!h) return '';
    const disetujui = p.status === 'disetujui';
    const v = encodeURIComponent(h.selesai || p.diperbarui || '');
    const cek = (h.cek && h.cek.butir) || [];
    return `<div class="panel"><h2>g. Hasil video</h2>
      <div class="video-tinjau">
        <video controls playsinline preload="metadata" src="/api/proyek/${esc(p.id)}/pratinjau?v=${v}" poster="/api/proyek/${esc(p.id)}/poster?v=${v}"></video>
        <div>
          <div>${h.label_ai ? '<span class="badge ai">Dibuat dengan bantuan AI</span>' : ''} ${h.demo ? '<span class="badge contoh">data contoh</span>' : ''}
            ${h.suara && h.suara.demo ? '<span class="badge demo">voice-over mode demo</span>' : ''}</div>
          <p class="kecil">${esc(Number(h.durasi || 0).toFixed(1))} dtk · ${esc(h.lebar)}×${esc(h.tinggi)} (9:16)${h.klip_ai_dipakai != null ? ` · klip AI dipakai: ${esc(h.klip_ai_dipakai)}` : ''}</p>
          ${h.musik ? `<p class="kecil">🎵 Musik: ${esc(h.musik.judul)} — <i>${esc(h.musik.lisensi)}</i></p>` : ''}
          ${h.suara ? `<p class="kecil">🔊 Suara: ${esc(h.suara.penyedia)}${h.suara.demo ? ' (demo)' : ''} — suara sintetis, bukan tiruan orang nyata.</p>` : ''}
          <h3>Pemeriksaan akhir</h3>
          <ul class="daftar-cek">${cek.map((b) => `<li class="${b.lolos ? '' : 'gagal'}">${esc(b.nama)}${b.detail ? ` <span class="redup kecil">— ${esc(b.detail)}</span>` : ''}</li>`).join('')}</ul>
          ${h.caption ? `<h3>Caption</h3><textarea readonly id="caption" rows="5">${esc(h.caption)}</textarea>
            <button class="kecil" id="salin-caption">📋 Salin caption + hashtag</button>` : ''}
          ${(h.hashtag || []).length ? `<div style="margin-top:6px">${h.hashtag.map((t) => `<span class="hashtag">${esc(t)}</span>`).join('')}</div>` : ''}
          <div class="panel panel-aksi">
            ${disetujui
              ? `<p>✅ Disetujui ${p.persetujuan && p.persetujuan.hasil ? esc(App.waktu(p.persetujuan.hasil.waktu)) : ''}. Silakan unduh:</p>
                 <div class="baris"><a class="tombol utama" href="/api/proyek/${esc(p.id)}/unduh/video">${App.ikon('unduh')}Video .mp4</a>
                 <a class="tombol" href="/api/proyek/${esc(p.id)}/unduh/srt">⬇ Subtitle .srt</a>
                 ${h.caption ? `<a class="tombol" href="/api/proyek/${esc(p.id)}/unduh/caption">⬇ Caption .txt</a>` : ''}</div>`
              : `<p class="kecil">Tonton dulu videonya. Unduhan aktif setelah Anda menyetujui hasil.</p>
                 <div class="baris"><button class="utama" id="setujui-hasil">${App.ikon('centang')}Setujui hasil</button>
                 <button disabled title="Setujui hasil dulu">⬇ Unduh (terkunci)</button></div>
                 ${p.jenis === 'foto' ? '<div class="chat-alur" style="margin-top:8px"><input type="text" id="catatan-revisi" placeholder="Kurang pas? Catatan revisi storyboard"><button id="revisi-sb">🔁 Revisi</button></div>' : ''}`}
            <p class="kecil redup" style="margin-top:8px">Klipora tidak memposting otomatis. Unggah sendiri ke platform pilihan Anda.</p>
          </div>
        </div></div></div>`;
  };

  // ---------- proyek template / potong ----------
  P.viewNonFoto = (p) => {
    let info = '';
    if (p.jenis === 'template' && p.template) {
      const d = p.template.data || {};
      info = `<div class="panel"><h3>Data template: ${esc(p.template.jenis)}</h3>
        <table><tbody>${Object.entries(d).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(typeof v === 'boolean' ? (v ? 'ya' : 'tidak') : v)}</td></tr>`).join('')}</tbody></table>
        ${(p.template.kartu || []).length ? `<details><summary>Rencana kartu teks (${p.template.kartu.length})</summary><ol class="kecil">${p.template.kartu.map((k) => `<li>${esc(Number(k.mulai).toFixed(1))}–${esc((k.mulai + k.durasi).toFixed(1))} dtk: ${k.isi.map((x) => esc(App.teksKartu(x))).join(' / ')}</li>`).join('')}</ol></details>` : ''}</div>`;
    } else if (p.jenis === 'potong' && p.potong) {
      const c = p.potong;
      info = `<div class="panel"><h3>Potongan</h3><p class="kecil">Mulai ${esc(c.mulai)} dtk · durasi ${esc(c.durasi)} dtk (sumber ${esc(Number(c.durasi_sumber || 0).toFixed(1))} dtk) · ${c.transkrip ? 'dengan transkrip' : 'tanpa transkrip'}</p></div>`;
    }
    const tahap = p.status === 'produksi'
      ? `<div class="panel"><h2>Sedang dirender…</h2><p>${esc(p.pesan || '')}</p>${progres(p.progres)}<div id="tugas-proyek"></div></div>`
      : P.viewHasil(p);
    return tahap + info;
  };

  // ---------- event ----------
  P.pasangEventHasil = (ctx) => {
    const p = ctx.p;
    const el = ctx.el;
    if (p.status === 'produksi') P.segarkanTugas(ctx).catch(() => {});
    const inp = $('#anggaran-biaya', el);
    if (inp) { inp.oninput = () => cekAnggaran(ctx); cekAnggaran(ctx); }
    const setBiaya = $('#setujui-biaya', el);
    if (setBiaya) {
      setBiaya.onclick = () => App.sibuk(setBiaya, async () => {
        try {
          await post(`/api/proyek/${p.id}/biaya/setujui`, { anggaran: inp ? inp.value : undefined });
          App.toast('Biaya disetujui. Klip AI sedang dibuat…');
        } finally { await ctx.muat(true); }
      });
    }
    const tolak = $('#tolak-biaya', el);
    if (tolak) {
      tolak.onclick = () => App.sibuk(tolak, async () => {
        await post(`/api/proyek/${p.id}/biaya/tolak`);
        App.toast('Beralih ke slideshow tanpa biaya. Produksi dimulai.');
        await ctx.muat(true);
      });
    }
    const setHasil = $('#setujui-hasil', el);
    if (setHasil) {
      setHasil.onclick = () => App.sibuk(setHasil, async () => {
        await post(`/api/proyek/${p.id}/hasil/setujui`);
        App.toast('Hasil disetujui. Unduhan aktif.');
        await ctx.muat(true);
      });
    }
    const salin = $('#salin-caption', el);
    if (salin) salin.onclick = () => App.salin(`${p.hasil.caption}\n\n${(p.hasil.hashtag || []).join(' ')}`);
  };
})();
