import { defineConfig, loadEnv } from 'vite';
import { execFile } from 'node:child_process';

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

// --- /api/story: Claude writes the story, server-side ---
// Guarantees valid JSON via structured outputs when using the API; when no
// ANTHROPIC_API_KEY is set, falls back to the locally authenticated
// Claude Code CLI (`claude -p`), so it works without any new key.

const STORY_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    scenes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          text: { type: 'string' },
          imageQuery: { type: 'string' },
          soundQuery: { type: 'string' },
        },
        required: ['text', 'imageQuery', 'soundQuery'],
        additionalProperties: false,
      },
    },
  },
  required: ['title', 'scenes'],
  additionalProperties: false,
};

async function storyViaSDK(prompt, apiKey) {
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  const client = new Anthropic({ apiKey });
  const response = await client.messages.create({
    model: 'claude-opus-4-8',
    max_tokens: 4096,
    thinking: { type: 'adaptive' },
    output_config: { format: { type: 'json_schema', schema: STORY_SCHEMA } },
    messages: [{ role: 'user', content: prompt }],
  });
  const text = response.content.find((b) => b.type === 'text')?.text ?? '';
  return JSON.parse(text);
}

function storyViaClaudeCLI(prompt) {
  return new Promise((resolve, reject) => {
    const child = execFile(
      'claude',
      ['-p', `${prompt}\n\nRespond with ONLY the JSON object — no markdown fences, no commentary.`,
        '--output-format', 'json'],
      { timeout: 180000, maxBuffer: 10 * 1024 * 1024 },
      (error, stdout) => {
        if (error) return reject(new Error(`claude CLI failed: ${error.message}`));
        try {
          const wrapper = JSON.parse(stdout);
          const text = String(wrapper.result ?? '');
          // tolerate stray prose around the JSON
          const json = text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
          resolve(JSON.parse(json));
        } catch (err) {
          reject(new Error(`claude CLI returned unparsable output: ${err.message}`));
        }
      },
    );
    // claude -p also accepts piped input, so it waits for stdin EOF — close it
    child.stdin?.end();
  });
}

function storyEndpoint(env) {
  return {
    name: 'story-endpoint',
    configureServer(server) {
      server.middlewares.use('/api/story', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          return res.end();
        }
        let body = '';
        req.on('data', (chunk) => { body += chunk; });
        req.on('end', async () => {
          res.setHeader('content-type', 'application/json');
          try {
            const { prompt } = JSON.parse(body);
            const story = env.ANTHROPIC_API_KEY
              ? await storyViaSDK(prompt, env.ANTHROPIC_API_KEY)
              : await storyViaClaudeCLI(prompt);
            res.end(JSON.stringify(story));
          } catch (err) {
            console.warn('[/api/story]', err.message);
            res.statusCode = 503;
            res.end(JSON.stringify({ error: err.message }));
          }
        });
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [storyEndpoint(env)],
    server: { proxy: apiProxies(env) },
    preview: { proxy: apiProxies(env) },
  };
});
