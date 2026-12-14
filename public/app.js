/* Klipora — inti frontend: helper, router hash, SSE. Halaman ada di hal-*.js */
(function () {
  'use strict';

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  async function api(method, url, body) {
    const opsi = { method, headers: {} };
    if (body instanceof FormData) opsi.body = body;
    else if (body !== undefined) {
      opsi.headers['Content-Type'] = 'application/json';
      opsi.body = JSON.stringify(body);
    }
    const res = await fetch(url, opsi);
    let data = null;
    const ct = res.headers.get('content-type') || '';
    if (ct.includes('application/json')) data = await res.json();
    else data = await res.text();
    if (!res.ok) {
      if (res.status === 401 && data && data.perlu_login && !url.startsWith('/api/auth/')) App.sesiHabis();
      const pesan = (data && data.galat) || (typeof data === 'string' && data) || `HTTP ${res.status}`;
      const e = new Error(pesan);
      e.data = data;
      e.status = res.status;
      throw e;
    }
    return data;
  }
  const get = (u) => api('GET', u);
  const post = (u, b) => api('POST', u, b === undefined ? {} : b);

  let toastTimer = null;
  function toast(pesan, galat) {
    const t = $('#toast');
    t.textContent = pesan;
    t.className = 'toast' + (galat ? ' galat' : '');
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, galat ? 6000 : 3200);
  }
  function galat(e) { console.error(e); toast(e.message || String(e), true); }

  const LABEL_STATUS = {
    draf: 'Draf', menyusun_storyboard: 'Menyusun storyboard', menunggu_storyboard: 'Menunggu persetujuan storyboard',
    menunggu_biaya: 'Menunggu persetujuan biaya', produksi: 'Produksi', menunggu_review: 'Menunggu review Anda',
    disetujui: 'Disetujui', gagal: 'Gagal', antre: 'Antre', berjalan: 'Berjalan', menunggu: 'Menunggu',
    selesai: 'Selesai', dibatalkan: 'Dibatalkan', rapat: 'Rapat', dihapus: 'Dihapus',
  };
  const badgeStatus = (s) => `<span class="badge st-${esc(s)}">${esc(LABEL_STATUS[s] || s)}</span>`;
  const badgeContoh = (on) => (on ? '<span class="badge contoh">data contoh</span>' : '');
  const progres = (p) => `<div class="progres"><div style="width:${Math.max(0, Math.min(100, Math.round(p || 0)))}%"></div></div>`;
  const uang = (n, mu) => `${(Number(n) || 0).toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 4 })} ${esc(mu || 'USD')}`;
  const rupiah = (n) => (n || n === 0 ? 'Rp' + Number(n).toLocaleString('id-ID') : '-');
  const waktu = (t) => { try { return new Date(t).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'medium' }); } catch (_) { return t; } };
  const jam = (t) => { try { return new Date(t).toLocaleTimeString('id-ID'); } catch (_) { return t; } };

  // ---------- state global ----------
  const App = {
    $, $$, esc, api, get, post, toast, galat, badgeStatus, badgeContoh, progres, uang, rupiah, waktu, jam, LABEL_STATUS,
    config: null,
    pengguna: null,
    agenDef: {},
    halaman: {},
    kini: null, // { nama, params, query, onEvent, lepas }
    feed: [],
  };

  App.daftar = function (nama, def) { App.halaman[nama] = def; };

  App.namaAgen = (id) => (App.agenDef[id] ? App.agenDef[id].nama : id);
  App.warnaAgen = (id) => (App.agenDef[id] ? App.agenDef[id].warna : '#999');

  // ---------- router ----------
  const PUBLIK = ['awal', 'masuk', 'daftar'];
  const ruteBawaan = () => (App.pengguna ? 'beranda' : 'awal');

  function uraiHash() {
    const h = location.hash.replace(/^#\/?/, '');
    const [jalur, qs] = h.split('?');
    const bagian = jalur.split('/').filter(Boolean).map(decodeURIComponent);
    const query = Object.fromEntries(new URLSearchParams(qs || ''));
    return { nama: bagian[0] || ruteBawaan(), params: bagian.slice(1), query };
  }

  async function rute() {
    const { nama, params, query } = uraiHash();
    if (!App.pengguna && !PUBLIK.includes(nama)) {
      const ke = location.hash && location.hash !== '#/' ? location.hash : '';
      location.replace(`#/masuk${ke ? '?ke=' + encodeURIComponent(ke) : ''}`);
      return;
    }
    if (App.pengguna && (nama === 'masuk' || nama === 'daftar')) { location.replace('#/beranda'); return; }
    // Menu Template, Merek Toko & Ruang Rapat disembunyikan; tautan lama diarahkan ke Beranda.
    if (['template', 'merek', 'rapat', 'tugas', 'pengetahuan'].includes(nama)) { location.replace('#/beranda'); return; }
    // Halaman Buat Video dihapus dari menu; tautan lama diarahkan ke Potong Klip.
    if (nama === 'buat') { location.replace('#/potong'); return; }
    if (App.kini && App.kini.lepas) { try { App.kini.lepas(); } catch (_) { /* abaikan */ } }
    App.kini = null;
    document.body.classList.toggle('publik', PUBLIK.includes(nama));
    terapkanTema(App.tema());
    $$('#nav a').forEach((a) => a.classList.toggle('aktif', a.dataset.r === nama));
    const navAktif = $('#nav a.aktif');
    if (navAktif && window.innerWidth <= 860) navAktif.scrollIntoView({ inline: 'center', block: 'nearest' });
    const def = App.halaman[nama] || App.halaman[ruteBawaan()];
    const el = $('#app');
    el.innerHTML = '<p class="redup">Memuat…</p>';
    const ctx = { nama, params, query, el, onEvent: null, lepas: null };
    App.kini = ctx;
    try {
      await def(ctx);
      const kini = App.kini === ctx && $('.stepper .langkah.kini');
      if (kini) kini.parentElement.scrollLeft = kini.offsetLeft - (kini.parentElement.clientWidth - kini.clientWidth) / 2;
    } catch (e) {
      if (App.kini !== ctx) return;
      el.innerHTML = `<div class="galat-kotak"><b>Gagal memuat halaman.</b><br>${esc(e.message)}</div>`;
      console.error(e);
    }
    window.scrollTo(0, 0);
  }
  App.pergi = (h) => { if (location.hash === h) rute(); else location.hash = h; };
  App.muatUlang = () => rute();
  App.aktif = (ctx) => App.kini === ctx;

  // ---------- SSE ----------
  let antreEvent = [];
  let timerEvent = null;
  function teruskanKeHalaman(tipe, data) {
    antreEvent.push({ tipe, data });
    clearTimeout(timerEvent);
    timerEvent = setTimeout(() => {
      const evs = antreEvent;
      antreEvent = [];
      const k = App.kini;
      if (k && k.onEvent) { try { k.onEvent(evs); } catch (e) { console.error(e); } }
    }, 250);
  }

  function tambahFeed(teks, warna) {
    App.feed.unshift({ teks, warna, waktu: new Date().toISOString() });
    if (App.feed.length > 80) App.feed.length = 80;
    const f = $('#feed');
    if (f) f.innerHTML = App.renderFeed();
  }
  App.renderFeed = () => (App.feed.length
    ? App.feed.slice(0, 50).map((i) => `<div class="item"><span class="redup">${esc(jam(i.waktu))}</span> <span style="color:${esc(i.warna || '#555')}">●</span> ${esc(i.teks)}</div>`).join('')
    : '<p class="redup">Belum ada aktivitas.</p>');

  let sumberSSE = null;
  function sambungSSE() {
    const es = new EventSource('/api/stream');
    sumberSSE = es;
    const dengar = (tipe, fn) => es.addEventListener(tipe, (m) => {
      let p;
      try { p = JSON.parse(m.data); } catch (_) { return; }
      const data = p && p.data !== undefined ? p.data : p;
      try { fn && fn(data); } catch (e) { console.error(e); }
      teruskanKeHalaman(tipe, data);
    });
    const bubbleTerakhir = {};
    dengar('agen', (s) => {
      if (window.KantorVirtual) KantorVirtual.agen(s);
      if (s.bubble && bubbleTerakhir[s.agen] !== s.bubble) tambahFeed(`${App.namaAgen(s.agen)}: ${s.bubble}`, App.warnaAgen(s.agen));
      bubbleTerakhir[s.agen] = s.bubble;
    });
    dengar('proyek', (p) => { if (window.KantorVirtual) KantorVirtual.proyek(p); });
    dengar('rapat', (r) => { if (window.KantorVirtual) KantorVirtual.rapat(r); });
    dengar('tugas', null);
    dengar('log', (l) => {
      if (l && l.agen) tambahFeed(`📝 ${App.namaAgen(l.agen)} · ${l.aksi}${l.detail ? ' — ' + l.detail : ''}${l.biaya ? ` (${l.biaya} ${l.mata_uang})` : ''}`, App.warnaAgen(l.agen));
    });
    es.onerror = () => { /* EventSource menyambung ulang otomatis */ };
  }

  // ---------- banner mode demo ----------
  function pasangBanner() {
    const c = App.config;
    const b = $('#banner-demo');
    if (!c) return;
    const bagian = [];
    if (c.video && c.video.demo) bagian.push('klip AI');
    if (c.tts && c.tts.demo) bagian.push('suara AI');
    if (bagian.length) {
      b.hidden = false;
      b.innerHTML = `<span class="titik-demo"></span><b>Mode demo</b><span class="banner-rinci">&nbsp;· ${esc(bagian.join(' & '))} berlabel “data contoh”. Potong klip, subtitle & template tetap diproses penuh.</span>`;
      b.title = `Mode demo untuk ${bagian.join(' & ')}: hasil layanan AI berbayar berlabel data contoh. Potong klip 9:16, subtitle, dan template tetap diproses penuh dengan FFmpeg.`;
    } else b.hidden = true;
  }

  // ---------- akun & sesi ----------
  function renderPengguna() {
    const el = $('#menu-pengguna');
    if (!el) return;
    const u = App.pengguna;
    el.hidden = !u || u.tamu;
    if (!u || u.tamu) return;
    const inisial = String(u.nama || '?').split(/\s+/).map((k) => k[0]).join('').slice(0, 2).toUpperCase();
    el.innerHTML = `<button type="button" class="pengguna-tombol" aria-haspopup="true" aria-expanded="false"><span class="pengguna-avatar">${esc(inisial)}</span><span class="pengguna-nama">${esc(u.nama)}</span></button>
      <div class="pengguna-tarik" hidden><div class="pengguna-info"><b>${esc(u.nama)}</b><span>${esc(u.email)}</span></div>
        <a href="#/pengaturan">Pengaturan</a><a href="#/awal">Halaman depan</a><button type="button" data-keluar>Keluar</button></div>`;
    const tombol = $('.pengguna-tombol', el);
    const tarik = $('.pengguna-tarik', el);
    const tutup = () => { tarik.hidden = true; tombol.setAttribute('aria-expanded', 'false'); };
    tombol.addEventListener('click', (e) => {
      e.stopPropagation();
      tarik.hidden = !tarik.hidden;
      tombol.setAttribute('aria-expanded', String(!tarik.hidden));
    });
    tarik.addEventListener('click', (e) => { if (e.target.closest('a')) tutup(); });
    $('[data-keluar]', el).addEventListener('click', () => App.keluar());
  }
  App.renderPengguna = renderPengguna;
  document.addEventListener('click', (e) => {
    const tarik = $('.pengguna-tarik');
    if (tarik && !tarik.hidden && !e.target.closest('.pengguna-tarik')) {
      tarik.hidden = true;
      $('.pengguna-tombol').setAttribute('aria-expanded', 'false');
    }
  });

  let aplikasiSiap = false;
  async function muatAplikasi() {
    if (aplikasiSiap) return;
    aplikasiSiap = true;
    try {
      const [config, agen] = await Promise.all([get('/api/config'), get('/api/agen')]);
      App.config = config;
      App.agen = agen;
      for (const a of agen) App.agenDef[a.id] = a;
      pasangBanner();
    } catch (e) { galat(e); }
    sambungSSE();
  }

  App.setelahMasuk = async function (pengguna, ke) {
    App.pengguna = pengguna;
    renderPengguna();
    await muatAplikasi();
    const tujuan = ke && /^#\/[\w-]/.test(ke) && !/^#\/(masuk|daftar)\b/.test(ke) ? ke : '#/beranda';
    App.pergi(tujuan);
  };

  App.keluar = async function () {
    try { await post('/api/auth/keluar'); } catch (_) { /* abaikan */ }
    App.sesiHabis(true);
    toast('Anda telah keluar.');
  };

  App.sesiHabis = function (keAwal) {
    if (!App.pengguna || App.pengguna.tamu) return;
    App.pengguna = null;
    aplikasiSiap = false;
    if (sumberSSE) { sumberSSE.close(); sumberSSE = null; }
    renderPengguna();
    App.pergi(keAwal ? '#/awal' : `#/masuk?ke=${encodeURIComponent(location.hash || '#/beranda')}`);
  };

  // ---------- tema terang/gelap ----------
  const mqGelap = matchMedia('(prefers-color-scheme: dark)');
  function simpanan() { try { return localStorage.getItem('studio-tema'); } catch (_) { return null; } }
  function terapkanTema(t, animasi) {
    const root = document.documentElement;
    if (animasi) {
      root.classList.add('tema-transisi');
      setTimeout(() => root.classList.remove('tema-transisi'), 350);
    }
    root.dataset.tema = t;
    const gelap = t === 'gelap';
    const tb = $('#tombol-tema');
    if (tb) {
      tb.setAttribute('aria-label', gelap ? 'Ganti ke mode terang' : 'Ganti ke mode gelap');
      tb.title = gelap ? 'Mode terang' : 'Mode gelap';
      tb.setAttribute('aria-pressed', String(gelap));
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = gelap && !document.body.classList.contains('publik') ? '#0f0f17' : '#234f75';
  }
  App.tema = () => document.documentElement.dataset.tema || 'terang';
  App.pilihanTema = () => simpanan() || 'sistem';
  // t: 'terang' | 'gelap' | 'sistem' (ikuti pengaturan perangkat)
  App.aturTema = function (t) {
    try {
      if (t === 'sistem') localStorage.removeItem('studio-tema');
      else localStorage.setItem('studio-tema', t);
    } catch (_) { /* abaikan */ }
    terapkanTema(t === 'sistem' ? (mqGelap.matches ? 'gelap' : 'terang') : t, true);
  };
  App.gantiTema = function () {
    const t = App.tema() === 'gelap' ? 'terang' : 'gelap';
    try { localStorage.setItem('studio-tema', t); } catch (_) { /* abaikan */ }
    terapkanTema(t, true);
  };
  $('#tombol-tema')?.addEventListener('click', App.gantiTema);
  mqGelap.addEventListener?.('change', (e) => { if (!simpanan()) terapkanTema(e.matches ? 'gelap' : 'terang', true); });
  terapkanTema(App.tema());

  // ---------- preferensi klip (disimpan di browser) ----------
  App.gayaSubtitle = [
    ['estetik', 'Estetik', '<i>kata yang</i><b>indah</b>'], ['karaoke', 'Reel', '<span>kata <mark>aktif</mark></span>'],
    ['tegas', 'Tegas', '<span>BIKIN <em>VIRAL</em></span>'], ['neon', 'Neon', '<span>menyala</span>'],
    ['ketik', 'Ketik', '<span>kata demi <em>kata</em><u></u></span>'], ['paduan', 'Paduan', '<i>authentic</i><span>OBLISK</span>'],
    ['biasa', 'Biasa', '<span class="kotak">teks klasik</span>'], ['tangga', 'Tangga', '<span><b>naik</b> <b>satu</b> <b>tingkat</b></span>'],
    ['maroon', 'Maroon', '<span>KATA <mark>AKTIF</mark></span>'], ['klasik', 'Klasik', '<span>Kata yang elegan</span>'],
    ['manis', 'Manis', '<span>manis sekali</span>'], ['jumbo', 'Jumbo', '<span>paradise</span>'],
    ['kinetik', 'Kinetik', '<span><i>have you</i><b>ever</b><em>asked</em><i>yourself,</i></span>'],
    ['coret', 'Coret', '<span>NoTHING<br>ever DoeS</span>'],
  ];
  const PREF_BAWAAN = { sumber: 'file', durasi: 30, subGaya: 'estetik', reframe: 'otomatis', sinematik: true, mode: 'otomatis', jumlah: 3 };
  const PREF_SAH = {
    sumber: ['file', 'youtube'], durasi: [15, 30, 45, 60, 90], subGaya: App.gayaSubtitle.map(([id]) => id),
    reframe: ['otomatis', 'blur', 'kiri', 'tengah', 'kanan'], sinematik: [true, false], mode: ['otomatis', 'manual'], jumlah: [1, 3, 4, 5],
  };
  App.PREF_BAWAAN = PREF_BAWAAN;
  App.pref = function () {
    let s = {};
    try { s = JSON.parse(localStorage.getItem('klipora-pref') || '{}') || {}; } catch (_) { /* abaikan */ }
    const out = { ...PREF_BAWAAN };
    for (const k of Object.keys(PREF_SAH)) if (PREF_SAH[k].includes(s[k])) out[k] = s[k];
    return out;
  };
  App.simpanPref = function (p) {
    try { localStorage.setItem('klipora-pref', JSON.stringify(p)); } catch (_) { /* abaikan */ }
  };

  App.mulai = async function () {
    try {
      const r = await get('/api/auth/saya');
      App.pengguna = r.pengguna || (r.wajib_login ? null : { nama: 'Tamu', tamu: true });
    } catch (e) { galat(e); }
    renderPengguna();
    if (App.pengguna) await muatAplikasi();
    window.addEventListener('hashchange', rute);
    rute();
  };

  // ---------- util bersama ----------
  App.ikon = (nama) => `<svg class="ik"><use href="#i-${nama}"/></svg>`;
  App.judul = (ikon, teks) => `<h1 class="judul-hal"><span class="judul-ikon">${App.ikon(ikon)}</span><span>${teks}</span></h1>`;
  App.form = (root) => {
    const o = {};
    $$('[name]', root).forEach((i) => {
      if (i.type === 'checkbox') o[i.name] = i.checked;
      else if (i.type === 'radio') { if (i.checked) o[i.name] = i.value; }
      else if (i.type !== 'file') o[i.name] = i.value;
    });
    return o;
  };
  App.salin = async (teks) => {
    try { await navigator.clipboard.writeText(teks); toast('Disalin ke papan klip.'); }
    catch (_) {
      const t = document.createElement('textarea');
      t.value = teks; document.body.appendChild(t); t.select();
      try { document.execCommand('copy'); toast('Disalin.'); } catch (e) { galat(e); }
      t.remove();
    }
  };
  App.sibuk = async (btn, fn) => {
    const asli = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '⏳ ' + asli;
    try { return await fn(); } catch (e) { galat(e); return undefined; } finally {
      if (document.body.contains(btn)) { btn.disabled = false; btn.innerHTML = asli; }
    }
  };
  App.adaEvent = (evs, tipe, cocok) => evs.some((e) => e.tipe === tipe && (!cocok || cocok(e.data)));
  /** Teks kartu template untuk tampilan (angka hitung mundur berupa ekspresi FFmpeg). */
  App.teksKartu = (x) => {
    if (!x.angka) return String(x.t);
    const m = String(x.t).match(/max\((\d+)/);
    return m ? `${m[1]} ⏳` : '#';
  };

  window.App = App;
})();
