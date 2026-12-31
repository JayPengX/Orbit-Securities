// What an AI app is told about the market (Orbit-Core's door asks these by name:
// mcp/securities.js; run beside it as `orbit-ask-securities`, deploy/ask-worker.mjs).
// The app's own quotes, charts, search, lists, filings and 新股申購, said in words. The
// account is never sent here: what's held and ordered is the door's own part.
import { proxyJson, packJson } from '#kit/orbit.mjs';
import { say, tidy } from '#kit/ask.mjs';
import { fetchQuotes, fetchChart, fetchFundamentals, searchSymbols, RANGES } from './public/lib/quotes.mjs';
import { CATEGORIES, COUNTRIES, OVERVIEW, SUBS, catalogInfo, searchCatalog, subPicks } from './public/lib/catalog.mjs';
import { TW_NAMES } from './public/lib/twnames.mjs';
import { twHits, twFirst } from './public/lib/twsearch.mjs';
import { filingsOf, filingsPath, twCode } from './public/lib/filings.mjs';
import { PUNISH_URL, NOTICE_URL, alertOf, parseAlertList } from './public/lib/alerts.mjs';
import { ipoOpen, ipoUrls, parseIpoList } from './public/lib/ipo.mjs';
import { MOVER_GROUPS, candidates, moverGroupNow, movers } from './public/lib/foryou.mjs';

const TW = 8 * 3_600_000;
const APP = 'https://orbit.jaypengx.com/securities/';
const at = t => (t > 0 ? new Date(t + TW).toISOString().slice(0, 16).replace('T', ' ') : null);
const day = t => (t > 0 ? new Date(t + TW).toISOString().slice(0, 10) : null);
const r2 = (v, d = 2) => (Number.isFinite(v) ? Math.round(v * 10 ** d) / 10 ** d : null);
const pct = v => (Number.isFinite(v) ? `${r2(v * 100)}%` : null);
const clamp = (v, lo, hi, d) => Math.max(lo, Math.min(hi, Math.round(Number(v) || d)));
const json = (url, ttl) => proxyJson(url, { ttl }).then(x => (typeof x === 'string' ? JSON.parse(x) : x));

// ---- Names ----------------------------------------------------------------------------
// Each market's whole listing, beside the site (Hong Kong's, Japan's and the funds' Chinese names).
const lists = new Map();
const listing = market => {
  if (!lists.has(market)) lists.set(market, fetch(`./data/listings-${market}.json`).then(r => (r.ok ? r.json() : Promise.reject(new Error(r.status)))).catch(() => (lists.delete(market), [])));
  return lists.get(market);
};
const nameOf = (symbol, q) => TW_NAMES[symbol] || catalogInfo(symbol)?.zh || q?.name || symbol;
const SYMBOL = /^[A-Z0-9.^=&-]{1,24}$/;

// What a person's words mean: [{ symbol, name, kind }], the likeliest first.
async function find({ q = '', limit = 8 } = {}) {
  const s = String(q).trim().replace(/^\$/, '');
  if (!s) throw say('Give a name or a ticker.');
  const upper = s.toUpperCase();
  const zh = /[^\x20-\x7e]/.test(s);
  const local = [...new Set([...twHits(s, TW_NAMES), ...searchCatalog(s, 20).map(i => i.symbol)])];
  // (A name said exactly before one that only has it: 台積電, not a fund with it in its name.)
  const exact = x => [x, x.replace(/\.[A-Z]+$|-USD$/, ''), TW_NAMES[x], catalogInfo(x)?.zh, catalogInfo(x)?.en?.toUpperCase()].includes(zh ? s : upper);
  local.sort((a, b) => exact(b) - exact(a));
  const out = local.map(x => ({ symbol: x, name: nameOf(x) }));
  if (out.length < limit && zh) for (const m of ['hk', 'jp', 'fund']) for (const [x, name] of await listing(m)) if (name.includes(s) && out.length < 40) out.push({ symbol: x, name });
  if (!zh && !(out.length && exact(out[0].symbol))) for (const x of twFirst((await searchSymbols(s).catch(() => null)) || [])) if (!out.some(o => o.symbol === x.symbol)) (exact(x.symbol) ? out.unshift.bind(out) : out.push.bind(out))({ symbol: x.symbol, name: nameOf(x.symbol, x) });
  return { found: out.slice(0, clamp(limit, 1, 20, 8)).map(o => ({ ...o, url: `${APP}#stock=${o.symbol}` })) };
}
// The one meant, and its quote: as a ticker when it's one that has a price, else by name.
async function meant(said) {
  const s = String(said || '').trim().toUpperCase();
  if (!s) throw say('Give a name or a ticker, e.g. 台積電, 2330, AAPL.');
  const read = async list => {
    const got = await fetchQuotes(list).catch(() => null);
    if (!got) throw say('Prices can’t be read just now; try again in a minute.');
    return list.map(x => got.get(x)).find(q => q?.price > 0);
  };
  const tries = /^\d{4,6}[A-Z]?$/.test(s) ? [`${s}.TW`, `${s}.TWO`] : SYMBOL.test(s) && (/[.^=-]/.test(s) || s.length <= 5) ? [s] : [];
  const q = tries.length ? await read(tries) : null;
  if (q) return q;
  const { found } = await find({ q: said, limit: 3 });
  const hit = found.length ? await read(found.map(f => f.symbol)) : null;
  if (!hit) throw say(`Nothing traded by “${said}” was found. Try its ticker (2330, AAPL, BTC-USD) or its full name.`);
  return hit;
}

