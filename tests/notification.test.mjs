import test from 'node:test';
import assert from 'node:assert/strict';
import { alertWatch } from '../public/lib/alert-watch.mjs';

test('rearming gets a new delivery key and active alerts renew daily', () => {
  const day = 86400000;
  const alert = { id: 'a', since: 500, symbol: 'TEST', price: 10, op: 'above' };
  const first = alertWatch(alert, 40 * day);
  assert.ok(first.until > 40 * day);
  assert.equal(first.check.since, 500);
  assert.equal(alertWatch(alert, 41 * day).tag, first.tag);
  assert.notEqual(alertWatch({ ...alert, since: 800 }, 40 * day).tag, first.tag);
});

test('live notices match the scheduled activation and skip closed or historical hits', async () => {
  const { liveAlertTag } = await import('../public/lib/alert-watch.mjs');
  const a = {id:'x', since: 123, hit:{t:456}};
  assert.equal(liveAlertTag(a, true), alertWatch(a, 456).tag);
  assert.equal(liveAlertTag(a, false), null);
});
