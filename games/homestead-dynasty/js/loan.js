// Homestead Dynasty · loan.js
// The neighbour's seed loan. When the farm can't pay for seed and a seeder tries to plant, the
// game pauses and a sheisty neighbour offers to pay for every seed planted for one year, in
// return for half the farm's profit over that year (income minus running costs; machines, land,
// buildings and animals bought don't count against it). Decline and he asks again next season.
'use strict';
const LOAN = {
  days: 48, // one year
  cut: 0.5,
  retry: 12, // a season before he asks again after a no
  // money that isn't running the farm: buying or selling iron, land, buildings and stock
  skipOut: new Set(['machines', 'build', 'land', 'livestock', 'seed loan']),
  skipIn: new Set(['machine sales']),
  name: 'Dale Varga',
};
let LOAN_ASK = null; // the offer on screen right now: pauses the game
const loanOn = () => !!(G && G.loan && G.day < G.loan.until);
// called by applyJob('seed'): true when the neighbour pays for this seed
function loanSeed(cost) {
  if (!loanOn()) return false;
  G.loan.seeds += cost;
  return true;
}
// called when a seeder can't pay for seed
function loanOffer() {
  if (LOAN_ASK || G.loan || G.day < (G.loanNo || 0)) return;
  LOAN_ASK = { at: G.day };
  const m = Math.round(G.money);
  $('loanTxt').innerHTML = `<p>Your seeders stopped: the farm can't pay for seed (${fmt(m)} in the bank).</p>
  <p><b>${LOAN.name}</b> from the next concession leans on your gate. <i>"Tell you what, neighbour. I'll cover every seed you put in the ground for a year. All of it. You just give me half your profit at the end. After all your expenses, fair and square."</i></p>
  <ul><li>He pays for 100% of seed planted for 1 year (${LOAN.days} days).</li><li>At the end he takes <b>50% of your profit</b> for that year: everything earned minus wages, fuel, repairs, feed, upkeep and other running costs.</li><li>Buying machines, land, buildings or animals doesn't lower his cut. Selling machines doesn't raise it.</li><li>If the year loses money, he gets nothing.</li></ul>
  <p class="muted">Turn him down and he'll be back next season.</p>`;
  $('loanYes').textContent = 'Shake his hand (Y)';
  $('loanNo').classList.remove('hidden');
  $('loanDlg').classList.remove('hidden');
}
function loanAnswer(yes) {
  if (!LOAN_ASK) return;
  LOAN_ASK = null;
  $('loanDlg').classList.add('hidden');
  if (yes) {
    G.loan = { start: G.day, until: G.day + LOAN.days, seeds: 0, inc: 0, exp: 0 };
    toast(`${LOAN.name} is paying for your seed until Year ${Math.floor(G.loan.until / YEAR_DAYS) + 1}. Half your profit is his.`, '#ffd27a');
    G.hs.forEach(h => (h._plan = 0));
  } else {
    G.loanNo = G.day + LOAN.retry;
    toast(`You sent ${LOAN.name} packing. No seed money until the bank says so.`);
  }
}
// every dollar in or out while the loan runs (from flowLog)
function loanFlow(dir, cat, amt) {
  if (!loanOn()) return;
  if (dir === 'in' && !LOAN.skipIn.has(cat)) G.loan.inc += amt;
  if (dir === 'out' && !LOAN.skipOut.has(cat)) G.loan.exp += amt;
}
const loanProfit = () => (G.loan ? G.loan.inc - G.loan.exp : 0);
const loanDue = () => Math.max(0, Math.round(loanProfit() * LOAN.cut));
// end of the year: he collects
function loanDay() {
  if (!G.loan || G.day < G.loan.until) return;
  const L = G.loan,
    p = Math.round(L.inc - L.exp),
    due = Math.max(0, Math.round(p * LOAN.cut));
  G.loan = null;
  G.loanNo = G.day + LOAN.retry;
  G.loanLog = (G.loanLog || []).concat({ end: G.day, seeds: Math.round(L.seeds), profit: p, paid: due }).slice(-10);
  if (due > 0) {
    G.money -= due;
    spendLog(null, 'seed loan', due);
  }
  $('loanTxt').innerHTML = `<p><b>${LOAN.name}</b> is back at the gate with a notebook.</p>
  <dl class="kv"><dt>Seed he paid for</dt><dd>${fmt(L.seeds)}</dd><dt>Your income</dt><dd>${fmt(L.inc)}</dd><dt>Running costs</dt><dd>${fmt(L.exp)}</dd><dt>Profit</dt><dd>${fmt(p)}</dd><dt>His half</dt><dd><b>${fmt(due)}</b></dd></dl>
  <p>${due > 0 ? `He takes ${fmt(due)} out of the farm account. <i>"Pleasure doing business."</i>` : `<i>"A losing year? Figures."</i> He walks off with nothing, and you keep the seed.`}</p>`;
  LOAN_ASK = { done: true };
  $('loanYes').textContent = due > 0 ? 'Pay him' : 'Good riddance';
  $('loanNo').classList.add('hidden');
  $('loanDlg').classList.remove('hidden');
}
$('loanYes').onclick = () => {
  if (LOAN_ASK && LOAN_ASK.done) return loanClose();
  loanAnswer(true);
};
$('loanNo').onclick = () => loanAnswer(false);
function loanClose() {
  LOAN_ASK = null;
  $('loanDlg').classList.add('hidden');
}
// Y / N (or Enter / Esc) answer him from the keyboard, for either player
addEventListener(
  'keydown',
  e => {
    if (!LOAN_ASK) return;
    if (LOAN_ASK.done) {
      if (e.code === 'Enter' || e.code === 'Escape' || e.code === 'Space') loanClose();
    } else if (e.code === 'KeyY' || e.code === 'Enter') loanAnswer(true);
    else if (e.code === 'KeyN' || e.code === 'Escape') loanAnswer(false);
    else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  },
  true,
);
// top-bar badge while the loan runs
function loanBadge() {
  const b = $('tbLoan');
  if (!loanOn()) return b.classList.add('hidden');
  b.classList.remove('hidden');
  const d = Math.ceil(G.loan.until - G.day);
  b.textContent = `Seed loan · ${d}d · his cut ${fmt(loanDue())}`;
  b.title = `${LOAN.name} has paid ${fmt(G.loan.seeds)} of seed. Profit so far ${fmt(loanProfit())}; he takes half in ${d} days.`;
}
