import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import test from 'node:test';
import { validateInstagramStories } from '../scripts/validate-instagram-stories.mjs';

const run = promisify(execFile);
const image = {
  id: 'sunrise-porch',
  mediaType: 'IMAGE',
  src: 'assets/instagram-stories/sunrise.jpg',
  alt: 'Morning light over the mountain porch',
  label: 'Morning on the porch',
};
const video = {
  id: 'fireplace-tour',
  mediaType: 'VIDEO',
  src: 'assets/instagram-stories/fireplace.mp4',
  poster: 'assets/instagram-stories/fireplace-poster.png',
  alt: 'A look around the chalet fireplace',
  label: 'A look inside',
};

async function site(t) {
  const root = await mkdtemp(join(tmpdir(), 'raccoon-story-validation-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const folder = join(root, 'assets', 'instagram-stories');
  await mkdir(folder, { recursive: true });
  for (const name of ['sunrise.jpg', 'fireplace.mp4', 'fireplace-poster.png']) {
    await writeFile(join(folder, name), name);
  }
  return root;
}

async function manifest(root, stories) {
  await writeFile(join(root, 'instagram-stories.json'), JSON.stringify({ stories }));
}

test('accepts an empty list and complete image and video entries', async t => {
  const root = await site(t);
  await manifest(root, []);
  assert.equal(await validateInstagramStories(root), 0);
  await manifest(root, [image, video]);
  assert.equal(await validateInstagramStories(root), 2);
});

test('rejects malformed JSON through both module and command line', async t => {
  const root = await site(t);
  await writeFile(join(root, 'instagram-stories.json'), '{"stories":[');
  await assert.rejects(validateInstagramStories(root), /invalid JSON/);
  await assert.rejects(run(process.execPath, [resolve('scripts/validate-instagram-stories.mjs'), root]), error => {
    assert.equal(error.code, 1);
    assert.match(error.stderr, /invalid JSON/);
    return true;
  });
});

const invalidCases = [
  ['missing media file', [{ ...image, src: 'assets/instagram-stories/gone.jpg' }], /stories\[0\]\.src: file is missing/],
  ['unsupported image extension', [{ ...image, src: 'assets/instagram-stories/sunrise.gif' }], /stories\[0\]\.src: must be a supported file/],
  ['wrong video extension', [{ ...video, src: image.src }], /stories\[0\]\.src: must be a supported file/],
  ['duplicate IDs', [image, { ...video, id: 'SUNRISE-PORCH' }], /stories\[1\]\.id: duplicates/],
  ['blank label', [{ ...image, label: '  ' }], /stories\[0\]\.label: must be a nonempty string/],
  ['blank alt text', [{ ...video, alt: '' }], /stories\[0\]\.alt: must be a nonempty string/],
  ['remote URL', [{ ...image, src: 'https://example.com/sunrise.jpg' }], /stories\[0\]\.src: must be a supported file/],
  ['parent traversal', [{ ...image, src: 'assets/instagram-stories/../sunrise.jpg' }], /stories\[0\]\.src: must be a supported file/],
  ['unsupported poster', [{ ...video, poster: 'assets/instagram-stories/cover.svg' }], /stories\[0\]\.poster: must be a supported file/],
  ['unexpected field', [{ ...image, timestamp: '2026-11-30' }], /stories\[0\]\.timestamp: is not a supported field/],
];

for (const [name, stories, expected] of invalidCases) {
  test(`rejects ${name}`, async t => {
    const root = await site(t);
    await manifest(root, stories);
    await assert.rejects(validateInstagramStories(root), expected);
  });
}

test('rejects more than 20 entries', async t => {
  const root = await site(t);
  await manifest(root, Array.from({ length: 21 }, (_, index) => ({ ...image, id: `story-${index}` })));
  await assert.rejects(validateInstagramStories(root), /no more than 20 entries/);
});
