/* Whiteout Station medals. Every one unlocks a look that points can't buy, and none of them helps in a fight.
   life: counts across every night. night: must happen in a single night. n() is where you are, goal is where you need to be.
   left: what is still to go, for the closest-goal lines on the end screen. */
const NT = {}; // tonight's counts
const night = (k, n = 1) => { NT[k] = (NT[k] || 0) + n; }, nightMax = (k, v) => { NT[k] = Math.max(NT[k] || 0, v); };
function nightReset() { for (const k in NT) delete NT[k]; }
save.tally = save.tally || {}; save.medals = save.medals || {}; save.near = save.near || {};
if (save.tally.kills === undefined) save.tally.kills = save.kills || 0; if (save.tally.heads === undefined) save.tally.heads = save.heads || 0; // nights from before medals still count
const tl = k => save.tally[k] || 0, nt = k => NT[k] || 0, RACK8 = ['warden', 'coach', 'trapline', 'moosejaw', 'tinsmith', 'garrison', 'longhaul', 'kodiak'];
const MEDALS = [
  { id: 'first', set: 'Holding on', name: 'First Night', how: 'hold 3 waves in one night', goal: 3, n: () => save.best, left: ['wave', 'waves'] },
  { id: 'six', set: 'Holding on', name: 'Long Night', how: 'hold 6 waves in one night', goal: 6, n: () => save.best, left: ['wave', 'waves'] },
  { id: 'ten', set: 'Holding on', name: 'Dawn Patrol', how: 'hold 10 waves in one night', goal: 10, n: () => save.best, left: ['wave', 'waves'] },
  { id: 'fifteen', set: 'Holding on', name: 'Dead of Winter', how: 'hold 15 waves in one night', goal: 15, n: () => save.best, left: ['wave', 'waves'] },
  { id: 'regular', set: 'Holding on', name: 'Regular', how: 'play 10 nights', goal: 10, n: () => save.nights, left: ['night', 'nights'] },
  { id: 'fifty', set: 'Holding on', name: 'Snowed In', how: 'play 50 nights', goal: 50, n: () => save.nights, left: ['night', 'nights'] },
  { id: 'home', set: 'Holding on', name: 'Ride Home', how: 'reach the rescue chopper', goal: 1, n: () => save.rescued, left: ['rescue', 'rescues'] },
  { id: 'flyer', set: 'Holding on', name: 'Frequent Flyer', how: 'reach the rescue chopper 5 times', goal: 5, n: () => save.rescued, left: ['flight', 'flights'] },
  { id: 'duo', set: 'Holding on', name: 'Nobody Left Behind', how: 'beat the Operator together in splitscreen', goal: 1, n: () => tl('duo'), left: ['win together', 'wins together'] },
  { id: 'win', set: 'The Operator', name: 'Wrong Number, Buddy', how: 'beat the Operator', goal: 1, n: () => save.wins || 0, left: ['win', 'wins'] },
  { id: 'ears', set: 'The Operator', name: 'Sharp Eyes', how: 'crack all three of its weak spots from the chopper', goal: 1, n: () => tl('ears'), left: ['time', 'times'] },
  { id: 'lap1', set: 'The Operator', name: 'Overtime', how: 'finish a lap of Overtime', goal: 1, n: () => save.lap || 0, left: ['lap', 'laps'] },
  { id: 'lap3', set: 'The Operator', name: 'Double Shift', how: 'finish 3 laps of Overtime in one night', goal: 3, n: () => save.lap || 0, left: ['lap', 'laps'] },
  { id: 'lap5', set: 'The Operator', name: 'Infinity Circuit', how: 'finish 5 laps of Overtime in one night', goal: 5, n: () => save.lap || 0, left: ['lap', 'laps'] },
  { id: 'clean', set: 'Holding on', name: 'Untouched', how: 'hold wave 5 or later without taking a hit', goal: 1, n: () => tl('untouched'), left: ['clean wave', 'clean waves'] },
  { id: 'hand', set: 'Holding on', name: 'Old Hand', how: 'reach level 10', goal: 10, n: () => rank(save.xp).l, left: ['level', 'levels'] },
  { id: 'hundred', set: 'The Rimed', name: 'Hundred Down', how: 'shatter 100 Rimed', goal: 100, n: () => tl('kills'), left: ['Rimed', 'Rimed'] },
  { id: 'thousand', set: 'The Rimed', name: 'Thousand Down', how: 'shatter 1,000 Rimed', goal: 1000, n: () => tl('kills'), left: ['Rimed', 'Rimed'] },
  { id: 'fivek', set: 'The Rimed', name: 'The Thaw', how: 'shatter 5,000 Rimed', goal: 5000, n: () => tl('kills'), left: ['Rimed', 'Rimed'] },
  { id: 'heads', set: 'The Rimed', name: 'Clean Through', how: '250 headshot kills', goal: 250, n: () => tl('heads'), left: ['headshot kill', 'headshot kills'] },
  { id: 'eyes', set: 'The Rimed', name: 'Thousand-Yard Stare', how: '1,000 headshot kills', goal: 1000, n: () => tl('heads'), left: ['headshot kill', 'headshot kills'] },
  { id: 'legs', set: 'The Rimed', name: 'Legwork', how: 'break 100 legs', goal: 100, n: () => tl('legs'), left: ['leg', 'legs'] },
  { id: 'arms', set: 'The Rimed', name: 'Disarmed', how: 'break 100 arms', goal: 100, n: () => tl('arms'), left: ['arm', 'arms'] },
  { id: 'crawl', set: 'The Rimed', name: 'Low Blow', how: 'finish off 50 crawlers', goal: 50, n: () => tl('crawlers'), left: ['crawler', 'crawlers'] },
  { id: 'skitter', set: 'The Rimed', name: 'Pest Control', how: 'shatter 200 Skitters', goal: 200, n: () => tl('kind_skitter'), left: ['Skitter', 'Skitters'] },
  { id: 'bulwark', set: 'The Rimed', name: 'Plate Spinner', how: 'shatter 50 Bulwarks', goal: 50, n: () => tl('kind_bulwark'), left: ['Bulwark', 'Bulwarks'] },
  { id: 'caller', set: 'The Rimed', name: 'Wrong Number', how: 'bring down 5 Callers', goal: 5, n: () => tl('kind_caller'), left: ['Caller', 'Callers'] },
  { id: 'magpie', set: 'The Rimed', name: 'Finders Keepers', how: 'catch 3 Magpies', goal: 3, n: () => tl('kind_magpie'), left: ['Magpie', 'Magpies'] },
  { id: 'glass', set: 'The Rimed', name: 'Glass Jaw', how: 'shatter a Glazier while it winds up', goal: 1, n: () => tl('glass'), left: ['Glazier', 'Glaziers'] },
  { id: 'douse', set: 'The Rimed', name: 'Keep the Fire', how: 'shatter 25 Dousers', goal: 25, n: () => tl('kind_douser'), left: ['Douser', 'Dousers'] },
  { id: 'onegun', set: 'Guns', name: 'One Gun', how: 'hold 10 waves firing only the Warden', night: 1, goal: 10, n: () => NT.other ? 0 : nt('held'), left: ['wave', 'waves'] },
  { id: 'quick', set: 'Guns', name: 'Quick Study', how: '10 quickscope kills in one night', night: 1, goal: 10, n: () => nt('quick'), left: ['quickscope kill', 'quickscope kills'] },
  { id: 'line', set: 'Guns', name: 'Lined Up', how: 'shatter 3 Rimed with one round', night: 1, goal: 3, n: () => nt('line'), left: ['more in a line', 'more in a line'] },
  { id: 'buck', set: 'Guns', name: 'Buckshot Diet', how: '300 kills with the Coach or Moosejaw', goal: 300, n: () => tl('k_coach') + tl('k_moosejaw'), left: ['shotgun kill', 'shotgun kills'] },
  { id: 'axe', set: 'Guns', name: 'Hatchet Job', how: '10 hatchet kills in one night', night: 1, goal: 10, n: () => nt('k_hatchet'), left: ['hatchet kill', 'hatchet kills'] },
  { id: 'saw', set: 'Guns', name: 'Lumberjack', how: '50 kills with Old Growler in one night', night: 1, goal: 50, n: () => nt('k_growler'), left: ['chainsaw kill', 'chainsaw kills'] },
  { id: 'torch', set: 'Guns', name: 'Slow Burn', how: '50 kills with the Snowmelter in one night', night: 1, goal: 50, n: () => nt('k_melter'), left: ['torch kill', 'torch kills'] },
  { id: 'tuned', set: 'Guns', name: 'Master Gunsmith', how: 'tune 5 guns at the bench', goal: 5, n: () => tl('tuned'), left: ['gun to tune', 'guns to tune'] },
  { id: 'rack', set: 'Guns', name: 'Full Rack', how: '25 kills with each of 8 guns, the Kodiak included', goal: 8, n: () => RACK8.filter(k => tl('k_' + k) >= 25).length, left: ['gun', 'guns'] },
  { id: 'boards', set: 'The station', name: 'No Boards', how: 'hold 5 waves without nailing up a plank', night: 1, goal: 5, n: () => NT.noBoards || 0, left: ['wave', 'waves'] },
  { id: 'handy', set: 'The station', name: 'Handyman', how: 'nail up 250 planks', goal: 250, n: () => tl('planks'), left: ['plank', 'planks'] },
  { id: 'greedy', set: 'The station', name: 'Greedy', how: 'win a fourth listen on Dead Air', goal: 1, n: () => tl('fourth'), left: ['fourth listen', 'fourth listens'] },
  { id: 'bust', set: 'The station', name: 'Bad Reception', how: 'go bust on Dead Air 10 times', goal: 10, n: () => save.busts, left: ['bust', 'busts'] },
  { id: 'steam', set: 'The station', name: 'Steam Cleaned', how: 'shatter 5 Rimed with one blast of steam', night: 1, goal: 5, n: () => nt('steam'), left: ['more in one blast', 'more in one blast'] },
  { id: 'fed', set: 'The station', name: 'Well Fed', how: 'pick 5 rations in one night', night: 1, goal: 5, n: () => nt('fed'), left: ['ration', 'rations'] }
];
/* what each medal unlocks, read straight from the Locker so the two can never disagree */
const GIFT = {}; for (const k in LOCKER) for (const i in LOCKER[k].items) { const d = deed(LOCKER[k].items[i][1]); if (d) GIFT[d] = [k, i, LOCKER[k].items[i][0]]; }
const KINDS = { finish: 'gun finish', sleeve: 'parka', shatter: 'shatter', tracer: 'tracers', fire: 'furnace flame', charm: 'charm', title: 'title' }, giftOf = m => `${GIFT[m.id][2]} ${KINDS[GIFT[m.id][0]]}`;
const num = n => n.toLocaleString('en-CA'), medalsWon = () => MEDALS.filter(m => save.medals[m.id]).length;
const bestOf = m => Math.min(m.goal, m.night ? Math.max(save.near[m.id] || 0, m.n() || 0) : m.n() || 0), progress = m => m.goal === 1 ? '' : `${m.night ? 'Best so far' : 'So far'}: ${num(bestOf(m))} of ${num(m.goal)}.`;
const toasts = [], fresh = []; let toastT = 0;
/* hand out anything newly earned. quiet: no pop-up, for menus */
function medalCheck(quiet) {
  if (quiet) { toasts.length = 0; toastT = 0; $('toast').className = ''; } let got = false; for (const m of MEDALS) { if (m.night) { const v = m.n() || 0; if (v > (save.near[m.id] || 0)) save.near[m.id] = Math.min(v, m.goal); } if (save.medals[m.id] || (m.n() || 0) < m.goal) continue; save.medals[m.id] = Date.now(); const [k, i] = GIFT[m.id]; save.own[k + ':' + i] = 1; fresh.push(m); got = true; if (!quiet) toasts.push(m); }
  if (got) store(); return got;
}
let medalT = 0;
{ const raw = step; step = function (dt) { raw(dt); if (G.mode !== 'play') return; if ((medalT -= dt) <= 0) { medalT = 0.5; medalCheck(false); }
  if (toastT > 0) { if ((toastT -= dt) <= 0) $('toast').className = ''; } else if (toasts.length) { const m = toasts.shift(); toastT = 4.6; $('toast').innerHTML = `<i class="md on"></i><div><b>${m.name}</b><span>Unlocked: ${giftOf(m)}</span></div>`; $('toast').className = 'on'; Snd.answer(1); } }; }
{ const raw = waveStep; waveStep = function (dt) { const was = G.held; raw(dt); if (G.held !== was) { nightMax('held', G.held); if (!NT.planks) NT.noBoards = G.held; if (G.held >= 5 && !NT.hit) tally('untouched'); NT.hit = 0; } }; }
{ const raw = hurt; hurt = function (n, from) { NT.hit = 1; raw(n, from); }; }
{ const raw = takePerk; takePerk = function (k) { raw(k); nightMax('fed', Math.max(...live().map(p => p.perks.size))); }; }
{ const raw = nightReset; nightReset = function () { raw(); toasts.length = fresh.length = 0; toastT = 0; $('toast').className = ''; }; }
/* the end screen: medals from tonight, then the three goals you are nearest to */
function closest(n = 3) { return MEDALS.filter(m => !save.medals[m.id]).map(m => { const v = Math.min(m.goal, m.n() || 0); return { m, v, k: v / m.goal + (m.goal === 1 ? 0.02 : 0) }; }).sort((a, b) => b.k - a.k).slice(0, n); }
function goalsHtml() {
  $('ogot').innerHTML = fresh.length ? `<h3>${fresh.length === 1 ? 'New medal' : 'New medals'}</h3>` + fresh.map(m => `<div class="goal got"><i class="md on"></i><b>${m.name}</b><span>Unlocked: ${giftOf(m)}</span></div>`).join('') : '';
  const L = closest(); $('ogoal').innerHTML = L.length ? '<h3>Almost there</h3>' + L.map(({ m, v }) => { const q = m.goal - v; return `<div class="goal"><i class="md"></i><b>${m.goal === 1 ? m.name + ': ' + m.how : `${num(q)} ${m.left[q === 1 ? 0 : 1]} to go for ${m.name}`}</b><span>${m.night ? 'In one night. ' : ''}Unlocks: ${giftOf(m)}</span><u><s style="width:${Math.round(v / m.goal * 100)}%"></s></u></div>`; }).join('') : '';
}
function medalScreen() {
  medalCheck(true); $('mcount').textContent = `${medalsWon()} of ${MEDALS.length}`; const sets = [...new Set(MEDALS.map(m => m.set))];
  $('mlist').innerHTML = sets.map(s => { const L = MEDALS.filter(m => m.set === s); return `<h3>${s} <small>${L.filter(m => save.medals[m.id]).length} of ${L.length}</small></h3><div class="mgrid">${L.map(m => { const on = !!save.medals[m.id], v = bestOf(m); return `<div class="mcard ${on ? 'on' : ''}"><i class="md ${on ? 'on' : ''}"></i><b>${m.name}</b><span>${m.how[0].toUpperCase() + m.how.slice(1)}</span>${on ? '' : `<u><s style="width:${Math.round(v / m.goal * 100)}%"></s></u>`}<small>${on ? 'Earned' : m.goal === 1 ? 'Not yet' : `${num(v)} of ${num(m.goal)}${m.night ? ' at best' : ''}`} · ${giftOf(m)}</small></div>`; }).join('')}</div>`; }).join('');
  show('medals'); $('medals').scrollTop = 0;
}
