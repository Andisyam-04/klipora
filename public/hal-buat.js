/* Wizard "Buat Video" langkah a–c (tujuan, foto & info produk, gaya/durasi/mode). Langkah d–g di halaman proyek. */
(function () {
  'use strict';
  const { $, $$, esc, get, api } = App;

  const LANGKAH = [
    ['a', 'Tujuan'], ['b', 'Foto & info'], ['c', 'Gaya & mode'], ['d', 'Storyboard'],
    ['e', 'Estimasi biaya'], ['f', 'Proses'], ['g', 'Hasil'],
  ];
  /** kini: huruf langkah aktif; lewat: Set huruf yang dilewati (mis. 'e' jika slideshow). */
  App.stepper = (kini, lewat) => `<div class="stepper">${LANGKAH.map(([h, n], i) => {
    const iKini = kini === 'selesai' ? LANGKAH.length : LANGKAH.findIndex((l) => l[0] === kini);
    const kelas = i < iKini ? 'selesai' : i === iKini ? 'kini' : '';
    const dilewati = lewat && lewat.has(h);
    return `<div class="langkah ${kelas}${dilewati ? ' lewat' : ''}"${dilewati ? ' title="Tidak diperlukan (tanpa klip AI)"' : ''}><b>${h.toUpperCase()}</b>${esc(n)}${dilewati ? ' <small>(lewati)</small>' : ''}</div>`;
  }).join('')}</div>`;

  // alur: urutan adegan inti yang disusun Bima Santoso untuk tiap tujuan (lihat src/agents/masKreasi.js).
  const TUJUAN = {
    promo: { ikon: '🛍️', nama: 'Promo produk', ket: 'Kenalkan produk & ajak membeli', warna: '#537e96', alur: ['Hook', 'Keunggulan', 'Harga', 'Ajakan'] },
    resep: { ikon: '🍳', nama: 'Cara pembuatan / resep', ket: 'Tunjukkan langkah-langkahnya', warna: '#e1a10f', alur: ['Hook', 'Bahan', 'Langkah', 'Hasil', 'Ajakan'] },
    testimoni: { ikon: '💬', nama: 'Testimoni', ket: 'Kutipan pelanggan (dengan izin)', warna: '#3563e9', alur: ['Hook', 'Kutipan', 'Keunggulan', 'Ajakan'] },
    diskon: { ikon: '🏷️', nama: 'Diskon', ket: 'Harga coret & periode promo', warna: '#d63a55', alur: ['Hook', 'Harga coret', 'Periode', 'Ajakan'] },
    edukasi: { ikon: '📖', nama: 'Edukasi', ket: 'Cerita, bahan, atau keunggulan', warna: '#1f9d61', alur: ['Hook', 'Fakta', 'Bahan', 'Ajakan'] },
  };
  const GAYA = {
    hangat: 'Hangat — fade lembut, nuansa oranye',
    energik: 'Energik — geser cepat, aksen kuning',
    elegan: 'Elegan — dissolve pelan, emas pucat',
    minimalis: 'Minimalis — bersih, putih',
  };

  const awal = () => ({
    langkah: 'a', tujuan: null, foto: [], izin: false,
    produk: { nama: '', toko: '', deskripsi: '', harga: '', harga_awal: '', periode_promo: '', cara_pesan: '', keunggulan: '', bahan: '', langkah: '', testimoni_teks: '', testimoni_nama: '', testimoni_izin: false },
    gaya: 'hangat', durasi: 30, bahasa: 'id', subtitle: true, suara: '', mode: 'slideshow', anggaran: null, pakaiMerek: false, subtitleGaya: 'karaoke', stiker: '', sinematik: true,
  });
  let S = awal();
  let merek = null;

  const fotoUrl = (f) => f.url || (f.url = URL.createObjectURL(f.file));

  function tambahFile(files) {
    const maks = (App.config && App.config.batas.foto_maks) || 10;
    for (const file of files) {
      if (!/^image\//.test(file.type)) { App.toast(`${file.name} bukan gambar.`, true); continue; }
      if (S.foto.length >= maks) { App.toast(`Maksimal ${maks} foto.`, true); break; }
      S.foto.push({ file });
    }
  }

  // ---------- langkah a ----------
  function viewA() {
    const pilih = S.tujuan && TUJUAN[S.tujuan];
    return `<div class="panel tujuan-panel">
      <div class="tujuan-kepala"><h2>a. Pilih tujuan video</h2><p class="redup">Tujuan menentukan alur adegan yang disusun Bima Santoso di storyboard. Teks & narasi tetap hanya dari data produk Anda.</p></div>
      <div class="pilihan tujuan-grid" role="radiogroup" aria-label="Tujuan video">${Object.entries(TUJUAN).map(([k, t]) => `<button type="button" role="radio" aria-checked="${S.tujuan === k}" data-tujuan="${k}" class="tujuan-kartu ${S.tujuan === k ? 'dipilih' : ''}" style="--w:${t.warna}">
        <span class="ikon">${t.ikon}</span><b>${esc(t.nama)}</b><small>${esc(t.ket)}</small>
        <span class="tujuan-alur"><em>Alur adegan</em>${t.alur.map((a) => `<i>${esc(a)}</i>`).join('')}</span></button>`).join('')}</div>
      <div class="tujuan-bawah">
        <div class="tujuan-status">${pilih ? `<span class="tujuan-titik" style="--w:${pilih.warna}"></span>Dipilih: <b>${esc(pilih.nama)}</b> · ${pilih.alur.length} adegan inti` : 'Pilih salah satu tujuan untuk melanjutkan'}</div>
        <button class="utama" id="lanjut" ${S.tujuan ? '' : 'disabled'}>Lanjut →</button></div></div>`;
  }

  // ---------- langkah b ----------
  function isian(key, label, opsi = {}) {
    const v = S.produk[key];
    const wajib = opsi.wajib ? ' <span style="color:var(--merah)">*</span>' : '';
    const kecil = opsi.ket ? `<small>${esc(opsi.ket)}</small>` : '';
    if (opsi.tipe === 'area') return `<label class="isian"><span>${esc(label)}${wajib}</span>${kecil}<textarea data-p="${key}" placeholder="${esc(opsi.ph || '')}">${esc(v)}</textarea></label>`;
    if (opsi.tipe === 'centang') return `<label class="centang"><input type="checkbox" data-p="${key}" ${v ? 'checked' : ''}> <span>${esc(label)}${wajib}</span></label>`;
    return `<label class="isian"><span>${esc(label)}${wajib}</span>${kecil}<input type="${opsi.tipe || 'text'}" data-p="${key}" value="${esc(v)}" placeholder="${esc(opsi.ph || '')}" ${opsi.tipe === 'number' ? 'min="0" step="500"' : ''}></label>`;
  }

  function fieldProduk() {
    const t = S.tujuan;
    const f = [
      isian('nama', 'Nama produk', { wajib: true, ph: 'mis. Kue Lumpur Pandan' }),
      isian('toko', 'Nama toko / merek', { ph: 'opsional' }),
      isian('deskripsi', 'Deskripsi singkat', { tipe: 'area', ket: 'Hanya fakta yang benar. Agen tidak akan menambah klaim di luar data ini.' }),
    ];
    if (t === 'diskon') {
      f.push(isian('harga_awal', 'Harga awal (Rp)', { tipe: 'number', wajib: true }));
      f.push(isian('harga', 'Harga diskon (Rp)', { tipe: 'number', wajib: true }));
      f.push(isian('periode_promo', 'Periode promo', { ph: 'mis. 1–7 Maret' }));
    } else {
      f.push(isian('harga', 'Harga (Rp)', { tipe: 'number', ket: 'opsional' }));
    }
    f.push(isian('keunggulan', 'Keunggulan (satu per baris)', { tipe: 'area', ph: 'Dibuat setiap pagi\nTanpa pengawet' }));
    f.push(isian('bahan', 'Bahan / material (satu per baris)', { tipe: 'area' }));
    if (t === 'resep') f.push(isian('langkah', 'Langkah pembuatan (satu per baris)', { tipe: 'area', wajib: true }));
    if (t === 'testimoni') {
      f.push(isian('testimoni_teks', 'Kutipan testimoni', { tipe: 'area', wajib: true }));
      f.push(isian('testimoni_nama', 'Nama pemberi testimoni', { ph: 'mis. Bu Rina, Makassar' }));
      f.push(isian('testimoni_izin', 'Pemberi testimoni sudah mengizinkan kutipannya dipakai', { tipe: 'centang', wajib: true }));
    }
    f.push(isian('cara_pesan', 'Cara pesan / ajakan', { ph: 'mis. Pesan via WA 0812-xxxx' }));
    return f.join('');
  }

  function viewB() {
    const b = App.config ? App.config.batas : { foto_min: 3, foto_maks: 10 };
    const foto = S.foto.map((f, i) => `<div class="foto"><img src="${esc(fotoUrl(f))}" alt="">
      <span class="no">${i + 1}</span>
      <button type="button" class="kecil" data-hapus="${i}" title="Hapus">✕</button>
      <div style="position:absolute;right:4px;bottom:4px;display:flex;gap:2px">
        ${i > 0 ? `<button type="button" class="kecil" data-geser="${i}" data-arah="-1" title="Geser kiri">◀</button>` : ''}
        ${i < S.foto.length - 1 ? `<button type="button" class="kecil" data-geser="${i}" data-arah="1" title="Geser kanan">▶</button>` : ''}
      </div></div>`).join('');
    return `<div class="panel"><div class="baris antara"><h2>b. Unggah foto & isi info produk</h2>
        <button type="button" id="isi-contoh" class="kecil">✨ Isi data contoh</button></div>
      <div class="grid k2">
        <div>
          <div class="dropzone" id="dropzone">
            <p><b>Tarik foto ke sini</b> atau <label class="tombol kecil">pilih foto<input type="file" id="pilih-foto" accept="image/*" multiple hidden></label></p>
            <p class="redup kecil">${b.foto_min}–${b.foto_maks} foto produk (JPG/PNG/WebP). Urutan foto = urutan awal adegan.</p>
          </div>
          <p class="kecil"><b>${S.foto.length}</b> foto dipilih ${S.foto.length < b.foto_min ? `<span class="masalah">(minimal ${b.foto_min})</span>` : '✅'}</p>
          <div class="foto-grid">${foto}</div>
          <label class="centang" style="margin-top:10px"><input type="checkbox" id="izin" ${S.izin ? 'checked' : ''}>
            <span>Foto-foto ini milik saya atau saya sudah mendapat izin untuk memakainya. <span style="color:var(--merah)">*</span></span></label>
        </div>
        <div>${fieldProduk()}</div>
      </div>
      <div class="baris antara" style="margin-top:14px"><button type="button" id="kembali">← Kembali</button>
        <button class="utama" id="lanjut">Lanjut →</button></div></div>`;
  }

  function cekB() {
    const g = [];
    const b = App.config ? App.config.batas : { foto_min: 3, foto_maks: 10 };
    if (S.foto.length < b.foto_min || S.foto.length > b.foto_maks) g.push(`Unggah ${b.foto_min} sampai ${b.foto_maks} foto.`);
    if (!S.izin) g.push('Centang pernyataan izin foto.');
    const p = S.produk;
    if (!p.nama.trim()) g.push('Nama produk wajib diisi.');
    if (S.tujuan === 'diskon' && !(Number(p.harga_awal) > Number(p.harga) && Number(p.harga) > 0)) g.push('Untuk diskon, harga awal harus lebih besar dari harga diskon (> 0).');
    if (S.tujuan === 'resep' && !p.langkah.trim()) g.push('Isi minimal satu langkah pembuatan.');
    if (S.tujuan === 'testimoni' && (!p.testimoni_teks.trim() || !p.testimoni_izin)) g.push('Testimoni wajib diisi dan harus sudah diizinkan pemberinya.');
    return g;
  }

  async function isiContoh(ctx) {
    const peta = { promo: 'pro_contoh_kue', resep: 'pro_contoh_kue', diskon: 'pro_contoh_sarung', testimoni: 'pro_contoh_sarung', edukasi: 'pro_contoh_pinisi' };
    const id = peta[S.tujuan] || 'pro_contoh_kue';
    const p = await get(`/api/proyek/${id}`);
    const files = await Promise.all(p.foto.map(async (f, i) => {
      const r = await fetch(`/api/proyek/${id}/foto/${i}`);
      const blob = await r.blob();
      return new File([blob], `contoh_${i + 1}.jpg`, { type: blob.type || 'image/jpeg' });
    }));
    S.foto.forEach((f) => f.url && URL.revokeObjectURL(f.url));
    S.foto = files.map((file) => ({ file }));
    S.izin = true;
    const pr = p.brief.produk || {};
    const gabung = (a) => (Array.isArray(a) ? a.join('\n') : a || '');
    S.produk = {
      nama: pr.nama || '', toko: pr.toko || '', deskripsi: pr.deskripsi || '',
      harga: pr.harga || '', harga_awal: pr.harga_awal || '', periode_promo: pr.periode_promo || '', cara_pesan: pr.cara_pesan || '',
      keunggulan: gabung(pr.keunggulan), bahan: gabung(pr.bahan), langkah: gabung(pr.langkah),
      testimoni_teks: (pr.testimoni && pr.testimoni.teks) || '', testimoni_nama: (pr.testimoni && pr.testimoni.nama) || '', testimoni_izin: !!(pr.testimoni && pr.testimoni.izin),
    };
    if (S.tujuan === 'diskon' && !(Number(S.produk.harga_awal) > Number(S.produk.harga))) {
      S.produk.harga = S.produk.harga || 150000;
      S.produk.harga_awal = Math.round(Number(S.produk.harga) * 1.25);
    }
    if (S.tujuan === 'resep' && !S.produk.langkah) S.produk.langkah = 'Siapkan bahan\nCampur adonan\nKukus hingga matang\nSajikan hangat';
    if (S.tujuan === 'testimoni' && !S.produk.testimoni_teks) {
      S.produk.testimoni_teks = 'Kainnya halus dan warnanya sama persis dengan foto.';
      S.produk.testimoni_nama = 'Pelanggan (data contoh)';
      S.produk.testimoni_izin = true;
    }
    App.toast('Data contoh dimuat (foto ilustrasi berlabel "data contoh").');
    gambar(ctx);
  }

  // ---------- langkah c ----------
  function klipAiMaks() { return { 15: 1, 30: 2, 45: 3 }[S.durasi] || 1; }

  // Sama dengan efek.persenDiskon() di server (dibulatkan ke bawah).
  function persenDiskon() {
    const awal = Number(S.produk.harga_awal);
    const harga = Number(S.produk.harga);
    if (S.tujuan !== 'diskon' || !(awal > harga && harga > 0)) return null;
    const p = Math.floor(((awal - harga) / awal) * 100);
    return p >= 1 ? p : null;
  }

  function viewEfek() {
    const en = S.bahasa === 'en';
    const pr = persenDiskon();
    const STIKER = [
      ['', 'Tanpa stiker', null],
      ['promo', 'Promo', en ? ['SALE'] : ['PROMO']],
      ['diskon', 'Diskon %', pr ? (en ? ['SAVE', `${pr}%`] : ['DISKON', `${pr}%`]) : null],
      ['baru', 'Produk baru', en ? ['NEW', 'ARRIVAL'] : ['PRODUK', 'BARU']],
      ['terbatas', 'Stok terbatas', en ? ['LIMITED', 'STOCK'] : ['STOK', 'TERBATAS']],
      ['ongkir', 'Gratis ongkir', en ? ['FREE', 'SHIPPING'] : ['GRATIS', 'ONGKIR']],
    ];
    if (S.stiker === 'diskon' && !pr) S.stiker = '';
    const p = merek && S.pakaiMerek && merek.aktif && merek.palet;
    const kotak = p ? p.kotak : '#F4A261';
    const teksKotak = p ? p.teksKotak : '#1B1B1B';
    const lencana = (b) => (b ? `<span class="stk-lencana" style="background:${esc(kotak)};color:${esc(teksKotak)}">${b.length > 1 ? `<small>${esc(b[0])}</small><b>${esc(b[1])}</b>` : `<b>${esc(b[0])}</b>`}</span>` : '<span class="stk-kosong">—</span>');
    const demo = (en ? 'Fresh, sweet and fragrant coffee' : 'Segar, manis, dan wangi kopinya').split(' ');
    const SIN = ['🎨 Color grading', '🔀 Transisi bervariasi', '✨ Kilau cahaya', '💫 Kilap produk', '🔎 Zoom hentak', '🅰️ Teks pop', '▬ Bar progres'];
    return `<div class="efek-wrap"><h3>✨ Efek video</h3>
      <label class="efek-kartu sin-kartu"><input type="checkbox" id="sinematik" ${S.sinematik ? 'checked' : ''}>
        <span class="ek-ikon">🎬</span><span><b>Efek sinematik otomatis</b> <span class="badge">disarankan</span>
        <small>Warna & transisi menyesuaikan gaya <b>${esc(S.gaya)}</b> — video terasa profesional tanpa diatur manual.</small>
        <span class="sin-chip">${SIN.map((s) => `<i>${esc(s)}</i>`).join('')}</span></span></label>
      <div class="grid k2"><div>
        <span class="merek-sub">Gaya subtitle</span>
        <div class="segmen" id="sub-gaya"><button type="button" data-subgaya="karaoke">🎤 Karaoke</button><button type="button" data-subgaya="biasa">Biasa</button></div>
        <div class="sub-demo ${S.subtitleGaya === 'karaoke' ? 'karaoke' : ''}" style="--k:${esc(kotak)};--kt:${esc(teksKotak)}" aria-hidden="true">${S.subtitleGaya === 'karaoke'
          ? demo.map((k, i) => `<span style="--i:${i};--n:${demo.length}">${esc(k)}</span>`).join(' ')
          : `<span>${esc(demo.join(' '))}</span>`}</div>
        <p class="kecil redup">${S.subtitleGaya === 'karaoke' ? 'Kata yang sedang diucapkan menyala dengan warna merek/gaya — lebih mudah diikuti tanpa suara.' : 'Subtitle klasik: satu kotak hitam per baris.'}${S.subtitle ? '' : ' <b>Subtitle sedang dimatikan.</b>'}</p>
      </div><div>
        <span class="merek-sub">Stiker promo animasi</span>
        <div class="stk-pilih">${STIKER.map(([k, n, b]) => {
          const mati = k === 'diskon' && !pr;
          return `<button type="button" data-stiker="${k}" class="${S.stiker === k ? 'dipilih' : ''}" ${mati ? 'disabled title="Pilih tujuan Diskon dan isi harga awal > harga promo"' : ''}>${lencana(b)}<small>${esc(n)}</small></button>`;
        }).join('')}</div>
        <p class="kecil redup">Muncul memantul di kanan atas lalu bergoyang pelan. Teks dibuat otomatis${pr ? ` — diskon ${pr}% dihitung dari harga` : ''}. <b>Pilih hanya bila benar</b> untuk produk ini.</p>
      </div></div></div>`;
  }

  function viewC() {
    const c = App.config || {};
    const v = c.video || {};
    const suara = ((c.tts && c.tts.suara) || []).filter((s) => !s.bahasa || [].concat(s.bahasa).some((b) => String(b).startsWith(S.bahasa)));
    const maksKlip = klipAiMaks();
    const detikMaks = maksKlip * ((c.batas && c.batas.klip_maks) || 10);
    const estMaks = detikMaks * (v.hargaPerDetik || 0);
    if (S.anggaran == null) S.anggaran = c.anggaran_bawaan != null ? c.anggaran_bawaan : 2;
    return `<div class="panel"><h2>c. Gaya, durasi, bahasa & mode</h2>
      <div class="grid k2"><div>
        <h3>Gaya visual</h3>
        <div class="pilihan">${(c.gaya || Object.keys(GAYA)).map((g) => `<button type="button" data-gaya="${esc(g)}" class="${S.gaya === g ? 'dipilih' : ''}"><b>${esc(g)}</b><small>${esc(GAYA[g] || '')}</small></button>`).join('')}</div>
        <h3>Durasi</h3>
        <div class="baris">${(c.durasi || [15, 30, 45]).map((d) => `<button type="button" data-durasi="${d}" class="${S.durasi === d ? 'utama' : ''}">${d} detik</button>`).join('')}</div>
        <h3>Bahasa voice-over & subtitle</h3>
        <div class="baris">
          <select id="bahasa"><option value="id" ${S.bahasa === 'id' ? 'selected' : ''}>Bahasa Indonesia</option><option value="en" ${S.bahasa === 'en' ? 'selected' : ''}>English</option></select>
          <label class="centang"><input type="checkbox" id="subtitle" ${S.subtitle ? 'checked' : ''}> Tampilkan subtitle</label>
        </div>
        <label class="isian">Suara voice-over <small>Suara sintetis TTS — bukan tiruan suara orang nyata.</small>
          <select id="suara"><option value="">Otomatis</option>${suara.map((s) => `<option value="${esc(s.id)}" ${S.suara === s.id ? 'selected' : ''}>${esc(s.nama)}</option>`).join('')}</select></label>
        ${c.tts && c.tts.demo ? `<p class="peringatan kecil">Layanan suara belum dikonfigurasi: voice-over berjalan dalam mode demo (${esc(c.tts.alasanDemo || 'data contoh')}). Subtitle & teks layar tetap tampil.</p>` : ''}
      </div><div>
        <h3>Mode pembuatan</h3>
        <div class="pilihan">
          <button type="button" data-mode="slideshow" class="${S.mode === 'slideshow' ? 'dipilih' : ''}"><span class="ikon">🖼️</span><b>Slideshow foto</b><small>Zoom & geser halus, transisi, teks, voice-over, musik. Dirender FFmpeg — tanpa biaya API.</small></button>
          <button type="button" data-mode="ai" class="${S.mode === 'ai' ? 'dipilih' : ''}"><span class="ikon">✨</span><b>Slideshow + klip AI</b><small>Opsional. Maks ${maksKlip} klip ${c.batas ? c.batas.klip_min : 4}–${c.batas ? c.batas.klip_maks : 10} dtk untuk adegan kunci, berawal dari foto asli.</small></button>
        </div>
        ${S.mode === 'ai' ? `<div class="info-kotak" style="margin-top:10px">
          <b>Penyedia:</b> ${esc(v.penyedia)} · ${esc(v.model)} ${v.demo ? '<span class="badge demo">mode demo</span>' : ''}<br>
          <b>Harga:</b> ${esc(v.hargaPerDetik)} ${esc(v.mataUang)}/detik · durasi maks klip ${esc(v.durasiMaksKlip)} dtk<br>
          <b>Perkiraan maksimum:</b> ${maksKlip} klip × ≤${(c.batas && c.batas.klip_maks) || 10} dtk ≈ ${App.uang(estMaks, v.mataUang)} (belum termasuk buat ulang).<br>
          <span class="kecil redup">Estimasi pasti tampil setelah storyboard disetujui (langkah e). Klip AI tidak dibuat sebelum Anda menyetujui biayanya.</span>
          <label class="isian">Anggaran maksimum proyek (${esc(v.mataUang)}) <small>Produksi berhenti otomatis jika terlampaui.</small>
            <input type="number" id="anggaran" min="0" step="0.05" value="${esc(S.anggaran)}"></label>
          ${v.demo ? `<p class="kecil">Mode demo: ${esc(v.alasanDemo || 'API video belum diisi')}. Klip dibuat dari foto asli dengan gerakan lokal dan berlabel <b>data contoh</b>.</p>` : ''}
        </div>` : '<p class="redup kecil" style="margin-top:10px">Default: slideshow (murah & cepat). Klip AI hanya jika Anda mengaktifkannya.</p>'}
        <div class="info-kotak" style="margin-top:10px">Video yang memuat klip AI otomatis diberi label <b>"Dibuat dengan bantuan AI"</b>. Tidak ada wajah/suara orang nyata, talking-head, atau deepfake.</div>
      </div></div>
      ${viewEfek()}
      ${App.kotakMerek ? App.kotakMerek(merek, S.pakaiMerek) : ''}
      <div class="baris antara" style="margin-top:14px"><button type="button" id="kembali">← Kembali</button>
        <button class="utama" id="kirim">Kirim ke Bima Santoso → susun storyboard</button></div></div>`;
  }

  async function kirim(btn) {
    const fd = new FormData();
    S.foto.forEach((f, i) => fd.append('foto', f.file, f.file.name || `foto_${i + 1}.jpg`));
    const p = S.produk;
    const produk = {
      nama: p.nama, toko: p.toko, deskripsi: p.deskripsi, harga: p.harga, harga_awal: S.tujuan === 'diskon' ? p.harga_awal : '',
      periode_promo: S.tujuan === 'diskon' ? p.periode_promo : '', cara_pesan: p.cara_pesan,
      keunggulan: p.keunggulan, bahan: p.bahan, langkah: S.tujuan === 'resep' ? p.langkah : '',
    };
    if (S.tujuan === 'testimoni') produk.testimoni = { teks: p.testimoni_teks, nama: p.testimoni_nama, izin: p.testimoni_izin };
    fd.append('brief', JSON.stringify({ tujuan: S.tujuan, gaya: S.gaya, durasi: S.durasi, bahasa: S.bahasa, subtitle: S.subtitle, subtitle_gaya: S.subtitleGaya, stiker: S.stiker, sinematik: S.sinematik, suara: S.suara, mode: S.mode, produk }));
    fd.append('izin_foto', S.izin ? 'true' : 'false');
    if (S.mode === 'ai' && S.anggaran !== '' && S.anggaran != null) fd.append('anggaran', String(S.anggaran));
    fd.append('pakai_merek', S.pakaiMerek ? 'true' : 'false');
    const r = await App.sibuk(btn, () => api('POST', '/api/proyek', fd));
    if (!r) return;
    S.foto.forEach((f) => f.url && URL.revokeObjectURL(f.url));
    S = awal();
    App.toast('Proyek dibuat. Bima Santoso mulai menyusun storyboard…');
    App.pergi(`#/proyek/${r.id}`);
  }

  // ---------- render & event ----------
  function gambar(ctx) {
    if (!App.aktif(ctx)) return;
    const isi = S.langkah === 'a' ? viewA() : S.langkah === 'b' ? viewB() : viewC();
    const lewat = S.mode === 'slideshow' ? new Set(['e']) : null;
    ctx.el.innerHTML = `${App.judul('buat', 'Buat Video')}<p class="sub">Dari foto produk menjadi video vertikal 9:16 lengkap dengan teks, voice-over, subtitle, dan musik bebas royalti.</p>
      ${App.stepper(S.langkah, lewat)}${isi}`;
    pasangEvent(ctx);
  }

  function pasangEvent(ctx) {
    const el = ctx.el;
    const ke = (l) => { S.langkah = l; gambar(ctx); };
    const kembali = $('#kembali', el);
    if (kembali) kembali.onclick = () => ke(S.langkah === 'c' ? 'b' : 'a');

    if (S.langkah === 'a') {
      $$('[data-tujuan]', el).forEach((b) => {
        b.onclick = () => { S.tujuan = b.dataset.tujuan; gambar(ctx); const baru = $(`[data-tujuan="${S.tujuan}"]`, el); if (baru) baru.focus(); };
        b.ondblclick = () => { S.tujuan = b.dataset.tujuan; ke('b'); };
      });
      $('#lanjut', el).onclick = () => S.tujuan && ke('b');
      return;
    }
    if (S.langkah === 'b') {
      $$('[data-p]', el).forEach((i) => {
        const set = () => { S.produk[i.dataset.p] = i.type === 'checkbox' ? i.checked : i.value; };
        i.addEventListener('input', set);
        i.addEventListener('change', set);
      });
      $('#izin', el).onchange = (e) => { S.izin = e.target.checked; };
      $('#pilih-foto', el).onchange = (e) => { tambahFile(e.target.files); gambar(ctx); };
      const dz = $('#dropzone', el);
      dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('aktif'); });
      dz.addEventListener('dragleave', () => dz.classList.remove('aktif'));
      dz.addEventListener('drop', (e) => { e.preventDefault(); dz.classList.remove('aktif'); tambahFile(e.dataTransfer.files); gambar(ctx); });
      $$('[data-hapus]', el).forEach((b) => { b.onclick = () => { const [f] = S.foto.splice(Number(b.dataset.hapus), 1); if (f && f.url) URL.revokeObjectURL(f.url); gambar(ctx); }; });
      $$('[data-geser]', el).forEach((b) => {
        b.onclick = () => {
          const i = Number(b.dataset.geser); const j = i + Number(b.dataset.arah);
          [S.foto[i], S.foto[j]] = [S.foto[j], S.foto[i]];
          gambar(ctx);
        };
      });
      $('#isi-contoh', el).onclick = (e) => App.sibuk(e.currentTarget, () => isiContoh(ctx));
      $('#lanjut', el).onclick = () => {
        const g = cekB();
        if (g.length) { App.toast(g.join(' '), true); return; }
        ke('c');
      };
      return;
    }
    // langkah c
    $$('[data-gaya]', el).forEach((b) => { b.onclick = () => { S.gaya = b.dataset.gaya; gambar(ctx); }; });
    $$('[data-durasi]', el).forEach((b) => { b.onclick = () => { S.durasi = Number(b.dataset.durasi); gambar(ctx); }; });
    $$('[data-mode]', el).forEach((b) => { b.onclick = () => { S.mode = b.dataset.mode; gambar(ctx); }; });
    $('#bahasa', el).onchange = (e) => { S.bahasa = e.target.value; S.suara = ''; gambar(ctx); };
    $('#subtitle', el).onchange = (e) => { S.subtitle = e.target.checked; gambar(ctx); };
    $$('[data-subgaya]', el).forEach((b) => { b.classList.toggle('dipilih', b.dataset.subgaya === S.subtitleGaya); b.onclick = () => { S.subtitleGaya = b.dataset.subgaya; gambar(ctx); }; });
    $$('[data-stiker]', el).forEach((b) => { b.onclick = () => { S.stiker = b.dataset.stiker; gambar(ctx); }; });
    $('#sinematik', el).onchange = (e) => { S.sinematik = e.target.checked; };
    $('#suara', el).onchange = (e) => { S.suara = e.target.value; };
    const ang = $('#anggaran', el);
    if (ang) ang.oninput = () => { S.anggaran = ang.value; };
    const pm = $('#pakai-merek', el);
    if (pm) pm.onchange = () => { S.pakaiMerek = pm.checked; gambar(ctx); };
    $('#kirim', el).onclick = (e) => kirim(e.currentTarget);
  }

  App.daftar('buat', async (ctx) => {
    if (ctx.query.baru === '1') { S.foto.forEach((f) => f.url && URL.revokeObjectURL(f.url)); S = awal(); }
    if (ctx.query.tujuan && TUJUAN[ctx.query.tujuan]) { S.tujuan = ctx.query.tujuan; if (S.langkah === 'a') S.langkah = 'b'; }
    gambar(ctx);
    try { merek = await get('/api/merek'); } catch (_) { merek = null; }
    if (S.langkah === 'c') gambar(ctx);
  });
})();
