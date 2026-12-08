import test from 'node:test';
import assert from 'node:assert/strict';
import { workBreakdown } from '../public/js/work-breakdown.js';
test('pie percentages sum to 100 and expose work types rather than archetypes', () => {
  const slices = workBreakdown([
    ['Knowledge Architect', 1],
    ['Bug Hunter', 1],
    ['Quality Guardian', 1],
  ]);
  assert.equal(
    slices.reduce((sum, item) => sum + item.percent, 0),
    100,
  );
  assert.deepEqual(
    slices.map((item) => item.label),
    ['docs', 'fixes', 'tests'],
  );
  assert.equal(slices.at(-1).end, 360);
});
test('pie groups overflow while preserving contribution counts', () => {
  const slices = workBreakdown([
    ['Knowledge Architect', 18],
    ['Bug Hunter', 9],
    ['Quality Guardian', 5],
    ['Vector Architect', 4],
    ['Vector Storyteller', 3],
    ['Other contributions', 2],
  ]);
  assert.equal(slices.length, 5);
  assert.equal(slices.at(-1).label, 'other');
  assert.equal(
    slices.reduce((sum, item) => sum + item.count, 0),
    41,
  );
  assert.deepEqual(workBreakdown([]), []);
});
