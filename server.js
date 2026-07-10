import express from 'express';
import path from 'node:path';

// Production server (Railway): serves the built app from dist/ and
// replicates the /api/* proxy routes from vite.config.js, injecting the
// API keys from environment variables so they never reach the client.

const app = express();

const ROUTES = {
  '/api/flickr': ['https://api.flickr.com/services/rest', 'api_key', process.env.FLICKR_API_KEY],
  '/api/freesound': ['https://freesound.org/apiv2/search/text/', 'token', process.env.FREESOUND_API_KEY],
  '/api/nyt': ['https://api.nytimes.com/svc/search/v2/articlesearch.json', 'api-key', process.env.NYT_API_KEY],
};

for (const [route, [target, keyParam, key]] of Object.entries(ROUTES)) {
  app.get(route, async (req, res) => {
    const url = new URL(target);
    for (const [name, value] of Object.entries(req.query)) {
      url.searchParams.set(name, value);
    }
    if (key) url.searchParams.set(keyParam, key);
    try {
      const upstream = await fetch(url, { signal: AbortSignal.timeout(10000) });
      res.status(upstream.status).type('application/json').send(await upstream.text());
    } catch (err) {
      res.status(502).json({ error: err.message });
    }
  });
}

const dist = path.resolve('dist');
app.use(express.static(dist));
app.use((req, res) => res.sendFile(path.join(dist, 'index.html')));

const port = process.env.PORT || 8080;
app.listen(port, () => console.log(`Story Generator serving on :${port}`));
