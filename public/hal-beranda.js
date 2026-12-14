/* Halaman Beranda: hero, ringkasan, pilihan mode, status tim agen */
(function () {
  'use strict';
  const { $, esc, get } = App;

  const DIPROSES = ['menyusun_storyboard', 'produksi'];
  const MENUNGGU = ['menunggu_storyboard', 'menunggu_biaya', 'menunggu_review'];
  const LABEL_AGEN = { bekerja: 'Bekerja', menunggu: 'Menunggu Anda', santai: 'Siaga', rapat: 'Rapat' };

  // Isi bertema Potong Klip, dipakai Beranda dasbor dan halaman depan publik.
  const KLIP = {
    cara: {
      judul: 'Dari video panjang ke klip <span class="lp-gradien">dalam 4 langkah</span>',
      sub: 'Anda tetap memegang kendali: tidak ada klip yang bisa diunduh tanpa persetujuan Anda.',
      langkah: [
        { ik: 'i-unduh', judul: 'Pilih video', isi: 'Unggah file dari perangkat atau tempel link YouTube.', oleh: 'Anda' },
        { ik: 'i-potong', judul: 'Tentukan bagian', isi: 'Atur titik mulai dan durasi sendiri, atau biarkan bagian terbaik dipilihkan otomatis.', oleh: 'Anda' },
        { ik: 'i-template', judul: 'Agen memproses', isi: 'Video dipotong, diubah ke format vertikal, lalu diberi subtitle dan efek.', oleh: 'Arjuna Hidayat & Laras Wulandari' },
        { ik: 'i-centang', judul: 'Tinjau & unduh', isi: 'Putar pratinjau, setujui, lalu unduh klip dan file subtitle .srt.', oleh: 'Anda' },
      ],
      jaminan: ['File sendiri atau link YouTube', 'Persetujuan Anda sebelum diunduh', 'Tidak ada posting otomatis'],
    },
    fitur: {
      judul: 'Semua yang dibutuhkan klip pendek',
      sub: 'Cepat, rapi, dan tetap dalam kendali Anda.',
      sorotJudul: 'Satu klip pendek, semuanya sudah terpasang',
      sorotIsi: 'Potongan terbaik, subtitle, format vertikal, dan efek digabung otomatis. Tinggal tinjau lalu unduh.',
      chip: ['<svg class="ik"><use href="#i-bintang"/></svg>Dipilih otomatis', 'CC&nbsp; Subtitle aktif'],
      sorotNama: 'Klip sorotan',
      sorotKet: '30 dtk',
      daftar: [
        { ik: 'i-template', w: 'biru', judul: 'Subtitle otomatis', isi: 'Subtitle YouTube diselaraskan per kata dengan suara, atau tulis transkrip sendiri.' },
        { ik: 'i-bintang', w: 'utama', judul: 'Pilihkan bagian terbaik', isi: 'Momen yang paling sering diputar ulang dan ucapan paling menarik dipilih otomatis.' },
        { ik: 'i-potong', w: 'ungu', judul: 'Format vertikal', isi: 'Crop kiri, tengah, kanan, atau latar buram agar video mendatar tetap rapi.' },
        { ik: 'i-mata', w: 'pink', judul: 'Efek sinematik', isi: 'Warna, zoom hentak, kilau pembuka, dan bar progres ditambahkan otomatis.' },
        { ik: 'i-unduh', w: 'kuning', judul: 'File .srt siap unggah', isi: 'Selain video, berkas subtitle ikut tersedia untuk diunggah ke media sosial.' },
        { ik: 'i-agen', w: 'hijau', judul: 'Izin & etika', isi: 'Hanya video milik Anda atau yang sudah diizinkan pemiliknya. Tidak ada posting otomatis.' },
      ],
    },
    faq: [
      ['Video apa saja yang bisa dipotong?', 'File MP4, MOV, atau WebM dari perangkat Anda, atau link YouTube (youtube.com/watch, youtu.be, dan shorts). Video harus milik Anda atau sudah ada izin dari pemiliknya.'],
      ['Bagaimana bagian terbaik dipilih?', 'Untuk link YouTube, Klipora menilai bagian yang paling sering diputar ulang penonton dan isi ucapannya, serta menghindari intro dan outro. Hasilnya 3–5 opsi klip yang tidak saling tumpang tindih.'],
      ['Berapa panjang klipnya?', 'Maksimal 90 detik per klip. Mode pilihkan otomatis memakai durasi bawaan 30 detik per opsi.'],
      ['Dari mana subtitle-nya?', 'Untuk link YouTube, subtitle diambil dari YouTube dan diselaraskan per kata dengan suara. Untuk file sendiri, tulis transkripnya di kolom yang tersedia.'],
      ['Apakah klip langsung diposting ke media sosial?', 'Tidak. Tidak ada posting otomatis. Setiap klip harus Anda setujui sebelum bisa diunduh.'],
    ],
    cta: { judul: 'Siap membuat klip pertama Anda?', isi: 'Siapkan video atau link YouTube, sisanya biar tim agen yang mengerjakan.', ik: 'i-potong' },
  };

  function contohField(t, key) {
    const f = (t.field || []).find((x) => x.key === key);
    return f ? f.contoh : '';
  }

  const AKSEN_TPL = { promo: '#FFE066', diskon: '#FFFFFF', hitung_mundur: '#5BC0BE', testimoni: '#FFE8A3', cara_pesan: '#F9F871', pengumuman: '#E9C46A' };
  const IKON_TPL = {
    promo: '<path d="M3 9h18l-1.5 11h-15z"/><path d="M8 9V7a4 4 0 0 1 8 0v2"/>',
    diskon: '<path d="M20 12 12 20l-8-8V4h8z"/><circle cx="8" cy="8" r="1.5"/>',
    hitung_mundur: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/>',
    testimoni: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    cara_pesan: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>',
    pengumuman: '<path d="M3 11v2a1 1 0 0 0 1 1h3l6 4V6L7 10H4a1 1 0 0 0-1 1z"/><path d="M17 8a5 5 0 0 1 0 8"/>',
  };
  const rp = (x) => `Rp${Number(x).toLocaleString('id-ID')}`;

  function isiTemplate(t) {
    const v = (k) => contohField(t, k);
    const nama = v('nama') || v('judul') || t.nama;
    switch (t.id) {
      case 'promo':
        return `<span class="tl-kecil">Promo spesial</span><b class="tl-judul">${esc(nama)}</b>
          ${v('deskripsi') ? `<span class="tl-teks">${esc(v('deskripsi'))}</span>` : ''}
          ${v('harga') ? `<span class="tl-harga">${rp(v('harga'))}</span>` : ''}
          <span class="tl-tombol">Pesan sekarang</span>`;
      case 'diskon': {
        const awal = Number(v('harga_awal')), akhir = Number(v('harga'));
        const persen = awal > akhir && akhir > 0 ? Math.round(((awal - akhir) / awal) * 100) : 0;
        return `${persen ? `<span class="tl-stempel"><small>hemat</small>${persen}%</span>` : ''}<b class="tl-judul">${esc(nama)}</b>
          ${awal ? `<s class="tl-coret">${rp(awal)}</s>` : ''}${akhir ? `<span class="tl-harga">${rp(akhir)}</span>` : ''}
          ${v('periode_promo') ? `<span class="tl-pil">Berlaku ${esc(v('periode_promo'))}</span>` : ''}`;
      }
      case 'hitung_mundur': {
        const tgl = v('tanggal');
        const hari = tgl ? Math.max(0, Math.round((new Date(`${tgl}T00:00:00`) - new Date(new Date().toDateString())) / 864e5)) : 14;
        return `<span class="tl-kecil">${esc(v('nama') || 'Segera hadir')}</span><b class="tl-judul">${esc(v('acara') || nama)}</b>
          <span class="tl-cincin"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.5"/><circle class="tl-cincin-isi" cx="18" cy="18" r="15.5" pathLength="100"/></svg><b>${hari}</b><small>hari lagi</small></span>`;
      }
      case 'testimoni': {
        const pemberi = v('testimoni_nama') || 'Pelanggan';
        const inisial = pemberi.replace(/^(ibu|bapak|bu|pak|kak|mas|mbak)\s+/i, '').slice(0, 1).toUpperCase();
        return `<span class="tl-kecil">Kata pelanggan</span><span class="tl-kutip">&ldquo;</span>
          <span class="tl-teks tl-miring">${esc(v('testimoni_teks') || 'Kutipan asli dari pelanggan Anda.')}</span>
          <span class="tl-orang"><i>${esc(inisial)}</i>${esc(pemberi)}</span><b class="tl-judul tl-kecil-judul">${esc(nama)}</b>`;
      }
      case 'cara_pesan': {
        const langkah = String(v('langkah') || '').split(/\n+/).filter(Boolean).slice(0, 4);
        return `<span class="tl-kecil">Cara pesan</span><b class="tl-judul">${esc(nama)}</b>
          <ol class="tl-langkah">${langkah.map((l) => `<li>${esc(l)}</li>`).join('')}</ol>
          ${v('kontak') ? `<span class="tl-pil">${esc(v('kontak'))}</span>` : ''}`;
      }
      case 'pengumuman':
        return `<span class="tl-ikon-besar"><svg viewBox="0 0 24 24">${IKON_TPL.pengumuman}</svg></span><span class="tl-kecil">Pengumuman</span>
          <b class="tl-judul">${esc(v('judul') || nama)}</b>${v('isi') ? `<span class="tl-teks">${esc(v('isi'))}</span>` : ''}
          ${v('nama') ? `<span class="tl-pil">${esc(v('nama'))}</span>` : ''}`;
      default:
        return `<b class="tl-judul">${esc(nama)}</b><span class="tl-tombol">Pesan sekarang</span>`;
    }
  }

  function renderTemplate(daftar) {
    return daftar.map((t, n) => {
      const [a, b] = t.warna || ['#9b1c31', '#4f0a18'];
      const aksen = t.aksen || AKSEN_TPL[t.id] || '#FFE066';
      const isian = (t.field || []).length;
      return `<a class="br-tpl" href="#/template?jenis=${esc(t.id)}" style="--n:${n}">
        <div class="br-tpl-layar tl-${esc(t.id)}" style="--a:${esc(a)};--b:${esc(b)};--aksen:${esc(aksen)}">
          <span class="tl-status" aria-hidden="true"><span>9:41</span><i></i><span class="tl-sinyal"><i></i><i></i><i></i></span></span>
          <span class="br-tpl-jenis"><svg viewBox="0 0 24 24" aria-hidden="true">${IKON_TPL[t.id] || IKON_TPL.promo}</svg>${esc(t.nama)}</span>
          <span class="tl-isi">${isiTemplate(t)}</span>
          <span class="br-tpl-main" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg></span>
          <span class="br-tpl-garis" aria-hidden="true"><i></i></span>
        </div>
        <div class="br-tpl-info">
          <div class="br-tpl-info-atas"><b>${esc(t.nama)}</b><span class="br-tpl-panah" aria-hidden="true">→</span></div>
          <span>${esc(t.deskripsi)}</span>
          <small class="br-tpl-meta">9:16 · ${isian ? `${isian} isian` : 'isi data'} · tanpa klip AI</small>
        </div></a>`;
    }).join('');
  }

  function animasiAngka(root) {
    root.querySelectorAll('[data-angka]').forEach((el) => {
      const target = Number(el.dataset.angka) || 0;
      if (!target || matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = target; return; }
      const mulai = performance.now();
      const langkah = (t) => {
        const k = Math.min(1, (t - mulai) / 900);
        el.textContent = Math.round(target * (1 - Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(langkah);
      };
      requestAnimationFrame(langkah);
    });
  }

  function pasangMuncul(root) {
    const el = root.querySelectorAll('.br-muncul');
    if (!('IntersectionObserver' in window)) { el.forEach((x) => x.classList.add('terlihat')); return null; }
    const io = new IntersectionObserver((entri) => {
      for (const e of entri) if (e.isIntersecting) { e.target.classList.add('terlihat'); io.unobserve(e.target); }
    }, { rootMargin: '0px 0px -60px 0px', threshold: 0.08 });
    el.forEach((x) => io.observe(x));
    return io;
  }


  const bagianCaraKerja = (o = KLIP.cara) => `
      <section class="br-bagian br-cara br-muncul" id="lp-cara">
        <div class="br-cara-latar" aria-hidden="true"><i class="br-cara-sinar a"></i><i class="br-cara-sinar b"></i>
          <svg viewBox="0 0 1200 400" preserveAspectRatio="none"><defs><linearGradient id="br-cara-pita" x1="0" x2="1"><stop offset="0" stop-color="#96b6c7"/><stop offset=".5" stop-color="#d5e9f1"/><stop offset="1" stop-color="#96b6c7"/></linearGradient></defs>
            <g fill="none" stroke="url(#br-cara-pita)" stroke-linecap="round">${[0, 1, 2, 3, 4].map((k) => `<path d="M-40 ${330 - k * 9} C 300 ${250 - k * 12}, 620 ${390 - k * 8}, 1240 ${150 - k * 14}" stroke-width="${1.6 - k * 0.2}" opacity="${0.55 - k * 0.08}"/>`).join('')}</g></svg>
        </div>
        <div class="br-judul-bagian tengah"><span class="br-eyebrow kaca">Cara kerja</span><h2>${o.judul}</h2><p>${o.sub}</p></div>
        <ol class="br-langkah">
          ${o.langkah.map((l, i) => `<li style="--i:${i}">
            <div class="br-langkah-atas"><span class="br-ikon besar"><svg class="ik"><use href="#${l.ik}"/></svg></span><span class="br-langkah-no">0${i + 1}</span></div>
            <h3>${l.judul}</h3><p>${l.isi}</p>
            <span class="br-langkah-oleh"><svg class="ik"><use href="#${l.oleh === 'Anda' ? 'i-orang' : 'i-agen'}"/></svg>${l.oleh}</span></li>`).join('')}
        </ol>
        <div class="br-cara-jaminan">
          ${o.jaminan.map((j) => `<span><svg class="ik"><use href="#i-centang"/></svg>${j}</span>`).join('\n          ')}
        </div>
      </section>`;

  const sorotanContoh = (o) => `
          <div class="br-fitur-sorot">
            <span class="br-eyebrow kaca">Hasil akhir</span>
            <h3>${o.sorotJudul}</h3>
            <p>${o.sorotIsi}</p>
            <div class="br-sorot-hp">
              ${o.gambar ? `<img src="${esc(o.gambar)}" alt="${esc(o.alt || '')}" loading="lazy">` : ''}
              ${o.contoh ? '<span class="badge contoh">data contoh</span>' : ''}
              <span class="br-sorot-chip satu">${o.chip[0]}</span>
              <span class="br-sorot-chip dua">${o.chip[1]}</span>
              <div class="br-sorot-bawah">
                <b>${esc(o.sorotNama)}</b><span class="br-sorot-harga">${esc(o.sorotKet)}</span>
                <div class="br-sorot-gelombang" aria-hidden="true">${Array.from({ length: 22 }, (_, k) => `<i style="--k:${k}"></i>`).join('')}</div>
              </div>
            </div>
          </div>`;

  function sorotanStudio(klip) {
    const id = klip && encodeURIComponent(klip.id);
    const cahaya = `<svg class="bt-cahaya" viewBox="0 0 160 140" preserveAspectRatio="none" fill="none" stroke="currentColor" aria-hidden="true" focusable="false">
      <path d="M0 70 q40 -76 80 0 t80 0 t80 0 t80 0" stroke-width="2.4"/>
      <path d="M-24 72 q40 -55 80 0 t80 0 t80 0 t80 0 t80 0" opacity=".7"/>
      <path d="M-50 67 q40 -88 80 0 t80 0 t80 0 t80 0 t80 0" opacity=".45"/></svg>`;
    return `<article class="br-fitur-sorot br-tayang" aria-labelledby="bt-judul">
      <header class="bt-kepala"><span><svg class="bt-logo-ikon" aria-hidden="true" focusable="false"><use href="#logo-klipora-ikon"/></svg> Klipora Studio</span><span>Hasil akhir</span></header>
      <div class="bt-panggung">
        ${cahaya}
        <svg class="bt-logo" viewBox="0 0 1564 452" aria-hidden="true" focusable="false"><use href="#logo-klipora"/></svg>
        ${cahaya}
      </div>
      <div class="bt-aksi">
        <h3 id="bt-judul">Ruang tayang</h3>
        <a class="bt-tautan" href="${klip ? `#/proyek/${esc(id)}` : '#/potong'}">${klip ? 'Lihat hasil klip' : 'Buat klip pertama'} ${App.ikon('panah')}</a>
      </div>
    </article>`;
  }

  const bagianFitur = (o = KLIP.fitur, sorotan = sorotanContoh(o)) => `
      <section class="br-bagian br-muncul" id="lp-fitur">
        <div class="br-judul-bagian tengah"><span class="br-eyebrow">Fitur</span><h2>${o.judul}</h2><p class="redup">${o.sub}</p></div>
        <div class="br-fitur-grid">
          ${sorotan}
          ${o.daftar.map((f, i) => `<div class="br-fitur" style="--i:${i}"><span class="br-ikon ${f.w}"><svg class="ik"><use href="#${f.ik}"/></svg></span><h3>${f.judul}</h3><p>${f.isi}</p></div>`).join('')}
        </div>
      </section>`;

  const bagianFaq = (sub, ekstra = '', daftar = KLIP.faq) => `
      <section class="br-bagian br-faq-wadah br-muncul" id="lp-faq">
        <div class="br-faq-kiri"><div class="br-judul-bagian"><span class="br-eyebrow">FAQ</span><h2>Pertanyaan yang sering diajukan</h2><p class="redup">${esc(sub)}</p></div>${ekstra}</div>
        <div class="br-faq">${daftar.map(([q, a], i) => `<details ${i === 0 ? 'open' : ''}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>
      </section>`;

  const bagianCta = (o) => `
      <section class="br-cta br-muncul">
        <div><h2>${esc(o.judul || 'Siap membuat klip pertama Anda?')}</h2><p>${esc(o.isi || 'Siapkan satu video panjang, sisanya biar tim agen yang mengerjakan.')}</p></div>
        <div class="br-hero-aksi"><a class="tombol br-putih" href="${o.href}"><svg class="ik"><use href="#${o.ik || 'i-buat'}"/></svg>${esc(o.teks)}</a>${o.kedua ? `<a class="tombol br-kaca" href="${o.kedua[0]}">${esc(o.kedua[1])}</a>` : ''}</div>
      </section>`;

  function bagianFooter(publik) {
    const kolom = publik
      ? `<nav><b>Produk</b><a href="#/daftar">Potong dari File</a><a href="#/daftar">Potong dari Link YouTube</a><a href="#/daftar">Subtitle Otomatis</a></nav>
        <nav><b>Akun</b><a href="#/masuk">Masuk</a><a href="#/daftar">Daftar gratis</a></nav>
        <nav><b>Etika</b><span>Tanpa posting otomatis</span><span>Hanya video milik sendiri atau berizin</span><span>Persetujuan sebelum unduh</span></nav>`
      : `<nav><b>Produksi</b><a href="#/potong">Potong Klip</a><a href="#/proyek">Proyek</a></nav>
        <nav><b>Tim</b><a href="#/kantor">Kantor Virtual</a><a href="#/agen">Agen</a></nav>
        <nav><b>Lainnya</b><a href="#/laporan">Laporan</a><a href="#/pengaturan">Pengaturan</a></nav>`;
    return `<footer class="br-footer">
        <div class="br-footer-merek"><span class="logo"><svg viewBox="0 0 380 380" aria-hidden="true"><use href="#logo-klipora-ikon"/></svg></span><div><b>Klipora</b><p>Potong video panjang jadi klip pendek bersubtitle, dibantu tim agen AI.</p></div></div>
        ${kolom}
        <p class="br-footer-bawah">© ${new Date().getFullYear()} Klipora · Musik & font berlisensi · Tidak ada posting otomatis</p>
      </footer>`;
  }

  const inisial = (n) => String(n || '?').split(/\s+/).map((k) => k[0]).join('').slice(0, 2).toUpperCase();

  function renderStat(proyek) {
    const n = (f) => proyek.filter(f).length;
    const data = [
      { ik: 'i-proyek', w: 'utama', angka: proyek.length, label: 'Total proyek' },
      { ik: 'i-jam', w: 'biru', angka: n((p) => DIPROSES.includes(p.status)), label: 'Sedang diproses' },
      { ik: 'i-centang', w: 'kuning', angka: n((p) => MENUNGGU.includes(p.status)), label: 'Menunggu persetujuan' },
      { ik: 'i-buat', w: 'hijau', angka: n((p) => p.status === 'disetujui'), label: 'Video siap unduh' },
    ];
    return data.map((s) => `<div class="br-stat"><span class="br-ikon ${s.w}"><svg class="ik"><use href="#${s.ik}"/></svg></span>
      <div><div class="br-angka" data-angka="${s.angka}">${s.angka}</div><div class="br-label">${s.label}</div></div></div>`).join('');
  }

  const RUANG_NAMA = { koordinasi: 'Koordinasi', 'studio-kreasi': 'Studio Kreasi', 'ruang-suara': 'Ruang Suara', 'ruang-edit': 'Ruang Edit', 'meja-naskah': 'Meja Naskah', 'ruang-mutu': 'Ruang Mutu', 'ruang-rapat': 'Ruang Rapat' };
  const TUGAS_KLIP = { 'kak-alur': 'Membagi tugas', 'mas-kreasi': 'Pilih momen terbaik', 'mbak-suara': 'Subtitle selaras suara', 'kak-potong': 'Potong & reframe 9:16', 'mbak-kata': 'Caption & hashtag', 'pak-nilai': 'Cek mutu & izin' };

  function kartuAgen(def, s) {
    const st = (s && s.status) || 'santai';
    const teks = (s && s.bubble) || (st === 'santai' ? TUGAS_KLIP[def.id] || 'Siap membantu' : '');
    const ruang = RUANG_NAMA[(s && s.ruang) || def.ruang] || RUANG_NAMA[def.ruang] || '';
    return `<div class="br-kv-ruang st-agen-${esc(st)}" id="br-agen-${esc(def.id)}" style="--warna:${esc(def.warna)}">
      <span class="br-kv-label">${esc(ruang)}</span>
      <span class="br-kv-meja" aria-hidden="true"><i></i></span>
      <span class="br-avatar">${esc(inisial(def.nama))}<i></i></span>
      <div class="br-kv-nama"><b>${esc(def.nama)}</b><span class="br-pil">${esc(LABEL_AGEN[st] || st)}</span></div>
      <div class="br-kv-jabatan">${esc(def.jabatan)}</div>
      <div class="br-kv-bubble" title="${esc(teks)}">${esc(teks)}</div>
    </div>`;
  }

  const hitungSibuk = (status) => Object.values(status).filter((s) => s && ['bekerja', 'rapat'].includes(s.status)).length;
  const teksSibuk = (n) => (n ? `${n} agen sedang bekerja` : 'Semua agen siaga');

  function renderKantor(definisi, status) {
    const urut = ['kak-alur', 'mas-kreasi', 'mbak-suara', 'kak-potong', 'mbak-kata', 'pak-nilai'].filter((id) => definisi.some((d) => d.id === id));
    return `<section class="br-kv br-muncul" aria-labelledby="br-kv-judul">
      <div class="br-kv-teks">
        <span class="br-eyebrow kaca">AI Virtual Office</span>
        <h2 id="br-kv-judul">Kantor virtual dengan 6 agen AI <span class="lp-gradien">yang bekerja untuk Anda</span></h2>
        <p>Setiap klip dikerjakan berurutan oleh tim, seperti di kantor sungguhan. Anda bisa melihat siapa yang sedang bekerja, lalu Anda yang memberi persetujuan akhir.</p>
        <ol class="br-kv-alur">${urut.map((id, i) => `<li style="--warna:${esc(App.warnaAgen(id))}"><b>${i + 1}</b>${esc(App.namaAgen(id))}<small>${esc(TUGAS_KLIP[id])}</small></li>`).join('')}</ol>
        <div class="br-kv-aksi">
          <a class="tombol br-putih" href="#/kantor">Masuk Kantor Virtual 3D →</a>
          <a class="tombol br-kaca" href="#/agen">Profil agen</a>
        </div>
      </div>
      <div class="br-kv-denah">
        <div class="br-kv-kepala"><span><span class="br-live"></span><span id="br-kv-sibuk">${teksSibuk(hitungSibuk(status))}</span></span><span>Status langsung</span></div>
        <div class="br-kv-grid" id="br-agen">${definisi.map((d) => kartuAgen(d, status[d.id])).join('')}</div>
      </div>
    </section>`;
  }

  function sapaan() {
    const j = new Date().getHours();
    if (j < 11) return 'Selamat pagi';
    if (j < 15) return 'Selamat siang';
    if (j < 19) return 'Selamat sore';
    return 'Selamat malam';
  }

  async function beranda(ctx) {
    const [kantor, proyek, template] = await Promise.all([get('/api/kantor'), get('/api/proyek'), get('/api/template').catch(() => [])]);
    if (!App.aktif(ctx)) return;
    const status = Object.fromEntries((kantor.agen || []).map((s) => [s.agen, s]));
    const definisi = kantor.definisi || [];
    const klip = proyek.find((p) => p.jenis === 'potong' && p.ada_hasil);

    ctx.el.innerHTML = `
      <section class="br-hero">
        <div class="br-hero-latar" aria-hidden="true">${App.pemandangan('br')}</div>
        <div class="br-hero-teks">
          <span class="br-chip">✨ ${sapaan()}${App.pengguna && !App.pengguna.tamu ? ', ' + esc(App.pengguna.nama.split(' ')[0]) : ''}! Klipora siap bantu konten media sosial Anda</span>
          <h1>Ubah video panjang jadi klip <span class="br-kata">singkat</span> yang siap diunggah</h1>
          <p>Unggah video sendiri atau tempel link YouTube. Tim 6 agen AI di kantor virtual memilih momen terbaik, memotong, dan memberi subtitle. Anda yang menyetujui.</p>
          <div class="br-hero-aksi">
            <a class="tombol br-putih" href="#/potong"><svg class="ik"><use href="#i-potong"/></svg>Potong Klip Sekarang</a>
            <a class="tombol br-kaca" href="#/potong?sumber=youtube">Dari Link YouTube</a>
          </div>
          <ul class="br-poin"><li>File sendiri atau link YouTube</li><li>Dikerjakan 6 agen AI</li><li>Persetujuan sebelum unduh</li></ul>
        </div>
      </section>

      <section class="br-stat-grid br-muncul" id="br-stat">${renderStat(proyek)}</section>

      <div class="br-judul-bagian br-muncul"><span class="br-eyebrow">Pilih sumber</span><h2>Mulai dari mana?</h2><p class="redup">Pilih sumber video yang mau dipotong.</p></div>
      <section class="br-mode-grid dua br-muncul">
        <article class="br-impor" aria-labelledby="br-impor-judul">
          <div class="br-impor-kop">
            <h3 id="br-impor-judul">Dari Video Sendiri</h3>
            <p>Potong bagian terbaik dan tambahkan subtitle di editor.</p>
          </div>
          <a class="br-impor-link" href="#/potong?sumber=file" aria-label="Buka editor untuk video sendiri">Buka editor ${App.ikon('panah')}</a>
          <img class="br-impor-ilustrasi" src="/ilustrasi-sumber-film.svg" width="240" height="164" alt="">
        </article>
        <article class="br-impor br-impor-youtube" aria-labelledby="br-yt-judul">
          <div class="br-impor-kop">
            <h3 id="br-yt-judul">Dari Link YouTube</h3>
            <p>Pilih potongan video sendiri atau gunakan pilihan otomatis di editor.</p>
          </div>
          <a class="br-impor-link" href="#/potong?sumber=youtube" aria-label="Buka editor untuk video YouTube">Buka editor ${App.ikon('panah')}</a>
          <img class="br-impor-ilustrasi" src="/ilustrasi-sumber-youtube.svg" width="240" height="164" alt="">
        </article>
      </section>

      ${renderKantor(definisi, status)}

      ${bagianCaraKerja(KLIP.cara)}

      ${bagianFitur(KLIP.fitur, sorotanStudio(klip))}
      ${bagianFaq('Panduan singkat tentang sumber video, pemilihan klip, dan subtitle.', '', KLIP.faq)}
      ${bagianCta({ ...KLIP.cta, href: '#/potong', teks: 'Potong Klip Sekarang' })}
      ${bagianFooter(false)}`;

    animasiAngka(ctx.el);
    const io = pasangMuncul(ctx.el);
    if (io) ctx.lepas = () => io.disconnect();
    ctx.onEvent = async (evs) => {
      for (const e of evs) {
        if (e.tipe !== 'agen' || !e.data) continue;
        const el = $(`#br-agen-${e.data.agen}`);
        const def = definisi.find((d) => d.id === e.data.agen);
        if (el && def) el.outerHTML = kartuAgen(def, e.data);
        status[e.data.agen] = e.data;
        const sibuk = $('#br-kv-sibuk');
        if (sibuk) sibuk.textContent = teksSibuk(hitungSibuk(status));
      }
      try {
        if (App.adaEvent(evs, 'proyek')) {
          const p = await get('/api/proyek');
          if (!App.aktif(ctx)) return;
          $('#br-stat').innerHTML = renderStat(p);
        }
      } catch (_) { /* abaikan */ }
    };
  }

  App.bagian = { KLIP, caraKerja: bagianCaraKerja, fitur: bagianFitur, faq: bagianFaq, cta: bagianCta, footer: bagianFooter, template: renderTemplate, animasiAngka, pasangMuncul };

  App.daftar('beranda', beranda);
})();
