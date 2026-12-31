// What an AI app is told (../ask.mjs): the app's own quotes, facts, filings and 新股申購 in words, over made-up answers.
import test from 'node:test';
import assert from 'node:assert/strict';

const NOW = Date.now();
const DAY = 86_400_000;
const s = ms => Math.floor(ms / 1000);
const META = {
  '2330.TW': { price: 100, prev: 95, currency: 'TWD', type: 'EQUITY' },
  '3105.TWO': { price: 50, prev: 50, currency: 'TWD', type: 'EQUITY' },
  AAPL: { price: 200, prev: 210, currency: 'USD', type: 'EQUITY' },
  '^TWII': { price: 20000, prev: 19000, currency: 'TWD', type: 'INDEX' }
};
const meta = sym => {
  const m = META[sym];
  return { symbol: sym, regularMarketPrice: m.price, chartPreviousClose: m.prev, currency: m.currency, instrumentType: m.type, regularMarketTime: s(NOW - 60_000), exchangeTimezoneName: 'Asia/Taipei', longName: `Demo ${sym}` };
};
const roc = t => {
  const d = new Date(t + 8 * 3_600_000);
  return `${d.getUTCFullYear() - 1911}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${String(d.getUTCDate()).padStart(2, '0')}`;
};
let down = false;
const asked = [];
globalThis.fetch = async (u, o) => {
  const raw = String(u?.url || u);
  asked.push(raw);
  if (down) return new Response('', { status: 502 });
  // (Asked in a batch: none of it here, so each is asked alone.)
  if (raw.includes('batch=1')) return new Response('', { status: 500 });
  const all = decodeURIComponent(decodeURIComponent(raw)) + (o?.body ? decodeURIComponent(String(o.body)) : '');
  const send = v => new Response(JSON.stringify(v), { headers: { 'content-type': 'application/json' } });
  if (all.includes('listings-')) return send([]);
  if (all.includes('stock/filings/30.json')) return send({ codes: { 2330: [{ id: '1', at: new Date(NOW - DAY).toISOString(), title: '公告本公司示範事項', rows: [['金額', '1 億']] }] } });
  if (all.includes('publicForm')) return send({ fields: ['抽籤日期', '證券名稱', '證券代號', '發行市場', '申購開始日', '申購結束日', '承銷價(元)', '實際承銷價(元)', '撥券日期(上市、上櫃日期)', '申購股數', '中籤率(%)', '取消公開抽籤'], data: [[roc(NOW + 5 * DAY), '示範新股', '9998', '初上市', roc(NOW - 2 * DAY), roc(NOW + 2 * DAY), '50', '', roc(NOW + 12 * DAY), '1,000', '', '']] });
  if (all.includes('/punish')) return send({ fields: ['證券代號', '處置起迄時間'], data: [['2330', `${roc(NOW - 2 * DAY)}～${roc(NOW + 5 * DAY)}`]] });
  if (all.includes('/notice')) return send({ fields: ['證券代號', '注意交易資訊', '累計次數'], data: [] });
  if (all.includes('quoteSummary')) return send({ quoteSummary: { result: [{ assetProfile: { sector: 'Technology' }, summaryDetail: { trailingPE: { raw: 20 }, dividendYield: { raw: 0.02 }, currency: 'TWD', marketCap: { raw: 1e12 } } }] } });
  if (all.includes('/spark')) {
    const list = /symbols=([^&]+)/.exec(all)[1].split(',').filter(x => META[x]);
    return send({ spark: { result: list.map(x => ({ symbol: x, response: [{ meta: meta(x), timestamp: [s(NOW - DAY), s(NOW)], indicators: { quote: [{ close: [META[x].prev, META[x].price] }] } }] })) } });
  }
  const c = /finance\/chart\/([^?]+)/.exec(all)?.[1];
  if (c && META[c]) return send({ chart: { result: [{ meta: meta(c), timestamp: [s(NOW - 40 * DAY), s(NOW - 20 * DAY), s(NOW)], indicators: { quote: [{ open: [80, 90, 100], high: [80, 90, 100], low: [80, 90, 100], close: [80, 90, 100], volume: [1, 1, 1] }] }, events: { dividends: { a: { date: s(NOW - 30 * DAY), amount: 2 } } } }] } });
  return send({});
};
const { default: ask } = await import('../ask.mjs');

test('a stock found by its Chinese name, its code or its English name', async () => {
  assert.equal((await ask.find({ q: '台積電' })).found[0].symbol, '2330.TW');
  assert.equal((await ask.find({ q: '2330' })).found[0].symbol, '2330.TW');
  assert.equal((await ask.find({ q: 'apple' })).found[0].symbol, 'AAPL');
  await assert.rejects(ask.find({ q: ' ' }), e => Boolean(e.say));
});

test('one stock in full: price, facts, chart, dividends, 重大訊息, and that it is 處置', async t => {
  const q = await ask.stock({ q: '台積電', show: ['facts', 'chart', 'dividends', 'filings'], range: '6mo' });
  if (!q.facts) t.diagnostic(JSON.stringify(q));
  assert.deepEqual([q.symbol, q.name, q.price, q.changePct], ['2330.TW', '台積電', 100, '5.26%']);
  assert.match(q.flagged, /處置/);
  assert.equal(q.facts.pe, 20);
  assert.equal(q.chart.change, '25%');
  assert.deepEqual(q.dividends.payouts.map(p => p.amount), [2]);
  assert.ok(q.dividends.payouts[0].exDate);
  assert.deepEqual(q.filings[0].details, ['金額：1 億']);
  assert.equal((await ask.stock({ q: '3105' })).symbol, '3105.TWO', 'an 上櫃 stock by its bare code');
  await assert.rejects(ask.stock({ q: '不存在的公司' }), e => Boolean(e.say));
  await assert.rejects(ask.stock({ q: 'AAPL', range: '9y' }), e => Boolean(e.say));
});

test('the markets, 新股申購 open now, 處置 lists, and a list by name', async () => {
  assert.equal((await ask.market({})).markets[0].symbol, '^TWII');
  const i = await ask.market({ what: 'ipos' });
  assert.deepEqual([i.open[0].code, i.open[0].costs], ['9998', 50000]);
  assert.equal((await ask.market({ what: 'watched' })).處置股票[0].name, '台積電');
  assert.ok((await ask.market({ what: 'movers', group: 'tw' })).up.some(x => x.symbol === '2330.TW'));
  assert.ok((await ask.market({ what: 'list', list: '美股' })).picks.some(x => x.symbol === 'AAPL'));
  await assert.rejects(ask.market({ what: 'list', list: '火星' }), e => Boolean(e.say));
});

test('prices down are said', async () => {
  down = true;
  await assert.rejects(ask.stock({ q: 'MSFT' }), e => Boolean(e.say) && /can’t be read/.test(e.message));
});
