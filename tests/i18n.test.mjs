import test from 'node:test';
import assert from 'node:assert/strict';
import { KEYS, detectLocale } from '../public/lib/i18n.mjs';

const zh = new Set(KEYS.zh);
const en = new Set(KEYS.en);

test('Chinese and English have the same keys', () => {
  assert.deepEqual([...zh].filter(k => !en.has(k)), []);
  assert.deepEqual([...en].filter(k => !zh.has(k)), []);
});

test('no string is empty: a blank key only kept a dead branch alive (lotNote, forYouSub, plansNote, ...)', async () => {
  const { STRINGS } = await import('../public/lib/i18n.mjs');
  for (const lang of ['zh', 'en']) assert.deepEqual(Object.entries(STRINGS[lang]).filter(([, s]) => s === '').map(([k]) => k), [], lang);
});

test('the old margin-buy flag is gone (it was always null, and its 融資買進 string unshown)', () => {
  assert.ok(!zh.has('marginBuy') && !en.has('marginBuy'));
});

test('the language saved in any Orbit app wins over the phone', () => {
  const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const store = v => Object.defineProperty(globalThis, 'localStorage', { value: { getItem: k => (k === 'orbit.lang' ? v : null) }, configurable: true });
  try {
    store('en');
    assert.equal(detectLocale(), 'en');
    store('zh');
    assert.equal(detectLocale(), 'zh');
    store('fr');
    assert.ok(['zh', 'en'].includes(detectLocale()));
  } finally {
    if (before) Object.defineProperty(globalThis, 'localStorage', before);
    else delete globalThis.localStorage;
  }
});
