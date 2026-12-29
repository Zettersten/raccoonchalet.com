import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

function newYorkDate(now) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now).map(part => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function sundayOf(date) {
  const noon = new Date(`${date}T12:00:00Z`);
  noon.setUTCDate(noon.getUTCDate() - noon.getUTCDay());
  return noon.toISOString().slice(0, 10);
}

function addWeek(date) {
  const noon = new Date(`${date}T12:00:00Z`);
  noon.setUTCDate(noon.getUTCDate() + 7);
  return noon.toISOString().slice(0, 10);
}

export function guideRunway(content, queue, now = new Date(), windowCount = 4) {
  if (content?.version !== 1 || !Array.isArray(content.articles) ||
      queue?.version !== 1 || !Array.isArray(queue.topics)) {
    throw new Error('Guide content or editorial topic queue is invalid.');
  }
  const today = newYorkDate(now);
  let weekStart = sundayOf(today);
  const publishedSlugs = new Set(content.articles.map(article => article.slug));
  if (content.articles.some(article => article.publishedAt >= weekStart && article.publishedAt <= today)) {
    weekStart = addWeek(weekStart);
  }

  const plannedSlugs = new Set();
  const windows = [];
  for (let index = 0; index < windowCount; index++) {
    const month = Number(weekStart.slice(5, 7));
    const eligibleTopics = queue.topics.filter(topic =>
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(topic.slug) &&
      !publishedSlugs.has(topic.slug) && !plannedSlugs.has(topic.slug) &&
      Array.isArray(topic.months) && topic.months.includes(month));
    const plannedTopic = eligibleTopics[0]?.slug || null;
    if (plannedTopic) plannedSlugs.add(plannedTopic);
    windows.push({ weekStart, plannedTopic, eligibleTopics: eligibleTopics.map(topic => topic.slug) });
    weekStart = addWeek(weekStart);
  }
  return {
    asOf: today,
    suppliedWeeks: windows.filter(window => window.plannedTopic).length,
    requiredWeeks: windowCount,
    windows,
  };
}

async function main() {
  const [contentPath, queuePath] = process.argv.slice(2);
  if (!contentPath || !queuePath) {
    throw new Error('Usage: node scripts/check-guide-runway.mjs <guide-content.json> <editorial-topics.json>');
  }
  const content = JSON.parse(await readFile(contentPath, 'utf8'));
  const queue = JSON.parse(await readFile(queuePath, 'utf8'));
  const result = guideRunway(content, queue);
  console.log(JSON.stringify(result));
  if (result.suppliedWeeks < result.requiredWeeks) {
    const firstGap = result.windows.find(window => !window.plannedTopic)?.weekStart;
    console.log(`::warning::Local guide has eligible unused topics for only ${result.suppliedWeeks} of the next ${result.requiredWeeks} publication weeks. First uncovered week: ${firstGap}.`);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main().catch(error => { console.error(error); process.exitCode = 1; });
}
