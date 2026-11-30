// Builds the web app: the version iPhones (and any phone) can add to the Home Screen.
// Run:  npm run build:web-app   ->   dist-web/
// WEB_BASE_PATH is the folder the site lives in, for example /Matrix on GitHub Pages.
import { execSync } from 'node:child_process';
import { copyFileSync, cpSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';

const OUT = 'dist-web';
const base = (process.env.WEB_BASE_PATH ?? '').replace(/\/+$/, '');

// 1. A normal web build (real GPS, nothing pretend).
execSync(`npx expo export --platform web --output-dir ${OUT} --clear`, {
  stdio: 'inherit',
  env: { ...process.env, WEB_BASE_PATH: base, EXPO_PUBLIC_SIMULATE_LOCATION: '0' },
});

// 2. Home Screen icons, and a description of the app so it opens full screen.
cpSync('web-app', OUT, { recursive: true });
const manifest = {
  name: 'MatrixSpace',
  short_name: 'MatrixSpace',
  description: 'Attendance and MC letters. EduSync Technologies demo app.',
  start_url: `${base}/`,
  scope: `${base}/`,
  display: 'standalone',
  background_color: '#f4f5f7',
  theme_color: '#1d6fcf',
  icons: [192, 512].map((size) => ({ src: `${base}/icon-${size}.png`, sizes: `${size}x${size}`, type: 'image/png' })),
};
writeFileSync(join(OUT, 'manifest.webmanifest'), JSON.stringify(manifest, null, 2));

// 3. Add the phone settings to the page.
const tags = [
  `<link rel="manifest" href="${base}/manifest.webmanifest">`,
  `<link rel="apple-touch-icon" href="${base}/apple-touch-icon.png">`,
  '<meta name="apple-mobile-web-app-capable" content="yes">',
  '<meta name="mobile-web-app-capable" content="yes">',
  '<meta name="apple-mobile-web-app-title" content="MatrixSpace">',
  '<meta name="theme-color" media="(prefers-color-scheme: light)" content="#ffffff">',
  '<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#121212">',
];
const indexPath = join(OUT, 'index.html');
const page = readFileSync(indexPath, 'utf8');
const viewport = /<meta name="viewport"[^>]*>/;
if (!viewport.test(page) || !page.includes('</head>')) throw new Error('The built page is not laid out as expected.');
writeFileSync(
  indexPath,
  page
    .replace(viewport, '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">')
    .replace('</head>', () => `    ${tags.join('\n    ')}\n  </head>`),
);

// 4. Reloading on any screen must still open the app (web hosts show 404.html for unknown addresses).
copyFileSync(indexPath, join(OUT, '404.html'));

console.log(`\nWeb app ready in ${OUT}/ (folder: ${base || '/'})`);
