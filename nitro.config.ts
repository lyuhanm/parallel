import { defineNitroConfig } from 'nitro/config';
export default defineNitroConfig({
  preset: 'vercel', modules: ['workflow/nitro'],
  vercel: { entryFormat: 'node', config: { maxDuration: 300 } },
  routes: { '/api/**': { handler: './src/index.mjs', format: 'node' } },
});
