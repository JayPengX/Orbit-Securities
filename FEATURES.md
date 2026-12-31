# Features kept

Every feature a person uses in this app, with the code that makes it.
`tests/features.test.mjs` fails if any mark below disappears, so a refactor cannot
drop a feature silently (2026-11-03, after the lost-features audit).
To remove a feature on purpose, delete its line here in the same commit and say why.

- 首頁: 總資產 first, the hero (its day under it), then 我的: what's held by value, then the stars, as rows (Jay 11-03 "Forget my rules"; 12-22 the hero) — `public/app.js`, `public/styles.css`: `worthHeroHtml`, `t('netWorth')`, `nvRow`, `nv-mine`, `sc-hero`
- On an iPad or a computer: each tab's sections in set columns, a stock opened beside the list with its row lit, the next one tapped in its place — `public/app.js`, `public/styles.css`: `function boardIn`, `beside: true`, `sx-board`
- A phone on its side: 市場's title and search in one row; a stock's chart beside its figures, 買進/賣出 always there — `public/styles.css`: `q-side`
- 首頁: every market a compact row with its index and its day — `public/app.js`, `public/styles.css`: `homeMarkets`, `sc-mkt`
- 首頁: 今日漲跌幅 (text tabs by market), 為你推薦 with why, IPO and events — `public/app.js`: `moverGroups`, `sc-tabs`, `sc-foryou`, `ipoHtml`, `eventRows`
- A symbol's sheet on the teal focus card, 漲停/跌停 on its fill — `public/app.js`: `sheetHeroHtml`, `bigCls: limitClass(q)`
- 市場: one product bar, options chain — `public/app.js`: `productBar`, `optChainHtml`
- 市場: the index of the market trading now as the hero, each list its market's; 外匯's opens 換匯 and the bank's board (Jay 12-22) — `public/app.js`: `marketHeroHtml`, `heroIndexOf`
- 換匯, a sheet: from 現金, a wallet, 市場 › 外匯, a rate on the board or an order's ticket (once the 資金 tab, folded into 資產 12-22) — `public/app.js`: `exchangeHtml`, `fx-open`, `fxTitle`
- 資產: 更多, 融資與理財 and 你的帳戶 as tiles, each with its live figure — `public/app.js`: `toolTiles`, `moneyToolsHtml`, `acctHtml`
- Each tab's line under its title: what's trading, what's held and the cash, the trades and the orders waiting — `public/app.js`: `navLines`, `pfLine`
- 開戶與交易資格 (real access rules, 當沖 risk notice) — `public/app.js`, `public/lib/access.mjs`, `public/lib/i18n.mjs`: `開戶與交易資格`, `daytrade`, `風險預告書`
- 融資 against shares bought — `public/app.js`: `融資`
- 現股／融資 on every Taiwan buy that can borrow, the way to open the credit account said when it isn't — `public/app.js`, `public/lib/preview.mjs`: `marginRateOffered`, `creditFirst`, `creditGoOpen`
- 資產 › 你的帳戶: 財富等級, 真相, weekly pay, 急難紓困 (資金 folded into 資產, Jay 12-22) — `public/app.js`: `ranksHtml`, `truthTitle`, `nextPayday`, `reliefSheetHtml`
- 統計 — `public/app.js`: `statsHtml`
- 用說的下單: an order typed in words in the search fills the ticket — `public/app.js`, `public/lib/sayorder.mjs`: `sayOrderRow`, `readOrder`
- 這筆交易: a sale that closed a holding opens its result and rows from your own numbers (best and worst close while held, the market alongside) — `public/app.js`: `openLesson`, `renderLesson`; `public/lib/lesson.mjs`: `lessonOf`
- 重大訊息白話: a Taiwan stock's sheet shows its filings of the week as rows, with the AI's one plain line on a tap of each filing's AI button (白話說明; never on opening the stock, Jay 11-14; shared work, never a person's points, so the tap stays open whatever a pass's AI, Jay 12-28) and the rows it rests on lit — `public/app.js`: `filingsHtml`, `loadFilings`, `tellFiling`; `public/lib/filings.mjs`: `filingsOf`, `rowsShown`
- Orders, monthly plans, dividends and margin done with the app closed, each told with what happened (Jay 12-30) — `public/app.js`, `public/lib/orders.mjs`: `brokerRound(account`, `planBuys(state.account`, `tellNote`, `stock-round.mjs`
- An AI app connected to the Pass is answered by Securities' own code: a name or ticker found, a stock in full (price, facts, chart, dividends, 重大訊息, 處置／注意), the markets, 今日漲跌幅, each list and 新股申購 — `ask.mjs`: `async function find(`, `async function stock(`, `async function market(`, `async function ipoList(`
