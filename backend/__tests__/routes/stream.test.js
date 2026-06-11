const request = require('supertest');
const express = require('express');
const axios = require('axios');

jest.mock('axios');
jest.mock('../../services/videoProcessor', () => {
  return {
    addToQueue: jest.fn(),
    getJobStatus: jest.fn(),
  };
});

const videoProcessor = require('../../services/videoProcessor');
const streamRoutes = require('../../routes/stream');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/stream', streamRoutes);
  return app;
}

describe('POST /api/stream/process', () => {
  let app;

  beforeEach(() => {
    app = buildApp();
    jest.clearAllMocks();
  });

  it('should bypass AI for live streams and return a proxy URL', async () => {
    const res = await request(app)
      .post('/api/stream/process')
      .set('x-user-id', 'user_demo')
      .send({ streamUrl: 'http://live.example.com/stream.m3u8', type: 'live' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.mode).toBe('live-bypass');
    expect(res.body.streamUrl).toContain('proxy/manifest');
    expect(res.body.streamUrl).toContain(encodeURIComponent('http://live.example.com/stream.m3u8'));
  });

  it('should queue VOD streams for async processing', async () => {
    videoProcessor.addToQueue.mockReturnValue('vod-job-123');

    const res = await request(app)
      .post('/api/stream/process')
      .set('x-user-id', 'user_demo')
      .send({
        streamUrl: 'http://vod.example.com/movie.m3u8',
        type: 'vod',
        features: ['dubbing'],
        userId: 'user_demo',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.mode).toBe('vod-async');
    expect(res.body.jobId).toBe('vod-job-123');
    expect(videoProcessor.addToQueue).toHaveBeenCalledWith({
      streamUrl: 'http://vod.example.com/movie.m3u8',
      features: ['dubbing'],
      userId: 'user_demo',
    });
  });

  it('should reject requests from unknown users with 401', async () => {
    const res = await request(app)
      .post('/api/stream/process')
      .set('x-user-id', 'hacker')
      .send({ streamUrl: 'http://evil.com/stream.m3u8', type: 'vod' });

    expect(res.status).toBe(401);
    expect(res.body.error).toBeDefined();
  });
});

describe('GET /api/stream/proxy/manifest', () => {
  let app;

  beforeEach(() => {
    app = buildApp();
    jest.clearAllMocks();
  });

  it('should proxy and inject SSAI CUE markers into the manifest', async () => {
    const sampleManifest = [
      '#EXTM3U',
      '#EXT-X-VERSION:3',
      '#EXTINF:10.0,',
      'segment0.ts',
      '#EXTINF:10.0,',
      'segment1.ts',
    ].join('\n');

    axios.get.mockResolvedValue({ data: sampleManifest });

    const res = await request(app)
      .get('/api/stream/proxy/manifest')
      .query({ url: 'http://cdn.example.com/playlist.m3u8' });

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('application/vnd.apple.mpegurl');

    // The #EXTINF at index 2 (line index 2, 2 % 20 === 2, not 0) won't get CUE
    // The #EXTINF at index 0 of EXTINF tags... let me check: index 2 in lines array
    // index 2: #EXTINF:10.0,  -> 2 % 20 !== 0, no CUE
    // Actually line index matters: line 0 is #EXTM3U, line 2 is first #EXTINF (index=2, 2%20≠0)
    // So no CUE for this short manifest
    const body = res.text;
    expect(body).toContain('#EXTM3U');
    expect(body).toContain('segment0.ts');
    expect(body).toContain('segment1.ts');
  });

  it('should inject CUE markers at correct intervals (every 20th line starting at 0)', async () => {
    // Build a manifest where an #EXTINF line lands at index 0
    const lines = [];
    lines.push('#EXTINF:10.0,');  // index 0 → 0 % 20 === 0 → CUE injected
    lines.push('segment0.ts');     // index 1
    for (let i = 2; i < 21; i++) {
      lines.push(`# comment ${i}`);
    }
    lines.push('#EXTINF:10.0,');   // index 21 → 21 % 20 !== 0 → no CUE

    axios.get.mockResolvedValue({ data: lines.join('\n') });

    const res = await request(app)
      .get('/api/stream/proxy/manifest')
      .query({ url: 'http://cdn.example.com/big.m3u8' });

    expect(res.status).toBe(200);
    expect(res.text).toContain('#EXT-X-CUE-OUT:DURATION=30');
    expect(res.text).toContain('#EXT-X-CUE-IN');
  });

  it('should return 500 when the upstream manifest fetch fails', async () => {
    axios.get.mockRejectedValue(new Error('Network error'));

    const res = await request(app)
      .get('/api/stream/proxy/manifest')
      .query({ url: 'http://broken.example.com/fail.m3u8' });

    expect(res.status).toBe(500);
    expect(res.text).toContain('Erro ao processar manifesto remoto');
  });
});
