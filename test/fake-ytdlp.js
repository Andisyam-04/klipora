#!/usr/bin/env node
// yt-dlp tiruan untuk tes (tanpa internet). Dipakai lewat YTDLP_PATH=test/fake-ytdlp.js.
// Mencatat argumen ke FAKE_YTDLP_LOG agar tes bisa memeriksa "--" dan opsi keamanan.
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const args = process.argv.slice(2);
// Dijalankan oleh `node --test test/` tanpa argumen → tidak melakukan apa pun.
if (!args.length) process.exit(0);
if (process.env.FAKE_YTDLP_LOG) fs.appendFileSync(process.env.FAKE_YTDLP_LOG, JSON.stringify(args) + '\n');
if (args.includes('--version')) { console.log('2099.01.01'); process.exit(0); }
if (args.includes('--help')) { console.log('  --js-runtimes RUNTIME[:PATH]  ...\n  --download-sections REGEX'); process.exit(0); }

const sep = args.indexOf('--');
const url = sep >= 0 ? args[sep + 1] : '';
const nilai = (k) => { const i = args.indexOf(k); return i >= 0 && i < sep ? args[i + 1] : null; };
const id = new URL(url).searchParams.get('v');
const gagal = (pesan) => { process.stderr.write(`ERROR: [youtube] ${id}: ${pesan}\n`); process.exit(1); };
if (id === 'PRIVATEvid1') gagal('Private video. Sign in if you\'ve been granted access to this video');
if (id === 'AGEvideo_01') gagal('Sign in to confirm your age. This video may be inappropriate for some users.');
if (id === 'GEOvideo_01') gagal('The uploader has not made this video available in your country');

if (args.includes('--dump-json')) {
  console.log(JSON.stringify({
    id, title: 'Video Uji Klipora', duration: 120, channel: 'Channel Uji', thumbnail: `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`,
    width: 1280, height: 720, requested_formats: [{ format_id: '137' }, { format_id: '140' }], subtitles: {}, automatic_captions: { 'id-orig': [{}], en: [{}] },
    // Grafik "paling sering diputar ulang": puncak di 1:00–1:10.
    ...(id === 'HEATvideo01' ? { heatmap: Array.from({ length: 24 }, (_, i) => ({ start_time: i * 5, end_time: i * 5 + 5, value: i === 12 || i === 13 ? 1 : i === 4 ? 0.7 : 0.2 })) } : {}),
  }));
  process.exit(0);
}

const dir = nilai('-P');
if (args.includes('--skip-download')) {
  // Subtitle otomatis bergulir ala YouTube: baris sebelumnya diulang di cue berikutnya.
  const vtt = `WEBVTT\nKind: captions\nLanguage: id\n\n00:00:09.000 --> 00:00:10.500 align:start position:0%\nhalo<00:00:09.500><c> semua</c>\n\n00:00:10.500 --> 00:00:10.510\nhalo semua\n\n00:00:10.510 --> 00:00:12.000\nhalo semua\nini<00:00:11.000><c> kue</c><c> lapis</c>\n\n00:00:12.000 --> 00:00:14.000\nini kue lapis\nenak sekali\n\n00:00:30.000 --> 00:00:32.000\ndi luar rentang\n`;
  fs.writeFileSync(path.join(dir, `sub.${nilai('--sub-langs')}.vtt`), vtt);
  process.exit(0);
}

const [a, b] = nilai('--download-sections').replace('*', '').split('-').map(Number);
const ffmpeg = nilai('--ffmpeg-location');
const durasi = (b - a).toFixed(2);
for (let i = 0; i <= 2; i++) process.stderr.write(`frame=  10 fps=30 size=1kB time=00:00:0${i}.00 bitrate=1kbits/s\n`);
const r = spawnSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `testsrc2=s=1280x720:r=30:d=${durasi}`, '-f', 'lavfi', '-i', `sine=d=${durasi}`, '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', path.join(dir, 'klip.mp4')]);
process.exit(r.status || 0);
