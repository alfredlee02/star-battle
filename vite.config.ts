import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

/** build 完之後把 hashed 檔名同 build hash 注入 service worker */
function swPrecache(): Plugin {
  return {
    name: 'sw-precache',
    apply: 'build',
    closeBundle() {
      const dist = resolve(process.cwd(), 'dist');
      const swPath = resolve(dist, 'sw.js');
      const files = walk(dist)
        .map((f) => `./${relative(dist, f).split('\\').join('/')}`)
        .filter((f) => f !== './sw.js')
        .sort();
      const assets = ['./', ...files];
      const build = Date.now().toString(36);
      const sw = readFileSync(swPath, 'utf8')
        .replace('__BUILD__', build)
        .replace('__PRECACHE__', JSON.stringify(assets, null, 2));
      writeFileSync(swPath, sw);
    },
  };
}

export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [swPrecache()],
  build: { target: 'es2022', outDir: 'dist', assetsDir: 'assets' },
  server: { host: true, port: 5173 },
});
