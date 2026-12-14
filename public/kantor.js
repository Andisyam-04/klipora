// Kantor Virtual: menyimpan status agent dari server (SSE) dan meneruskannya ke adegan 3D
// (kantor3d.js, dimuat sesuai kebutuhan) supaya gerakan karakter mengikuti proses nyata.
(function () {
  let definisi = [];
  const status = {};
  let proyekStudio = null;
  let detailStudio = null;
  let rapat = null;
  let adegan = null;
  let versi = 0;
  let tarikTimer = null;
  let onPilih = null;

  function kirimStudio() {
    if (adegan) adegan.studio(detailStudio, status['mas-kreasi'] || null);
  }

  function tarikStudio(segera) {
    if (!proyekStudio || !adegan) return;
    const v = versi;
    clearTimeout(tarikTimer);
    tarikTimer = setTimeout(async () => {
      try {
        const id = proyekStudio;
        const r = await fetch(`/api/kantor/proyek/${encodeURIComponent(id)}`);
        if (r.ok && v === versi && id === proyekStudio) {
          detailStudio = await r.json();
          kirimStudio();
        }
      } catch (_) { /* abaikan */ }
    }, segera ? 0 : 350);
  }

  window.KantorVirtual = {
    async pasang(wadah, data, opsi = {}) {
      const v = ++versi;
      if (adegan) { adegan.hancurkan(); adegan = null; }
      definisi = data.definisi || [];
      for (const s of data.agen || []) status[s.agen] = s;
      const mk = status['mas-kreasi'];
      if (mk && mk.proyek && mk.proyek !== proyekStudio) { proyekStudio = mk.proyek; detailStudio = null; }
      if (proyekStudio && data.proyek && data.proyek[proyekStudio]) detailStudio = data.proyek[proyekStudio];
      rapat = data.rapat || null;
      onPilih = opsi.onPilih || null;
      const { buatKantor } = await import('/kantor3d.js');
      if (v !== versi || !wadah.isConnected) return null;
      adegan = buatKantor(wadah, {
        definisi,
        status,
        studio: detailStudio,
        rapat,
        pemain: opsi.pemain || null,
        onPilih: (id) => { if (onPilih) onPilih(id); },
      });
      if (proyekStudio) tarikStudio(true);
      return adegan;
    },
    lepas() {
      versi++;
      clearTimeout(tarikTimer);
      onPilih = null;
      if (adegan) { adegan.hancurkan(); adegan = null; }
    },
    agen(s) {
      status[s.agen] = s;
      if (adegan) adegan.agen(s);
      if (s.agen === 'mas-kreasi' && s.proyek && s.proyek !== proyekStudio) {
        proyekStudio = s.proyek;
        detailStudio = null;
        kirimStudio();
        tarikStudio(true);
      }
    },
    proyek(ev) {
      if (ev && ev.id === proyekStudio) tarikStudio(false);
    },
    rapat(r) {
      rapat = r;
      if (adegan) adegan.rapat(r);
    },
    fokus(id) { if (adegan) adegan.fokus(id); },
    kamera(aksi) { return adegan ? adegan.kamera(aksi) : null; },
    aktif: () => !!adegan,
    status: () => status,
    proyekStudio: () => proyekStudio,
  };
})();
