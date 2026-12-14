// Sekar Ayuningtyas — caption & hashtag. Hanya memakai data produk.
const { rupiah, kalimat } = require('./masKreasi');

function tagDari(teks) {
  const kata = String(teks || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  if (!kata.length) return null;
  return '#' + kata.slice(0, 4).map((k) => k[0].toUpperCase() + k.slice(1).toLowerCase()).join('');
}

const TAG_TUJUAN = {
  id: { promo: '#Promo', resep: '#Resep', testimoni: '#Testimoni', diskon: '#Diskon', edukasi: '#Edukasi', template: '#Info' },
  en: { promo: '#Promo', resep: '#Recipe', testimoni: '#Testimonial', diskon: '#Sale', edukasi: '#DidYouKnow', template: '#Info' },
};

function buatHashtag({ produk = {}, tujuan, bahasa = 'id' }) {
  const L = bahasa === 'en' ? 'en' : 'id';
  const tags = [tagDari(produk.nama), tagDari(produk.toko), TAG_TUJUAN[L][tujuan]];
  for (const k of (produk.keunggulan || []).filter((x) => String(x).trim().split(/\s+/).length <= 3).slice(0, 2)) tags.push(tagDari(k));
  tags.push(L === 'en' ? '#ShopOnline' : '#BelanjaOnline', L === 'en' ? '#SmallBusiness' : '#UsahaKecil');
  return [...new Set(tags.filter((t) => t && t.length > 2))].slice(0, 8);
}

function buatCaption({ produk = {}, tujuan, bahasa = 'id', labelAi = false }) {
  const en = bahasa === 'en';
  const baris = [];
  baris.push(produk.nama + (Number(produk.harga) > 0 ? ` — ${rupiah(produk.harga)}` : ''));
  if (Number(produk.harga_awal) > Number(produk.harga) && Number(produk.harga) > 0) {
    baris.push(en ? `Was ${rupiah(produk.harga_awal)}, now ${rupiah(produk.harga)}.` : `Dari ${rupiah(produk.harga_awal)}, sekarang ${rupiah(produk.harga)}.`);
  }
  if (produk.periode_promo) baris.push((en ? 'Promo period: ' : 'Periode promo: ') + produk.periode_promo);
  const d = kalimat(produk.deskripsi)[0];
  if (d) baris.push('', d);
  const k = (produk.keunggulan || []).filter(Boolean);
  if (k.length) baris.push('', ...k.map((x) => `✅ ${x}`));
  if (tujuan === 'testimoni' && produk.testimoni && produk.testimoni.teks) baris.push('', `"${produk.testimoni.teks}" — ${produk.testimoni.nama || ''}`.trim());
  baris.push('', produk.cara_pesan ? (en ? 'How to order: ' : 'Cara pesan: ') + produk.cara_pesan : en ? 'Order now!' : 'Pesan sekarang!');
  if (labelAi) baris.push('', en ? '(Made with AI assistance)' : '(Dibuat dengan bantuan AI)');
  return baris.join('\n').trim();
}

// ---- Caption & hashtag untuk klip hasil potong: hanya dari judul, transkrip, dan info sumber. ----
const KATA_UMUM = new Set('yang dan atau untuk dengan dari pada dalam akan juga sudah bisa tidak kita kami saya anda kalian ini itu ada jadi kalau karena seperti lebih sangat hanya masih harus sama semua tapi lagi buat gimana banget nya the and for with this that you your are was from have what about just video full part episode official'.split(' '));

function kataKunci(teks, maks = 3) {
  const hitung = new Map();
  for (const k of String(teks || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/)) {
    if (k.length < 4 || /^\d+$/.test(k) || KATA_UMUM.has(k)) continue;
    hitung.set(k, (hitung.get(k) || 0) + 1);
  }
  return [...hitung.entries()].sort((a, b) => b[1] - a[1]).slice(0, maks).map(([k]) => k);
}

function buatHashtagKlip({ judul = '', transkrip = '', asal = null } = {}) {
  const tags = kataKunci(`${asal && asal.judul ? asal.judul : judul} ${transkrip}`).map((k) => tagDari(k));
  if (asal && asal.channel) tags.push(tagDari(asal.channel));
  tags.push('#Shorts', '#Reels', '#KlipVideo');
  return [...new Set(tags.filter((t) => t && t.length > 2))].slice(0, 8);
}

function buatCaptionKlip({ judul = '', transkrip = '', asal = null } = {}) {
  const kal = kalimat(String(transkrip || '').replace(/\s+/g, ' ')).find((s) => s.length >= 12) || '';
  const hook = kal.length > 120 ? kal.slice(0, 117).replace(/\s+\S*$/, '') + '…' : kal;
  const baris = [hook ? `“${hook}”` : String((asal && asal.judul) || judul).replace(/^(Potong|YouTube):\s*/, '').slice(0, 100)];
  if (asal && asal.jenis === 'youtube') {
    baris.push('', `🎬 Sumber: ${asal.judul}${asal.channel ? ` — ${asal.channel}` : ''}`, 'Tonton versi lengkapnya di YouTube.');
  }
  return baris.join('\n').trim();
}

module.exports = { buatCaption, buatHashtag, buatCaptionKlip, buatHashtagKlip };
