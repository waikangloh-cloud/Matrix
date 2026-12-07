// Builds the app as ONE web page, for trying it on a phone without installing anything.
// Run:  npm run preview:web   ->   dist-preview/matrixspace-preview.html
// The page uses demo data and a pretend location. It is not the installable app.
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import process from 'node:process';

const OUT = 'dist-preview';
const TYPES = { '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.ttf': 'font/ttf' };

// 1. A normal web build, with the pretend location switched on and the online sign-in switched off
//    (a key shorter than 10 characters counts as "not set up"), so the page only has the demo accounts.
execSync(`npx expo export --platform web --output-dir ${OUT} --clear`, {
  stdio: 'inherit',
  env: { ...process.env, EXPO_PUBLIC_SIMULATE_LOCATION: '1', EXPO_PUBLIC_FIREBASE_API_KEY: 'off' },
});

// 2. Find the code files that the built page loads.
const index = readFileSync(join(OUT, 'index.html'), 'utf8');
const scripts = [...index.matchAll(/<script src="\/([^"]+\.js)"/g)].map((match) => match[1]);
if (scripts.length === 0) throw new Error('No code files found in the built page.');

// 3. Put pictures and fonts inside the code, and make the code safe inside a <script> tag.
function selfContained(path) {
  const code = readFileSync(join(OUT, path), 'utf8').replace(/"\/(assets\/[^"]+)"/g, (_, file) => {
    const type = TYPES[extname(file)];
    if (!type) throw new Error(`Unknown file type: ${file}`);
    return `"data:${type};base64,${readFileSync(join(OUT, file)).toString('base64')}"`;
  });
  return code.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
}

const appCode = scripts.map((path) => `<script>\n${selfContained(path)}\n</script>`).join('\n');
const template = readFileSync(join('scripts', 'preview-page.html'), 'utf8');
const [before, after] = template.split('<!-- app code -->');
const page = join(OUT, 'matrixspace-preview.html');
writeFileSync(page, before + appCode + after);

console.log(`\nPreview page ready: ${page} (${(readFileSync(page).length / 1024 / 1024).toFixed(1)} MB)`);
