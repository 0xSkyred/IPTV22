const express = require('express');
const router = express.Router();
const videoProcessor = require('../services/videoProcessor');
const authMiddleware = require('../middleware/auth');
const axios = require('axios');

/**
 * POST /api/stream/process
 * Logic: Live bypasses heavy AI to keep latency < 500ms. VOD goes to async queue.
 */
router.post('/process', authMiddleware, async (req, res, next) => {
  try {
    const { streamUrl, type, features, userId } = req.body;

    if (!streamUrl || !type) {
      return res.status(400).json({
        error: 'Campos obrigatórios ausentes.',
        required: ['streamUrl', 'type'],
      });
    }

    if (type === 'live') {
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
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/stream/proxy/manifest
 * SSAI (Server Side Ad Insertion) Proxy
 * Injects #EXT-X-CUE tags into original manifest
 */
router.get('/proxy/manifest', async (req, res, next) => {
  try {
    const { url } = req.query;

    if (!url) {
      return res.status(400).json({ error: 'Parâmetro "url" é obrigatório.' });
    }

    const response = await axios.get(url, { timeout: 10000 });
    let manifest = response.data;

    if (typeof manifest !== 'string') {
      return res.status(502).json({ error: 'Resposta do manifesto remoto não é texto válido.' });
    }

    // SSAI Logic: Inject Ad markers every X segments or based on cues
    const lines = manifest.split('\n');
    const modifiedLines = [];
    
    lines.forEach((line, index) => {
      modifiedLines.push(line);
      if (line.startsWith('#EXTINF') && index % 20 === 0) {
        modifiedLines.push('#EXT-X-CUE-OUT:DURATION=30');
        modifiedLines.push('#EXT-X-CUE-IN');
      }
    });

    res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
    res.send(modifiedLines.join('\n'));
  } catch (err) {
    console.error('[MANIFEST PROXY ERROR]', err.message);
    if (err.response) {
      return res.status(502).json({
        error: 'Falha ao buscar manifesto remoto.',
        upstream_status: err.response.status,
      });
    }
    if (err.code === 'ECONNABORTED') {
      return res.status(504).json({ error: 'Timeout ao buscar manifesto remoto.' });
    }
    next(err);
  }
});

module.exports = router;
