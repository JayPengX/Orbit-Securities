// 紀錄: 交易明細 never shows a day with nothing under it, and 委託's rows stay calm.
// (Jay 11-03: an empty 2026/10/30, his 開戶 papers' `access` records had no row;
// 委託 "too less gap and too much text cramped together".)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayGroups } from '../public/lib/activity.mjs';

test('dayGroups: a record that draws nothing makes no day', () => {
  const days = dayGroups([
    { day: '2026-11-03', html: '<a>1</a>' },
    { day: '2026-10-30', html: '' },
    { day: '2026-10-30', html: '  ' },
    { day: '2026-10-26', html: '<a>2</a>' },
    { day: '2026-11-03', html: '<a>3</a>' }
  ]);
  assert.deepEqual(days.map(([d]) => d), ['2026-11-03', '2026-10-26']);
  assert.deepEqual(days[0][1], ['<a>1</a>', '<a>3</a>']);
  for (const [, rows] of days) assert.ok(rows.length > 0);
});