// ---- A quote in words -----------------------------------------------------------------
const brief = q =>
  tidy({
    symbol: q.symbol,
    name: nameOf(q.symbol, q),
    price: r2(q.price, q.price < 10 ? 4 : 2),
    currency: q.currency,
    change: r2(q.change, Math.abs(q.price) < 10 ? 4 : 2),
    changePct: pct(q.pct),
    at: at(q.marketTime)
  });
const briefs = async symbols => {
  const got = await fetchQuotes(symbols).catch(() => null);
  if (!got) throw say('Prices can’t be read just now; try again in a minute.');
  return symbols.map(s => got.get(s)).filter(q => q?.price != null).map(brief);
};
let alerts = { at: 0, p: null };
const alertLists = () => {
  if (Date.now() - alerts.at > 30 * 60_000) alerts = { at: Date.now(), p: Promise.all([PUNISH_URL, NOTICE_URL].map(u => json(u, 30 * 60_000).catch(() => null))).then(([p, n]) => ({ punish: p && parseAlertList(p, 'punish'), notice: n && parseAlertList(n, 'notice') })) };
  return alerts.p;
};
// A long line of points → about `n` of them, the ends kept.
const thin = (points, n) => {
  if (points.length <= n) return points;
  const step = (points.length - 1) / (n - 1);
  return Array.from({ length: n }, (_, i) => points[Math.round(i * step)]);
};

