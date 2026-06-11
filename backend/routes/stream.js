const express = require('express');
const router = express.Router();
const videoProcessor = require('../services/videoProcessor');
const authMiddleware = require('../middleware/auth');
const axios = require('axios');


/**
 * Validates that a URL is a safe, external HLS manifest URL.
 * Blocks internal IPs, metadata endpoints, and non-HTTP(S) schemes.
 */
function isSafeUrl(input) {
  try {
    const parsed = new URL(input);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const hostname = parsed.hostname;
    if (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '0.0.0.0' ||
      hostname.startsWith('10.') ||
      hostname.startsWith('192.168.') ||
      hostname.startsWith('172.') ||
      hostname === '169.254.169.254' ||
      hostname === '[::1]' ||
      hostname.endsWith('.internal') ||
      hostname.endsWith('.local')
    ) return false;
    return true;
  } catch {
    return false;
  }
}

/**
 * POST /api/stream/process
 * Logic: Live bypasses heavy AI to keep latency < 500ms. VOD goes to async queue.
 */
router.post('/process', authMiddleware, async (req, res) => {
  const { streamUrl, type, features, userId } = req.body;

  if (!streamUrl || typeof streamUrl !== 'string' || !isSafeUrl(streamUrl)) {
    return res.status(400).json({ error: 'URL de stream inválida ou não permitida.' });
  }
  if (!type || (type !== 'live' && type !== 'vod')) {
    return res.status(400).json({ error: 'Tipo de stream inválido. Use "live" ou "vod".' });
  }

  if (type === 'live') {
    // BYPASS: AI audio dubbing is disabled for live to avoid 3-8s latency
    // Live only uses external data overlays (simulated in frontend)
    return res.json({
      success: true,
      streamUrl: `/api/stream/proxy/manifest?url=${encodeURIComponent(streamUrl)}`,
      mode: 'live-bypass',
      notice: 'Dublagem desativada em Live para manter latência zero. Use legendas inteligentes.'
    });
  }

  // VOD: Async processing allowed since real-time is not a priority
  const jobId = videoProcessor.addToQueue({ streamUrl, features, userId });

  res.json({
    success: true,
    jobId,
    mode: 'vod-async',
    message: 'Processamento de VOD iniciado. Acompanhe o status pelo Job ID.'
  });
});

/**
 * GET /api/stream/proxy/manifest
 * SSAI (Server Side Ad Insertion) Proxy
 * Injects #EXT-X-CUE tags into original manifest
 */
router.get('/proxy/manifest', authMiddleware, async (req, res) => {
  try {
    const { url: manifestUrl } = req.query;
    if (!manifestUrl || typeof manifestUrl !== 'string' || !isSafeUrl(manifestUrl)) {
      return res.status(400).json({ error: 'URL de manifesto inválida ou não permitida.' });
    }
    const response = await axios.get(manifestUrl, { timeout: 10000 });
    let manifest = response.data;

    // SSAI Logic: Inject Ad markers every X segments or based on cues
    // This allows the player to trigger native ads without modifying video frames
    const lines = manifest.split('\n');
    const modifiedLines = [];
    
    lines.forEach((line, index) => {
      modifiedLines.push(line);
      // Mock: Inject CUE marker after every 10th segment
      if (line.startsWith('#EXTINF') && index % 20 === 0) {
        modifiedLines.push('#EXT-X-CUE-OUT:DURATION=30');
        modifiedLines.push('#EXT-X-CUE-IN');
      }
    });

    res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
    res.send(modifiedLines.join('\n'));
  } catch (err) {
    res.status(500).send('Erro ao processar manifesto remoto.');
  }
});

module.exports = router;
