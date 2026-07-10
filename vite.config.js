import { defineConfig, loadEnv } from 'vite';

// API keys live in .env.local (gitignored) and are injected server-side by
// these proxy routes, so they never appear in the client bundle. The client
// calls /api/flickr, /api/freesound and /api/nyt with plain query params.
// A production deploy replicates these three routes as serverless functions.
function apiProxies(env) {
  const route = (target, basePath, keyParam, key) => ({
    target,
    changeOrigin: true,
    rewrite: (path) => {
      const query = path.split('?')[1] ?? '';
      const sep = query ? '&' : '?';
      return `${basePath}?${query}${key ? `${sep === '&' ? '&' : ''}${keyParam}=${key}` : ''}`;
    },
  });
  return {
    '/api/flickr': route('https://api.flickr.com', '/services/rest', 'api_key', env.FLICKR_API_KEY),
    '/api/freesound': route('https://freesound.org', '/apiv2/search/text/', 'token', env.FREESOUND_API_KEY),
    '/api/nyt': route('https://api.nytimes.com', '/svc/search/v2/articlesearch.json', 'api-key', env.NYT_API_KEY),
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    server: { proxy: apiProxies(env) },
    preview: { proxy: apiProxies(env) },
  };
});
