/* Halaman daftar proyek + detail proyek (langkah d: storyboard). Bagian biaya/produksi/hasil di hal-hasil.js */
(function () {
  'use strict';
  const { $, $$, esc, get, api, post, badgeStatus, badgeContoh, progres } = App;
  const P = (App.P = App.P || {});

  const IKON_JENIS = { foto: 'gambar', template: 'template', potong: 'potong' };

  // ---------- daftar proyek ----------
  function thumb(p) {
    if (p.ada_hasil) return `/api/proyek/${p.id}/poster`;
    if (p.jenis === 'foto' && p.jumlah_foto) return `/api/proyek/${p.id}/foto/0`;
    return '';
  }
  // opsi.dalamGrup: kartu berada di bawah kepala grup sumber video, jadi judul video tidak diulang.
  P.kartuProyek = (p, opsi) => {
    const dalamGrup = !!(opsi && opsi.dalamGrup);
    const gambar = thumb(p);
    const youtube = p.jenis === 'potong' && /^YouTube: (.+) \(([\d:]+–[\d:]+)\)(?: · (Opsi \d+))?$/u.exec(p.judul);
    const berkas = dalamGrup && p.jenis === 'potong' && /^Potong: .+ \((\d+–\d+ dtk)\)$/u.exec(p.judul);
    const ringkasGrup = dalamGrup && (youtube || berkas);
    let jenis = youtube ? 'YouTube' : ({ foto: 'Foto', template: 'Template', potong: 'Potong klip' }[p.jenis] || 'Proyek');
    if (youtube && youtube[3]) jenis += ` · ${youtube[3]}`;
    if (ringkasGrup) jenis = youtube && youtube[3] ? `Pilihan otomatis · ${youtube[3]}` : 'Klip pilihan Anda';
    const judulTampil = ringkasGrup ? (youtube ? youtube[2] : berkas[1]).replace('–', ' – ') : youtube ? youtube[1] : p.judul;
    const meta = [!ringkasGrup && youtube && youtube[2], p.durasi && `${p.durasi} dtk`, p.jumlah_foto && `${p.jumlah_foto} foto`].filter(Boolean);
    const pesanBaku = p.status === 'menunggu_review' && /^(Klip|Video) siap — tinjau lalu setujui untuk mengunduh$/.test(p.pesan);
    return `<a class="panel kartu-proyek${ringkasGrup ? ' kartu-klip' : ''}" href="#/proyek/${esc(p.id)}">
      <div class="thumb" aria-hidden="true">${gambar ? `<img src="${esc(gambar)}" alt="" loading="lazy">` : App.ikon(IKON_JENIS[p.jenis] || 'proyek')}</div>
      <div class="isi">
        <div class="proyek-jenis">${esc(jenis)}</div>
        <h2 class="proyek-judul" title="${esc(p.judul)}">${ringkasGrup ? `${App.ikon('jam')}<span>${esc(judulTampil)}</span>` : esc(judulTampil)}</h2>
        ${meta.length ? `<div class="proyek-meta">${meta.map(esc).join(' · ')}</div>` : ''}
        ${p.pesan && !pesanBaku ? `<div class="proyek-pesan" title="${esc(p.pesan)}">${esc(p.pesan)}</div>` : ''}
        <div class="proyek-badge" title="${esc(p.pesan || '')}">${badgeStatus(p.status)} ${badgeContoh(p.contoh)} ${p.mode === 'ai' ? '<span class="badge ai">klip AI</span>' : ''} ${p.label_ai ? '<span class="badge ai">Dibuat dengan bantuan AI</span>' : ''}</div>
        ${p.status === 'produksi' || p.status === 'menyusun_storyboard' ? progres(p.progres) : ''}
      </div></a>`;
  };

  const STATUS_GRUP = { disetujui: 'siap', menunggu_review: 'tinjau', gagal: 'gagal' };
  const bisaDihapus = (p) => !['produksi', 'menyusun_storyboard'].includes(p.status);
  const LABEL_STATUS_GRUP = [['siap', 'disetujui'], ['tinjau', 'perlu ditinjau'], ['proses', 'diproses'], ['gagal', 'gagal']];
  // Semua grup tertutup secara bawaan; hanya grup yang dibuka pengguna yang diingat.
  const grupTerbuka = new Set();
  const waktuMs = (p) => Date.parse(p.diperbarui || p.dibuat) || 0;
  const fmtDurasi = (d) => { const s = Math.round(d || 0); return s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

  // Satu grup = satu video/link YouTube yang sama (atau satu berkas unggahan); proyek non-potong dikelompokkan per jenis.
  function grupkan(daftar) {
    const peta = new Map();
    for (const p of daftar) {
      const kunci = p.sumber ? p.sumber.kunci : `jenis:${p.jenis}`;
      if (!peta.has(kunci)) peta.set(kunci, { kunci, sumber: p.sumber || null, jenis: p.jenis, item: [] });
      peta.get(kunci).item.push(p);
    }
    const grup = [...peta.values()];
    for (const g of grup) {
      g.terbaru = Math.max(...g.item.map(waktuMs));
      if (g.sumber) g.item.sort((a, b) => (a.sumber.mulai - b.sumber.mulai) || ((a.sumber.opsi || 0) - (b.sumber.opsi || 0)) || waktuMs(a) - waktuMs(b));
    }
    return grup.sort((a, b) => b.terbaru - a.terbaru);
  }

  function kepalaGrup(g) {
    const s = g.sumber;
    const hitung = { siap: 0, tinjau: 0, proses: 0, gagal: 0 };
    g.item.forEach((p) => { hitung[STATUS_GRUP[p.status] || 'proses']++; });
    const total = g.item.length;
    const yt = s && s.jenis === 'youtube';
    const sampul = yt && s.id_video
      ? `<img src="https://i.ytimg.com/vi/${esc(s.id_video)}/mqdefault.jpg" alt="" loading="lazy" referrerpolicy="no-referrer"><span class="grup-main" aria-hidden="true"></span>`
      : App.ikon(s ? 'potong' : IKON_JENIS[g.jenis] || 'proyek');
    const judul = s ? s.judul : ({ template: 'Video dari template', foto: 'Video dari foto produk' }[g.jenis] || 'Proyek lainnya');
    const asal = yt
      ? `<span class="grup-label yt">YouTube</span>${s.channel ? `<span>${esc(s.channel)}</span>` : ''}`
      : s ? `<span class="grup-label">Video unggahan</span>${s.durasi_sumber ? `<span>Durasi ${esc(fmtDurasi(s.durasi_sumber))}</span>` : ''}`
        : `<span class="grup-label">${esc({ template: 'Template', foto: 'Foto' }[g.jenis] || 'Proyek')}</span>`;
    const satuan = s ? 'klip' : 'proyek';
    return `<header class="grup-kepala">
        <div class="grup-sampul${yt && s.id_video ? ' ada-gambar' : ''}" aria-hidden="true">${sampul}<span class="grup-jumlah">${App.ikon('potong')}${total} ${satuan}</span></div>
        <div class="grup-info">
          <div class="grup-asal">${asal}</div>
          <h2 class="grup-judul" title="${esc(judul)}">${esc(judul)}</h2>
          <div class="grup-statistik">
            <span class="grup-total"><b>${total}</b> ${satuan}</span>
            ${LABEL_STATUS_GRUP.filter(([k]) => hitung[k]).map(([k, n]) => `<span class="grup-chip ${k}"><i></i>${hitung[k]} ${n}</span>`).join('')}
          </div>
          <div class="grup-bar" role="img" aria-label="${hitung.siap} dari ${total} ${satuan} disetujui">${LABEL_STATUS_GRUP.filter(([k]) => hitung[k]).map(([k]) => `<i class="${k}" style="flex:${hitung[k]}"></i>`).join('')}</div>
        </div>
        <div class="grup-aksi">
          ${yt ? `<a class="tombol kecil grup-yt" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${App.ikon('panah')}Buka di YouTube</a>` : ''}
          ${g.item.some(bisaDihapus) ? `<button type="button" class="kecil bahaya grup-hapus" data-hapus-grup="${esc(g.kunci)}" title="Hapus semua ${satuan} ini" aria-label="Hapus semua ${satuan} dari ${esc(judul)}">${App.ikon('hapus')}</button>` : ''}
          <button type="button" class="kecil grup-lipat" data-lipat="${esc(g.kunci)}" aria-expanded="${grupTerbuka.has(g.kunci)}" aria-label="${grupTerbuka.has(g.kunci) ? 'Sembunyikan' : 'Tampilkan'} ${satuan} dari ${esc(judul)}"><span class="grup-panah" aria-hidden="true"></span></button>
        </div>
      </header>`;
  }

  const kartuDalamGrup = (p) => `<div class="kartu-bungkus">${P.kartuProyek(p, { dalamGrup: true })}${bisaDihapus(p)
    ? `<button type="button" class="kecil bahaya kartu-hapus" data-hapus="${esc(p.id)}" title="Hapus" aria-label="Hapus ${esc(p.judul)}">${App.ikon('hapus')}</button>` : ''}</div>`;

  const bagianGrup = (g) => `<section class="panel grup-proyek${grupTerbuka.has(g.kunci) ? '' : ' terlipat'}" data-grup="${esc(g.kunci)}" data-cari="${esc([g.sumber && g.sumber.judul, g.sumber && g.sumber.channel, ...g.item.map((p) => p.judul)].filter(Boolean).join(' ').toLowerCase())}">
      ${kepalaGrup(g)}
      <div class="grid proyek-grid grup-isi">${g.item.map(kartuDalamGrup).join('')}</div>
    </section>`;

  // Grup yang dibuka tidak boleh memanjang: tingginya dikunci sama dengan tinggi kotak saat tertutup.
  function kunciTinggi(sec) {
    sec.style.height = '';
    if (sec.classList.contains('terlipat')) return;
    sec.classList.add('terlipat');
    const h = sec.offsetHeight;
    sec.classList.remove('terlipat');
    sec.style.height = `${h}px`;
  }
  let jedaUkur = null;
  window.addEventListener('resize', () => {
    clearTimeout(jedaUkur);
    jedaUkur = setTimeout(() => $$('.grup-proyek:not(.terlipat)').forEach(kunciTinggi), 100);
  });

  App.daftar('proyek', async (ctx) => {
    if (ctx.params[0]) return P.detail(ctx, ctx.params[0]);
    const muat = async () => {
      const daftar = await get('/api/proyek');
      if (!App.aktif(ctx)) return;
      if (ctx.filter === 'foto') ctx.filter = 'semua';
      const f = ctx.filter || 'semua';
      const cocok = (k, p) => k === 'semua' || (k === 'aktif' ? !['disetujui', 'gagal'].includes(p.status) : p.jenis === k);
      const tampil = daftar.filter((p) => cocok(f, p));
      const grup = grupkan(tampil);
      const jumlahVideo = grup.filter((g) => g.sumber).length;
      const saring = [['semua', 'Semua'], ['aktif', 'Aktif'], ['potong', 'Potong klip'], ['template', 'Template']];
      const hitung = { siap: 0, tinjau: 0, proses: 0, gagal: 0 };
      daftar.forEach((p) => { hitung[STATUS_GRUP[p.status] || 'proses']++; });
      const totalVideo = grupkan(daftar).filter((g) => g.sumber).length;
      const poster = grupkan(daftar).map((g) => g.item.find((p) => p.ada_hasil)).filter(Boolean).slice(0, 3);
      const statistik = [['', daftar.length, 'total proyek'], ['siap', hitung.siap, 'disetujui'], ['tinjau', hitung.tinjau, 'perlu ditinjau'], ['proses', hitung.proses, 'diproses'], ['', totalVideo, 'video sumber']];
      const fokusCari = document.activeElement && document.activeElement.matches('.proyek-cari input') ? [document.activeElement.selectionStart, document.activeElement.selectionEnd] : null;
      ctx.el.innerHTML = `<section class="daftar-proyek">
        <header class="proyek-hero">
          <div class="proyek-hero-copy">
            <span class="agen-eyebrow"><i></i> KLIPORA <b>/</b> PUSAT PROYEK</span>
            ${App.judul('proyek', 'Proyek')}
            <p>Klip dikelompokkan per video sumber. Buka proyek untuk melihat detail, meninjau klip, atau mengunduh hasil yang sudah disetujui.</p>
            <a class="tombol br-putih proyek-cta" href="#/potong">${App.ikon('plus')}Potong klip baru</a>
          </div>
          ${poster.length ? `<div class="proyek-hero-poster" aria-hidden="true">${poster.map((p, i) => `<img src="${esc(thumb(p))}" alt="" loading="lazy" style="--i:${i}">`).join('')}</div>` : ''}
          <div class="agen-hero-stats proyek-hero-stats">${statistik.map(([k, n, label], i) => `${i ? '<i></i>' : ''}<div${k ? ` class="${k}"` : ''}><b>${n}</b><span>${label}</span></div>`).join('')}</div>
        </header>
        <div class="proyek-alat">
          <div class="proyek-filter" role="group" aria-label="Filter proyek">${saring.map(([k, n]) => `<button type="button" class="${f === k ? 'aktif' : ''}" aria-pressed="${f === k}" data-f="${k}">${n}<span class="jml">${daftar.filter((p) => cocok(k, p)).length}</span></button>`).join('')}</div>
          <label class="proyek-cari">${App.ikon('cari')}<input type="search" placeholder="Cari judul video, channel, atau klip…" aria-label="Cari proyek" value="${esc(ctx.cari || '')}"></label>
          <span class="redup kecil proyek-ringkas">${tampil.length} proyek${jumlahVideo ? ` · ${jumlahVideo} video sumber` : ''}</span>
        </div>
        ${tampil.length ? `<div class="grup-daftar">${grup.map(bagianGrup).join('')}</div><p class="kosong proyek-tanpa-hasil" hidden>Tidak ada proyek yang cocok dengan pencarian ini.</p>` : `<p class="kosong">${f === 'semua' ? 'Belum ada proyek.' : 'Tidak ada proyek yang cocok dengan filter ini.'}</p>`}
      </section>`;
      $$('[data-f]', ctx.el).forEach((b) => { b.onclick = () => { ctx.filter = b.dataset.f; muat(); }; });
      const kotakCari = $('.proyek-cari input', ctx.el);
      const terapkanCari = () => {
        ctx.cari = kotakCari.value;
        const q = ctx.cari.trim().toLowerCase();
        let ada = 0;
        $$('.grup-proyek', ctx.el).forEach((sec) => { const lolos = !q || sec.dataset.cari.includes(q); sec.hidden = !lolos; ada += lolos; });
        const kosong = $('.proyek-tanpa-hasil', ctx.el);
        if (kosong) kosong.hidden = !!ada;
      };
      kotakCari.oninput = terapkanCari;
      terapkanCari();
      if (fokusCari) { kotakCari.focus(); kotakCari.setSelectionRange(...fokusCari); }
      $$('.grup-proyek:not(.terlipat)', ctx.el).forEach(kunciTinggi);
      // Kepala grup bisa diklik di mana saja untuk membuka/menutup (kecuali tautan YouTube & tombol hapus).
      $$('.grup-kepala', ctx.el).forEach((h) => {
        h.onclick = (e) => {
          if (e.target.closest('a, [data-hapus-grup]')) return;
          const b = h.querySelector('[data-lipat]');
          const k = b.dataset.lipat;
          const buka = !grupTerbuka.has(k);
          if (buka) grupTerbuka.add(k); else grupTerbuka.delete(k);
          h.closest('.grup-proyek').classList.toggle('terlipat', !buka);
          kunciTinggi(h.closest('.grup-proyek'));
          b.setAttribute('aria-expanded', String(buka));
          b.setAttribute('aria-label', b.getAttribute('aria-label').replace(/^(Tampilkan|Sembunyikan)/, buka ? 'Sembunyikan' : 'Tampilkan'));
        };
      });
      $$('[data-hapus]', ctx.el).forEach((b) => {
        b.onclick = async () => {
          const p = tampil.find((x) => x.id === b.dataset.hapus);
          if (!p || !confirm(`Hapus "${p.judul}" beserta semua berkasnya?`)) return;
          const r = await App.sibuk(b, () => api('DELETE', `/api/proyek/${p.id}`));
          if (!r) return;
          App.toast('Proyek dihapus.');
          await muat();
        };
      });
      $$('[data-hapus-grup]', ctx.el).forEach((b) => {
        b.onclick = async () => {
          const g = grup.find((x) => x.kunci === b.dataset.hapusGrup);
          if (!g) return;
          const ids = g.item.filter(bisaDihapus).map((p) => p.id);
          const lewat = g.item.length - ids.length;
          const satuan = g.sumber ? 'klip' : 'proyek';
          const judul = g.sumber ? g.sumber.judul : 'grup ini';
          if (!confirm(`Hapus ${ids.length} ${satuan} dari "${judul}" beserta semua berkasnya?${lewat ? `\n${lewat} ${satuan} yang sedang diproses tidak ikut dihapus.` : ''}`)) return;
          const r = await App.sibuk(b, () => post('/api/proyek/hapus-banyak', { ids }));
          if (!r) return;
          grupTerbuka.delete(g.kunci);
          App.toast(`${r.dihapus.length} ${satuan} dihapus.${r.dilewati ? ` ${r.dilewati} dilewati karena sedang diproses.` : ''}`);
          await muat();
        };
      });
    };
    await muat();
    ctx.onEvent = (evs) => { if (App.adaEvent(evs, 'proyek')) muat().catch(() => {}); };
  });

  // ---------- detail proyek ----------
  function langkahDariStatus(p) {
    if (p.status === 'disetujui') return 'selesai';
    return {
      draf: 'd', menyusun_storyboard: 'd', menunggu_storyboard: 'd', menunggu_biaya: 'e', produksi: 'f', menunggu_review: 'g', gagal: 'f',
    }[p.status] || 'd';
  }

  P.detail = async (ctx, id) => {
    ctx.edit = null; // perubahan storyboard yang belum disimpan
    const muat = async (paksa) => {
      const p = await get(`/api/proyek/${id}`);
      if (!App.aktif(ctx)) return;
      if (!paksa && ctx.edit && ctx.p && ctx.p.status === p.status && p.status === 'menunggu_storyboard'
        && ctx.p.storyboard && p.storyboard && ctx.p.storyboard.versi === p.storyboard.versi) {
        ctx.p = p;
        return;
      }
      ctx.p = p;
      ctx.edit = null;
      gambar(ctx);
    };
    ctx.muat = muat;
    await muat(true);
    ctx.onEvent = (evs) => {
      if (App.adaEvent(evs, 'proyek', (d) => d.id === id)) {
        if (App.adaEvent(evs, 'proyek', (d) => d.id === id && d.status === 'dihapus')) { App.pergi('#/proyek'); return; }
        muat(false).catch(() => {});
      } else if (App.adaEvent(evs, 'tugas', (t) => t.proyek_id === id) && ctx.p && ctx.p.status === 'produksi') {
        P.segarkanTugas && P.segarkanTugas(ctx);
      }
    };
  };

  function gambar(ctx) {
    const p = ctx.p;
    const lewat = p.jenis === 'foto' && !(p.brief && p.brief.mode === 'ai') ? new Set(['e']) : null;
    const kepala = `<div class="baris antara"><div>
        <a class="kecil" href="#/proyek">← Semua proyek</a>
        ${App.judul(IKON_JENIS[p.jenis] || 'proyek', esc(p.judul))}
        <div>${badgeStatus(p.status)} ${badgeContoh(p.contoh)} ${p.brief && p.brief.mode === 'ai' ? '<span class="badge ai">mode klip AI</span>' : ''}
          ${p.brief ? `<span class="badge">${esc(p.brief.tujuan)}</span> <span class="badge">${esc(p.brief.durasi)} dtk</span> <span class="badge">${esc(p.brief.gaya)}</span>` : ''}
          ${p.rapat_id ? `<span class="badge">dari rapat</span>` : ''}</div>
      </div>
      <div class="baris">${['produksi', 'menyusun_storyboard'].includes(p.status) ? '' : '<button class="kecil bahaya" id="hapus">Hapus</button>'}</div></div>`;
    let isi = '';
    if (p.status === 'gagal') isi += P.viewGagal(p);
    if (p.jenis === 'foto') {
      if (['draf', 'menyusun_storyboard'].includes(p.status)) isi += viewMenyusun(p);
      else if (p.status === 'menunggu_storyboard') isi += viewStoryboard(p, true);
      else if (p.status === 'menunggu_biaya') isi += P.viewBiaya(p) + lipat('Storyboard yang disetujui', viewStoryboard(p, false));
      else if (p.status === 'produksi') isi += P.viewProduksi(p) + lipat('Storyboard', viewStoryboard(p, false));
      else if (['menunggu_review', 'disetujui'].includes(p.status)) isi += P.viewHasil(p) + P.viewKlipAi(p) + lipat('Storyboard', viewStoryboard(p, false));
      else if (p.status === 'gagal' && p.storyboard) isi += P.viewKlipAi(p) + lipat('Storyboard', viewStoryboard(p, false), true);
    } else {
      isi += P.viewNonFoto(p);
    }
    ctx.el.innerHTML = kepala + (p.jenis === 'foto' ? App.stepper(langkahDariStatus(p), lewat) : '') + isi;
    pasangEvent(ctx);
    if (P.pasangEventHasil) P.pasangEventHasil(ctx);
  }
  P.gambar = gambar;

  const lipat = (judul, html, buka) => `<details class="panel"${buka ? ' open' : ''}><summary><b>${esc(judul)}</b></summary>${html}</details>`;
  P.lipat = lipat;

  function viewMenyusun(p) {
    const sb = p.storyboard_draf;
    return `<div class="panel"><h2>d. Bima Santoso sedang menyusun storyboard…</h2>
      <p class="redup">${esc(p.pesan || 'Membaca brief, panduan hook, dan aturan klaim produk.')}</p>${progres(p.progres)}
      <p class="kecil">Pantau status tim agen di <a href="#/beranda">Beranda</a>.</p>
      ${sb && sb.adegan ? `<div class="sb-daftar" style="margin-top:10px">${sb.adegan.map((a) => kartuAdegan(p, a, false)).join('')}</div>` : ''}</div>`;
  }

  // ---------- storyboard ----------
  function masalahAdegan(p, no) {
    const c = p.cek_storyboard || {};
    const m = [];
    for (const k of c.klaim || []) if (k.adegan === no && !k.lolos) m.push(...k.masalah.map((x) => x.pesan || `${x.jenis}: ${x.istilah}`));
    for (const e of c.etika || []) if (e.adegan === no) m.push(...(e.masalah || []).map((x) => (typeof x === 'string' ? x : x.pesan || JSON.stringify(x))));
    return m;
  }

  function kartuAdegan(p, a, bisaEdit) {
    const masalah = masalahAdegan(p, a.no);
    const fotoUrl = p.foto && p.foto[a.foto] ? `/api/proyek/${p.id}/foto/${a.foto}` : '';
    const modeAi = p.brief && p.brief.mode === 'ai';
    const gerakan = ['zoom-in', 'zoom-out', 'geser-kanan', 'geser-kiri'];
    const teks = bisaEdit
      ? `<label class="isian kecil">Teks layar<textarea data-no="${a.no}" data-f="teks_layar" maxlength="120">${esc(a.teks_layar)}</textarea></label>
         <label class="isian kecil">Narasi voice-over<textarea data-no="${a.no}" data-f="narasi" maxlength="400">${esc(a.narasi)}</textarea></label>
         <div class="baris"><select data-no="${a.no}" data-f="gerakan">${gerakan.map((g) => `<option ${a.gerakan === g ? 'selected' : ''}>${g}</option>`).join('')}</select>
           ${modeAi ? `<label class="centang"><input type="checkbox" data-no="${a.no}" data-f="ai" ${a.ai ? 'checked' : ''}> Klip AI</label>` : ''}</div>`
      : `<div class="kecil"><b>Narasi:</b> ${esc(a.narasi || '—')}</div><div class="kecil redup">Gerakan: ${esc(a.gerakan)}</div>`;
    return `<div class="sb-kartu ${masalah.length ? 'bermasalah' : ''}">
      <div class="gambar">${fotoUrl ? `<img src="${esc(fotoUrl)}" alt="Foto ${a.foto + 1}" loading="lazy">` : ''}
        <div class="pojok"><span class="badge">#${a.no}</span><span class="badge">${esc(a.peran)}</span><span class="badge">${esc(Number(a.durasi).toFixed(1))} dtk</span>${a.ai ? '<span class="badge ai">AI</span>' : ''}</div>
        <div class="lapis">${esc(a.teks_layar)}</div></div>
      <div class="isi">
        <div class="kecil redup">Foto ${a.foto + 1} · mulai ${esc(Number(a.mulai || 0).toFixed(1))} dtk</div>
        ${teks}
        ${a.ai && a.prompt_klip ? `<div class="prompt" title="Prompt untuk penyedia video (bingkai awal = foto asli)"><b>Prompt klip:</b> ${esc(a.prompt_klip.prompt)}</div>` : ''}
        ${a.ai_peringatan ? `<div class="peringatan kecil">${esc(a.ai_peringatan)}</div>` : ''}
        ${masalah.map((m) => `<div class="masalah">⚠ ${esc(m)}</div>`).join('')}
      </div></div>`;
  }

  function viewStoryboard(p, bisaEdit) {
    const sb = p.storyboard;
    if (!sb) return '<p class="redup">Storyboard belum ada.</p>';
    const cek = p.cek_storyboard || { lolos: true };
    const shot = (p.shot_list || []).map((s) => `<tr><td>${esc(s.adegan)}</td><td>${esc(s.waktu)}</td><td>${esc(s.sumber)}</td><td>${esc(s.kamera)}</td><td>${esc(s.transisi_masuk)}</td>
      <td>${esc(s.teks && s.teks.isi)}<div class="redup kecil">${esc(s.teks && s.teks.posisi)}</div></td><td>${esc(s.voice_over && s.voice_over.naskah)}</td></tr>`).join('');
    const atas = bisaEdit ? `<h2>d. Tinjau storyboard & naskah</h2>
      <p class="sub">Edit teks, narasi, atau gerakan bila perlu. Video baru dirender setelah Anda menyetujui storyboard ini.</p>` : '';
    return `<div class="${bisaEdit ? 'panel' : ''}">${atas}
      <div class="baris kecil redup">Versi ${esc(sb.versi)} · ${esc(sb.durasi)} dtk · gaya ${esc(sb.gaya)} · transisi ${esc(sb.adegan && sb.adegan.some((a) => a.transisi) ? 'bervariasi 🎬' : sb.transisi)} · musik: ${esc(sb.musik_suasana)} · bahasa ${esc(sb.bahasa)}
        ${bisaEdit ? `<label class="centang"><input type="checkbox" id="sb-subtitle" ${sb.subtitle !== false ? 'checked' : ''}> Subtitle</label>` : `· subtitle ${sb.subtitle !== false ? 'ya' : 'tidak'}`}</div>
      ${cek.lolos ? '<div class="info-kotak">✅ Teguh Wibowo: tidak ada klaim di luar data produk dan prompt AI aman (tanpa orang nyata/wajah).</div>'
        : '<div class="galat-kotak">❌ Teguh Wibowo menandai teks yang memuat klaim di luar data Anda atau prompt yang tidak etis. Perbaiki kartu bertanda merah, lalu simpan.</div>'}
      ${(cek.peringatan || []).map((w) => `<div class="peringatan kecil">${esc(w)}</div>`).join('')}
      <div class="sb-daftar">${sb.adegan.map((a) => kartuAdegan(p, a, bisaEdit)).join('')}</div>
      ${(sb.catatan || []).length ? `<h3>Catatan Bima Santoso</h3><ul class="kecil">${sb.catatan.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}
      ${(sb.panduan || []).length ? `<p class="kecil redup">Panduan dipakai: ${sb.panduan.map(esc).join(', ')}</p>` : ''}
      ${(p.catatan_revisi || []).length ? `<p class="kecil redup">Riwayat permintaan revisi: ${p.catatan_revisi.map((c) => `"${esc(c.catatan || c)}"`).join(', ')}</p>` : ''}
      <details><summary>Shot list (${(p.shot_list || []).length} shot)</summary>
        <div style="overflow-x:auto"><table><thead><tr><th>#</th><th>Waktu</th><th>Sumber</th><th>Kamera</th><th>Transisi</th><th>Teks</th><th>Voice-over</th></tr></thead><tbody>${shot}</tbody></table></div></details>
      ${bisaEdit ? `<div class="panel panel-aksi">
        <div class="baris antara"><span id="status-edit" class="kecil redup">Tidak ada perubahan.</span>
          <div class="baris"><button id="simpan-sb">💾 Simpan perubahan</button>
          <button class="utama" id="setujui-sb" ${cek.lolos ? '' : 'disabled title="Perbaiki dulu masalah yang ditandai"'}>${App.ikon('centang')}Setujui storyboard${p.brief.mode === 'ai' ? ' → estimasi biaya' : ' → mulai produksi'}</button></div></div>
        <label class="isian">Minta revisi ke Bima Santoso <small>mis. "lebih energik", "foto 2 di awal", "hook lebih singkat"</small>
          <div class="chat-alur"><input type="text" id="catatan-revisi" placeholder="Catatan revisi"><button id="revisi-sb">🔁 Minta revisi</button></div></label>
      </div>` : ''}</div>`;
  }
  P.viewStoryboard = viewStoryboard;

  // ---------- event ----------
  function kumpulkanEdit(ctx) {
    const peta = {};
    $$('[data-no][data-f]', ctx.el).forEach((i) => {
      const no = Number(i.dataset.no);
      peta[no] = peta[no] || { no };
      peta[no][i.dataset.f] = i.type === 'checkbox' ? i.checked : i.value;
    });
    const sub = $('#sb-subtitle', ctx.el);
    return { adegan: Object.values(peta), subtitle: sub ? sub.checked : undefined };
  }

  async function simpanEdit(ctx) {
    const p = await api('PUT', `/api/proyek/${ctx.p.id}/storyboard`, kumpulkanEdit(ctx));
    ctx.p = p;
    ctx.edit = null;
    gambar(ctx);
    App.toast(p.cek_storyboard && p.cek_storyboard.lolos ? 'Storyboard disimpan & lolos pemeriksaan.' : 'Disimpan, tetapi masih ada masalah yang ditandai.', !(p.cek_storyboard && p.cek_storyboard.lolos));
    return p;
  }

  function pasangEvent(ctx) {
    const p = ctx.p;
    const el = ctx.el;
    const hapus = $('#hapus', el);
    if (hapus) {
      hapus.onclick = async () => {
        if (!confirm('Hapus proyek ini beserta semua berkasnya?')) return;
        await App.sibuk(hapus, () => api('DELETE', `/api/proyek/${p.id}`));
        App.toast('Proyek dihapus.');
        App.pergi('#/proyek');
      };
    }
    const cobaLagi = $('#coba-lagi', el);
    if (cobaLagi) cobaLagi.onclick = () => App.sibuk(cobaLagi, async () => { await post(`/api/proyek/${p.id}/coba-lagi`); App.toast('Diproses ulang.'); await ctx.muat(true); });

    const revisi = $('#revisi-sb', el);
    if (revisi) {
      revisi.onclick = () => App.sibuk(revisi, async () => {
        const catatan = ($('#catatan-revisi', el) || {}).value || '';
        await post(`/api/proyek/${p.id}/storyboard/revisi`, { catatan });
        App.toast('Bima Santoso menyusun ulang storyboard…');
        ctx.edit = null;
        await ctx.muat(true);
      });
    }
    if (p.status !== 'menunggu_storyboard') return;
    $$('[data-no][data-f]', el).forEach((i) => {
      const tandai = () => {
        ctx.edit = true;
        const s = $('#status-edit', el);
        if (s) { s.textContent = '● Ada perubahan yang belum disimpan.'; s.className = 'kecil tebal'; }
        if (i.dataset.f === 'teks_layar') {
          const lapis = i.closest('.sb-kartu').querySelector('.lapis');
          if (lapis) lapis.textContent = i.value;
        }
      };
      i.addEventListener('input', tandai);
      i.addEventListener('change', tandai);
    });
    const sub = $('#sb-subtitle', el);
    if (sub) sub.onchange = () => { ctx.edit = true; };
    $('#simpan-sb', el).onclick = (e) => App.sibuk(e.currentTarget, () => simpanEdit(ctx));
    $('#setujui-sb', el).onclick = (e) => App.sibuk(e.currentTarget, async () => {
      let q = ctx.p;
      if (ctx.edit) {
        q = await simpanEdit(ctx);
        if (!q.cek_storyboard || !q.cek_storyboard.lolos) return;
      }
      const r = await post(`/api/proyek/${q.id}/storyboard/setujui`);
      ctx.edit = null;
      App.toast(r.status === 'menunggu_biaya' ? 'Storyboard disetujui. Tinjau estimasi biaya klip AI.' : 'Storyboard disetujui. Produksi dimulai!');
      await ctx.muat(true);
    });
  }
})();
