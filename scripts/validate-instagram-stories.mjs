import { lstat, readFile, realpath } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const imagePath = /^assets\/instagram-stories\/[a-z0-9][a-z0-9._-]*\.(?:jpe?g|png|webp)$/i;
const videoPath = /^assets\/instagram-stories\/[a-z0-9][a-z0-9._-]*\.mp4$/i;
const allowedFields = new Set(['id', 'mediaType', 'src', 'poster', 'alt', 'label']);

function invalid(location, message) {
  throw new Error(`instagram-stories.json ${location}: ${message}`);
}

function textField(value, location, limit) {
  if (typeof value !== 'string' || !value.trim()) invalid(location, 'must be a nonempty string');
  if (value.trim().length > limit) invalid(location, `must be ${limit} characters or fewer`);
}

async function localAsset(root, value, location, pattern) {
  if (typeof value !== 'string' || !pattern.test(value)) {
    invalid(location, 'must be a supported file under assets/instagram-stories/');
  }
  let file;
  try {
    file = await lstat(join(root, value));
  } catch (error) {
    if (error.code === 'ENOENT') invalid(location, `file is missing: ${value}`);
    throw error;
  }
  if (!file.isFile() || file.isSymbolicLink()) invalid(location, `must point to a regular file: ${value}`);
  const actual = await realpath(join(root, value));
  const storyFolder = join(root, 'assets', 'instagram-stories');
  const subpath = relative(storyFolder, actual);
  if (!subpath || subpath === '..' || subpath.startsWith(`..${sep}`) || isAbsolute(subpath)) {
    invalid(location, `must stay inside assets/instagram-stories/: ${value}`);
  }
}

export async function validateInstagramStories(root = projectRoot) {
  const siteRoot = await realpath(resolve(root));
  let data;
  try {
    data = JSON.parse(await readFile(join(siteRoot, 'instagram-stories.json'), 'utf8'));
  } catch (error) {
    if (error instanceof SyntaxError) invalid('', `invalid JSON (${error.message})`);
    if (error.code === 'ENOENT') invalid('', 'manifest is missing');
    throw error;
  }
  if (!data || typeof data !== 'object' || Array.isArray(data) ||
      Object.keys(data).length !== 1 || !Array.isArray(data.stories)) {
    invalid('', 'root must contain only a stories array');
  }
  if (data.stories.length > 20) invalid('stories', 'must contain no more than 20 entries');

  const ids = new Set();
  for (const [index, story] of data.stories.entries()) {
    const location = `stories[${index}]`;
    if (!story || typeof story !== 'object' || Array.isArray(story)) {
      invalid(location, 'must be an object');
    }
    for (const field of Object.keys(story)) {
      if (!allowedFields.has(field)) invalid(`${location}.${field}`, 'is not a supported field');
    }
    if (typeof story.id !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,79}$/i.test(story.id)) {
      invalid(`${location}.id`, 'must be a unique ID using letters, numbers, hyphens, or underscores');
    }
    const id = story.id.toLowerCase();
    if (ids.has(id)) invalid(`${location}.id`, `duplicates ${story.id}`);
    ids.add(id);
    if (story.mediaType !== 'IMAGE' && story.mediaType !== 'VIDEO') {
      invalid(`${location}.mediaType`, 'must be IMAGE or VIDEO');
    }
    textField(story.label, `${location}.label`, 100);
    textField(story.alt, `${location}.alt`, 200);
    await localAsset(siteRoot, story.src, `${location}.src`, story.mediaType === 'VIDEO' ? videoPath : imagePath);
    if (Object.hasOwn(story, 'poster')) {
      if (story.mediaType !== 'VIDEO') invalid(`${location}.poster`, 'is only supported for VIDEO');
      await localAsset(siteRoot, story.poster, `${location}.poster`, imagePath);
    }
  }
  return data.stories.length;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const count = await validateInstagramStories(process.argv[2] || projectRoot);
    console.log(`Validated ${count} curated Instagram Stories.`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