// One thing in full: its price and day; what the company or fund is; its price over a range; dividends; filings.
//   show: any of facts, chart, dividends, filings (default facts and filings); range: 1d 5d 1mo 6mo ytd 1y 5y max.
async function stock({ q, show = [], range = '1mo' } = {}) {
  const want = new Set(show.length ? show : ['facts', 'filings']);
  if (!RANGES[range]) throw say(`range is one of ${Object.keys(RANGES).join(', ')}.`);
  const quote = await meant(q);
  const s = quote.symbol;
  const code = twCode(s);
  const [f, chart, divs, docs, lists2] = await Promise.all([
    want.has('facts') || want.has('dividends') ? fetchFundamentals(s).catch(() => null) : null,
    want.has('chart') ? fetchChart(s, range).catch(() => null) : null,
    want.has('dividends') ? fetchChart(s, '5y', { events: true }).catch(() => null) : null,
    want.has('filings') && code ? packJson(filingsPath(code), { ttl: 10 * 60_000, timeout: 12_000 }).catch(() => null) : null,
    code ? alertLists().catch(() => ({})) : {}
  ]);
  const flag = code ? alertOf(s, lists2) : null;
  const cur = f?.currency || quote.currency;
  const points = chart?.points || [];
  const [first, last] = [points[0]?.[1], points.at(-1)?.[1]];
  const paid = divs?.dividends || [];
  const year = Date.now() - 365 * 86_400_000;
  return tidy({
    ...brief(quote),
    market: quote.market,
    kind: quote.kind,
    high: r2(quote.dayHigh),
    low: r2(quote.dayLow),
    previousClose: r2(quote.prev),
    volume: quote.volume,
    yearHigh: r2(quote.high52),
    yearLow: r2(quote.low52),
    flagged: flag === 'punish' ? '處置股票 (trading restricted by the exchange)' : flag === 'notice' ? '注意股票 (watched by the exchange)' : null,
    facts: want.has('facts')
      ? f
        ? tidy({
            sector: f.sector, industry: f.industry, country: f.country, employees: f.employees, ceo: f.ceo, about: f.summary ? String(f.summary).slice(0, 600) : null, website: f.website,
            marketCap: f.marketCap ? `${cur} ${Math.round(f.marketCap).toLocaleString('en')}` : null,
            pe: r2(f.pe), forwardPe: r2(f.forwardPe), eps: r2(f.eps), priceToBook: r2(f.pb), dividendYield: pct(f.dividendYield), beta: r2(f.beta),
            profitMargin: pct(f.margin), returnOnEquity: pct(f.roe), revenueGrowth: pct(f.growth), change1y: pct(f.change52),
            years: f.yearly?.length ? f.yearly.map(y => ({ year: y.label, revenue: y.revenue, earnings: y.earnings })) : null,
            quarters: f.quarterly?.length ? f.quarterly.map(y => ({ quarter: y.label, revenue: y.revenue, earnings: y.earnings })) : null,
            amountsIn: f.yearly?.length ? f.reportCurrency : null,
            analysts: f.target?.mean ? tidy({ target: r2(f.target.mean), high: r2(f.target.high), low: r2(f.target.low), analysts: f.target.analysts, rating: f.target.rating }) : null,
            nextEarnings: day(f.earningsDate),
            fund: f.category || f.expenseRatio != null ? tidy({ company: f.family, type: f.category, yearlyCost: pct(f.expenseRatio), risk: f.risk, manager: f.manager, distribution: f.distribution, returns: tidy({ thisYear: pct(f.ytd), year1: pct(f.return1y), years3aYear: pct(f.return3y), years5aYear: pct(f.return5y) }) }) : null,
            holdings: f.holdings?.length ? f.holdings.map(h => `${h.name} ${pct(h.weight)}`) : null
          })
        : null
      : null,
    chart: want.has('chart')
      ? points.length > 1
        ? { range, change: pct(last / first - 1), high: r2(Math.max(...points.map(p => p[1]))), low: r2(Math.min(...points.map(p => p[1]))), prices: thin(points, 30).map(([t, v]) => [range === '1d' || range === '5d' ? at(t) : day(t), r2(v, v < 10 ? 4 : 2)]) }
        : null
      : null,
    dividends: want.has('dividends')
      ? tidy({
          nextExDate: f?.exDividendDate > Date.now() ? day(f.exDividendDate) : null,
          lastExDate: f?.exDividendDate && f.exDividendDate <= Date.now() ? day(f.exDividendDate) : null,
          paidIn12Months: r2(paid.filter(d => d.date > year).reduce((n, d) => n + d.amount, 0), 4) || null,
          yield: pct(f?.dividendYield),
          payouts: paid.slice(-12).reverse().map(d => ({ exDate: day(d.date), amount: r2(d.amount, 4) }))
        })
      : null,
    filings: docs ? filingsOf(docs, code).slice(0, 8).map(x => tidy({ at: String(x.at).slice(0, 16).replace('T', ' '), title: x.title, details: (x.rows || []).slice(0, 6).map(r => (Array.isArray(r) ? r.join('：') : r)) })) : null,
    unread: [...(want.has('facts') && !f ? ['facts'] : []), ...(want.has('chart') && !(points.length > 1) ? ['chart'] : []), ...(want.has('filings') && code && !docs ? ['filings'] : [])],
    url: `${APP}#stock=${s}`
  });
}

