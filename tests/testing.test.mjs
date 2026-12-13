import test from 'node:test';
import assert from 'node:assert/strict';
import { STRINGS } from '../public/lib/i18n.mjs';

test('a credit account is pointed to where it is now: 資金 › 信用帳戶', () => {
  assert.match(STRINGS.zh.err_creditNeeded, /資金 › 信用帳戶/);
  assert.match(STRINGS.en.err_creditNeeded, /Money › Credit account/);
});

test('quotes fail with the 讀不到報價 switch on', async () => {
  delete globalThis.ORBIT_TEST;
  const q = await import('../public/lib/quotes.mjs');
  globalThis.ORBIT_TEST = { flags: { quotesFail: true } };
  await assert.rejects(q.fetchQuotes(['2330.TW']), /quotes failing/);
  delete globalThis.ORBIT_TEST;
});
