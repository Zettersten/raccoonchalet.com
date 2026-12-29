import { cp, mkdir, rm, stat } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderGuidePages } from './guide-pages.mjs';
import { fingerprintAssets } from './fingerprint-assets.mjs';
import { validateInstagramStories } from './validate-instagram-stories.mjs';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const destination = resolve(projectRoot, 'dist');
if (dirname(destination) !== projectRoot || destination === projectRoot) {
  throw new Error('Refusing to build outside the project root.');
}

const files = ['index.html', 'guide.html', 'guest-manual.html', 'privacy.html', 'styles.css', 'guide.css', 'guest-manual.css', 'site-navigation.js', 'winter-snow.js', 'app.js', 'photo-transition.js', 'instagram-stories.js', 'guide.js', 'guide-motion.js', 'calendar-ui.js', 'privacy.js', 'calendar.json', 'instagram-stories.json', 'guide-content.json', 'robots.txt', 'sitemap.xml', 'BingSiteAuth.xml', 'b37fe215b24148208f5c4a0492950f61.txt'];
for (const name of files) {
  await stat(join(projectRoot, name));
}
await validateInstagramStories(projectRoot);

await rm(destination, { recursive: true, force: true });
await mkdir(destination, { recursive: true });
for (const name of files) {
  await cp(join(projectRoot, name), join(destination, name));
}
await cp(join(projectRoot, 'assets'), join(destination, 'assets'), {
  recursive: true,
  filter: source => !source.endsWith('social-mobile-video.mp4'),
});

await renderGuidePages(destination);
await fingerprintAssets(destination);

console.log(`Built static site in ${destination}`);
