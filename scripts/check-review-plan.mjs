// The 3D review desk must agree with the calculator printed above it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { planDay } from '../Js/review-plan.js';

const example = { cases: 60, minutes: 3, exceptions: 25, extra: 8, hours: 4 };
const late = plan => plan.trays.filter(tray => tray.late).length;

test('review desk shows the worked example', () => {
  const quarter = planDay(example), half = planDay({ ...example, exceptions: 50 });
  assert.equal(quarter.unit, 1);
  assert.equal(quarter.needed.toFixed(6), '5.000000');
  assert.equal(quarter.sheets.filter(sheet => !sheet.late).length, 48);
  assert.deepEqual([quarter.trays.length - late(quarter), late(quarter)], [4, 1]);
  assert.equal(half.needed.toFixed(6), '7.000000');
  assert.deepEqual([half.trays.length - late(half), late(half)], [4, 3]);
});

test('review desk stays readable at the calculator limits', () => {
  for (const cases of [1, 7, 60, 999, 1000000]) for (const minutes of [.1, 3, 1440]) for (const exceptions of [0, 12.5, 100])
    for (const extra of [0, 8, 1440]) for (const hours of [0, .1, 4, 1000000]) {
      const plan = planDay({ cases, minutes, exceptions, extra, hours });
      const expected = cases * (minutes + exceptions / 100 * extra) / 60;
      assert.ok(plan.trays.length <= 7 && plan.sheets.length <= 160, 'too many trays or sheets');
      // Whole sheets can't split an exception, so allow for one.
      assert.ok(Math.abs(plan.needed - expected) <= plan.share * extra / 60 + 1e-6, 'total time');
      for (const sheet of plan.sheets) assert.equal(plan.trays[sheet.tray]?.late, sheet.late);
      for (const tray of plan.trays) assert.ok(tray.fill < 1.7, 'overfull tray');
    }
});
