const path = require('path');
require('dotenv').config({ path: process.env.STUDIO_ENV_FILE || path.join(__dirname, '..', '.env'), quiet: true });

const ROOT = path.join(__dirname, '..');

function num(v, d) {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : d;
}
function list(v) {
  return String(v || '').split(',').map((s) => s.trim()).filter(Boolean);
}

// Dibaca ulang setiap dipanggil agar penyedia dapat diganti lewat .env / variabel lingkungan
// tanpa mengubah kode lain.
function videoConfig(env = process.env) {
  return {
    provider: (env.VIDEO_PROVIDER || 'demo').toLowerCase(),
    model: env.VIDEO_MODEL || '',
    apiKey: env.VIDEO_API_KEY || '',
    apiUrl: env.VIDEO_API_URL || '',
    pricePerSecond: num(env.VIDEO_PRICE_PER_SECOND, 0.05),
    currency: env.VIDEO_CURRENCY || 'USD',
    maxClipSeconds: num(env.VIDEO_MAX_CLIP_SECONDS, 10),
    allowedDurations: list(env.VIDEO_ALLOWED_DURATIONS).map(Number).filter((n) => n > 0),
    inputImageKey: env.VIDEO_INPUT_IMAGE_KEY || 'image',
    inputPromptKey: env.VIDEO_INPUT_PROMPT_KEY || 'prompt',
    inputDurationKey: env.VIDEO_INPUT_DURATION_KEY || 'duration',
    inputNegativeKey: env.VIDEO_INPUT_NEGATIVE_KEY || '',
    pollIntervalMs: num(env.VIDEO_POLL_INTERVAL_MS, 5000),
    timeoutMs: num(env.VIDEO_TIMEOUT_MS, 15 * 60 * 1000),
    webhookBaseUrl: env.VIDEO_WEBHOOK_BASE_URL || '',
    demoDrift: env.DEMO_VIDEO_DRIFT || '0',
    demoDelayMs: num(env.DEMO_VIDEO_DELAY_MS, 3000),
  };
}

function ttsConfig(env = process.env) {
  return {
    provider: (env.TTS_PROVIDER || 'demo').toLowerCase(),
    apiKey: env.TTS_API_KEY || '',
    apiUrl: env.TTS_API_URL || '',
    model: env.TTS_MODEL || '',
    voiceId: env.TTS_VOICE_ID || '',
    voiceIdEn: env.TTS_VOICE_ID_EN || '',
    pricePer1kChars: num(env.TTS_PRICE_PER_1K_CHARS, 0.016),
    currency: env.TTS_CURRENCY || env.VIDEO_CURRENCY || 'USD',
  };
}

module.exports = {
  ROOT,
  DATA_DIR: process.env.STUDIO_DATA_DIR || path.join(ROOT, 'data'),
  ASSETS_DIR: path.join(ROOT, 'assets'),
  PORT: num(process.env.PORT, 3000),
  RENDER_W: num(process.env.RENDER_WIDTH, 720),
  RENDER_H: num(process.env.RENDER_HEIGHT, 1280),
  FPS: 30,
  DEFAULT_BUDGET: num(process.env.DEFAULT_PROJECT_BUDGET, 2),
  AI_CLIP_MIN: 4,
  AI_CLIP_MAX: 10,
  AI_CLIP_MAX_PER_VIDEO: 3,
  AI_MAX_REGENERATE: 2,
  videoConfig,
  ttsConfig,
};