// Taiwan's public subscriptions (新股申購): open now, coming, drawn lately.
async function ipoList() {
  const got = await Promise.all(ipoUrls(Date.now()).map((u, i) => json(u, 30 * 60_000).then(parseIpoList, e => (i ? [] : Promise.reject(e))))).catch(() => null);
  if (!got) throw say('TWSE’s subscription list can’t be read just now.');
  return [...new Map(got.flat().map(s => [`${s.code}:${s.draw}`, s])).values()];
}
const ipoLine = (s, price) => tidy({ code: s.code, name: s.name, kind: s.kind, price: s.price, shares: s.qty, costs: Math.round(s.price * s.qty), apply: `${day(s.from)} – ${day(s.to)}`, draw: day(s.draw), listed: day(s.list), marketPrice: price ? r2(price) : null, gapPct: price ? pct(price / s.price - 1) : null, winRate: s.rate != null ? pct(s.rate) : null });

// The markets: overview (indexes, gold, FX, each country's day), movers, a list by product, ipos, watched (處置／注意), or find.
async function market({ what = 'overview', list = '', group = '', limit } = {}) {
  if (what === 'overview') {
    const symbols = [...new Set([...OVERVIEW, ...COUNTRIES.map(c => c.index)])];
    const rows = await briefs(symbols);
    return { markets: COUNTRIES.map(c => tidy({ market: `${c.zh} ${c.en}`, ...rows.find(r => r.symbol === c.index) })).filter(x => x.price != null), others: rows.filter(r => !COUNTRIES.some(c => c.index === r.symbol)), url: `${APP}#markets` };
  }
  if (what === 'movers') {
    const g = MOVER_GROUPS.includes(group) ? group : moverGroupNow();
    const quotes = await fetchQuotes(candidates()).catch(() => null);
    if (!quotes) throw say('Prices can’t be read just now; try again in a minute.');
    const n = clamp(limit, 1, 20, 8);
    return { group: g, among: 'the stocks, ETFs and coins Orbit Securities picks, not the whole market', up: movers(quotes, { up: true, n, group: g }).map(brief), down: movers(quotes, { up: false, n, group: g }).map(brief) };
  }
  if (what === 'list') {
    const words = String(list).trim().toLowerCase();
    const all = [...SUBS.values()];
    const sub = all.find(s => [s.id, s.zh, s.en.toLowerCase()].includes(words)) || (words && all.find(s => s.zh.includes(words) || s.en.toLowerCase().includes(words)));
    const cat = sub ? null : CATEGORIES.find(c => [c.id, c.zh, c.en.toLowerCase()].includes(words));
    if (!sub && !cat) throw say(`list is one of: ${all.map(s => `${s.id} ${s.zh}`).join(', ')}.`);
    const symbols = (sub ? subPicks(sub) : cat.items.map(i => i[0])).slice(0, clamp(limit, 1, 40, 20));
    if (!symbols.length) return { list: sub.zh, note: 'That list has no picks: search it by name.' };
    return { list: (sub || cat).zh, picks: await briefs(symbols) };
  }
  if (what === 'ipos') {
    const all = await ipoList();
    const now = Date.now();
    const open = all.filter(s => ipoOpen(s, now));
    const quotes = open.some(s => !s.ipo) ? await fetchQuotes(open.filter(s => !s.ipo).map(s => s.symbol)).catch(() => new Map()) : new Map();
    return tidy({ open: open.map(s => ipoLine(s, quotes.get(s.symbol)?.price)), coming: all.filter(s => s.from > now).map(s => ipoLine(s)), drawnLately: all.filter(s => s.draw < now && s.draw > now - 14 * 86_400_000).slice(-10).map(s => ipoLine(s)), note: open.length ? null : 'No subscription is open now.' });
  }
  if (what === 'watched') {
    const { punish, notice } = await alertLists();
    if (!punish && !notice) throw say('TWSE’s lists can’t be read just now.');
    const n = clamp(limit, 1, 60, 30);
    // (Shares before warrants: the lists are mostly warrants.)
    const rows = m => [...(m || new Map())].sort((a, b) => a[0].length - b[0].length || a[0].localeCompare(b[0])).slice(0, n).map(([code, x]) => tidy({ code, name: TW_NAMES[`${code}.TW`], why: x.why, until: x.until ? day(x.until - 1) : null }));
    return { 處置股票: rows(punish), 注意股票: rows(notice) };
  }
  throw say('what is one of: overview, movers, list, ipos, watched.');
}

export default { find, stock, market };
