import { readFileSync, writeFileSync, cpSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = join(here, '..');
const built = join(root, 'dist');
const assets = join(here, 'public');
const read = file => readFileSync(join(root, file), 'utf8');

// Keep the upstream renderer, workers and binary assets together. The second
// Vite pass handles the Spawnite entry, not a second, incompatible Three.js.
const html = read('dist/index.html')
  .replace(/<link rel="canonical"[^>]*>/g, '')
  .replace(/<meta property="og:url"[^>]*>/g, '')
  .replace('https://rallybenchbymatthewabides.xyz/preview.jpg', './preview.jpg');
const entry = html.match(/<script type="module"[^>]*src="(\.\/[^"]+)"><\/script>/);
if (!entry || !existsSync(join(built, entry[1]))) throw Error('Missing game entry. Build the parent project first.');
rmSync(assets, { recursive: true, force: true });
cpSync(built, assets, { recursive: true, filter: file => file !== join(built, 'index.html') });
const credits = ["Trollvei 84 by @matthewabides — Spawnite adaptation. Original source: https://github.com/matthewthedude/rallybench", read('LICENSE'), read('CREDITS.md'), read('docs/sounds.md')].join('\n\n');
writeFileSync(join(assets, 'NOTICE.txt'), credits);
writeFileSync(join(here, 'index.html'), html
  .replace(entry[0], '<script type="module" src="./src/launch.js"></script>')
  .replace('</head>', '<link rel="license" href="./NOTICE.txt">\n</head>'));
writeFileSync(join(here, 'src/launch.js'),
  'import { connectGame } from "./platform.js";\nconnectGame(() => window.__ready === true);\n' +
  'import(/* @vite-ignore */ new URL(' + JSON.stringify(entry[1]) + ', document.baseURI).href)' +
  '.catch(error => { document.body.innerText = "Could not start the game. " + error.message; throw error; });\n');
