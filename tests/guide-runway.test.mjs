import test from 'node:test';
import assert from 'node:assert/strict';
import { guideRunway } from '../scripts/check-guide-runway.mjs';

const topic = (slug, months) => ({ slug, months });
const content = articles => ({ version: 1, articles });
const queue = topics => ({ version: 1, topics });

test('the runway identifies an empty current week across the December to January boundary', () => {
  const result = guideRunway(content([{ slug: 'already-used', publishedAt: '2026-12-20' }]),
    queue([topic('already-used', [12, 1]), topic('summer-only', [6, 7])]),
    new Date('2026-12-29T02:00:00Z'));
  assert.equal(result.asOf, '2026-12-28');
  assert.equal(result.windows[0].weekStart, '2026-12-27');
  assert.equal(result.windows[1].weekStart, '2027-01-03');
  assert.equal(result.suppliedWeeks, 0);
});

test('the runway starts next Sunday after a story is published this week', () => {
  const result = guideRunway(content([{ slug: 'this-week', publishedAt: '2026-12-27' }]),
    queue([topic('jan-one', [1]), topic('jan-two', [1]), topic('jan-three', [1]), topic('jan-four', [1])]),
    new Date('2026-12-28T17:00:00Z'));
  assert.deepEqual(result.windows.map(window => window.weekStart),
    ['2027-01-03', '2027-01-10', '2027-01-17', '2027-01-24']);
  assert.equal(result.suppliedWeeks, 4);
  assert.deepEqual(result.windows.map(window => window.plannedTopic),
    ['jan-one', 'jan-two', 'jan-three', 'jan-four']);
});

test('the runway uses each topic once even when it spans multiple months', () => {
  const result = guideRunway(content([]), queue([topic('winter', [12, 1])]),
    new Date('2026-12-28T17:00:00Z'));
  assert.equal(result.suppliedWeeks, 1);
  assert.deepEqual(result.windows.map(window => window.plannedTopic), ['winter', null, null, null]);
});
