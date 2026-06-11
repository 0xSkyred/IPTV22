/**
 * Shared stream constants used across frontend-web and mobile-app.
 * Keep demo/test stream URLs in one place to avoid drift.
 */

export const DEMO_STREAMS = [
  {
    id: 1,
    name: 'Futebol - Premier League',
    url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
    type: 'live',
  },
  {
    id: 2,
    name: 'Filme: Interstellar',
    url: 'https://bitdash-a.akamaihd.net/content/sintel/hls/playlist.m3u8',
    type: 'vod',
  },
];

export const STREAM_URLS = {
  LIVE_DEMO: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
  VOD_DEMO: 'https://bitdash-a.akamaihd.net/content/sintel/hls/playlist.m3u8',
};
