// Homestead Dynasty · main.js
// Main loop, title screen and start-up.
'use strict';
let last = performance.now(),
  running = false;
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000);
  last = t;
  if (G && running) {
    if (BM.on) buildPan(dt);
    else if (!paused && !LOAN_ASK && !ledgerOpen && !shopH && !DL.open) {
      const gdt = dt * G.speed;
      const before = Math.floor(G.day);
      G.day += gdt / DAY_SEC;
      for (let d = before + 1; d <= Math.floor(G.day); d++) dayTick();
      activePl().forEach(p => updatePlayer(p, readInput(p.idx), dt));
      updateAI(gdt);
      updateMech(gdt);
      updateButler(gdt);
      updateTransit();
    } else {
      activePl().forEach(p => readInput(p.idx));
    }
    render();
    updateTouchUI();
  }
  for (const k in pressed) delete pressed[k];
  requestAnimationFrame(frame);
}
function showTitle() {
  running = false;
  if (BM.on) closeBuild();
  if (DL.open) closeDealer();
  closeShop();
  $('title').classList.remove('hidden');
  $('topbar').classList.add('hidden');
  closeMenu(0);
  closeMenu(1);
  renderProfiles();
}
// ---- save profiles on the title screen ----
let PROF_DEL = null;
const ago = t => {
  const m = Math.round((Date.now() - t) / 60000);
  return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' days ago';
};
function renderProfiles() {
  migrateLegacySave();
  const list = profiles();
  $('profBox').classList.toggle('hidden', !list.length);
  $('profImport0wrap').classList.toggle('hidden', !!list.length);
  $('profList').innerHTML = list
    .map(
      p => `<div class="prof"><div class="prof-txt"><b>${esc(p.name)} family</b><span>Year ${p.year} · Gen ${p.gen} · ${fmt(p.money)} · ${p.homes || 1} homestead${(p.homes || 1) > 1 ? 's' : ''} · ${p.players === 2 ? '2 players' : '1 player'}</span><small>Saved ${ago(p.at)}</small></div>
      <div class="prof-act">${
        PROF_DEL === p.id
          ? `<button class="danger" data-p="del:${p.id}">Delete for good</button><button data-p="keep:${p.id}">Keep</button>`
          : `<button class="go" data-p="play:${p.id}">Continue</button><button data-p="exp:${p.id}" title="Download this farm as a file">Export</button><button data-p="ask:${p.id}" title="Delete this farm">✕</button>`
      }</div></div>`,
    )
    .join('');
}
// export shows the save as text to copy; import takes pasted text or a file
let PROF_DLG = null;
function profDialog(mode, id) {
  PROF_DLG = { mode, id };
  $('profDlg').classList.remove('hidden');
  $('profFileWrap').classList.toggle('hidden', mode !== 'imp');
  $('profDlgGo').textContent = mode === 'imp' ? 'Import' : 'Copy';
  $('profTxt').readOnly = mode !== 'imp';
  $('profTxt').value = mode === 'imp' ? '' : profileText(id);
  $('profDlgMsg').textContent =
    mode === 'imp'
      ? 'Paste a farm you exported (or choose its file), then Import. It becomes a new farm in your list.'
      : 'This is the whole farm as text. Copy it and keep it somewhere safe; Import it here, or in another browser, to bring the farm back.';
  if (mode === 'exp') $('profTxt').select();
  $('profTxt').focus();
}
function closeProfDialog() {
  PROF_DLG = null;
  $('profDlg').classList.add('hidden');
  $('profTxt').value = '';
}
$('title').addEventListener('click', e => {
  const b = e.target.closest('[data-p]');
  if (!b) return;
  const [a, id] = b.dataset.p.split(':');
  if (a === 'play') {
    if (load(id)) start();
    else toast('That save could not be loaded.', '#ff8a7a');
    return;
  }
  if (a === 'exp') return profDialog('exp', id);
  if (a === 'imp') return profDialog('imp');
  if (a === 'ask') PROF_DEL = id;
  else if (a === 'keep') PROF_DEL = null;
  else if (a === 'del') {
    deleteProfile(id);
    PROF_DEL = null;
  }
  renderProfiles();
});
$('profDlgClose').onclick = closeProfDialog;
$('profDlgGo').onclick = () => {
  if (!PROF_DLG) return;
  if (PROF_DLG.mode === 'exp') {
    $('profTxt').select();
    const done = () => ($('profDlgMsg').textContent = 'Copied. Paste it somewhere safe.');
    try {
      navigator.clipboard.writeText($('profTxt').value).then(done, () => ($('profDlgMsg').textContent = 'Select all the text and copy it (Ctrl+C).'));
    } catch (err) {
      $('profDlgMsg').textContent = 'Select all the text and copy it (Ctrl+C).';
    }
    return;
  }
  try {
    importProfile($('profTxt').value.trim());
    toast('Farm imported.');
    closeProfDialog();
    renderProfiles();
  } catch (err) {
    $('profDlgMsg').textContent = "That isn't a Homestead Dynasty save. Paste the whole text from Export.";
  }
};
$('profFile').addEventListener('change', e => {
  const f = e.target.files && e.target.files[0];
  if (f) f.text().then(t => ($('profTxt').value = t));
  e.target.value = '';
});
function start() {
  running = true;
  $('title').classList.add('hidden');
  $('topbar').classList.remove('hidden');
  $('tbSpeed').textContent = G.speed + '×';
}
$('b1p').onclick = () => {
  newGame(($('famName').value.trim() || 'Harlow').slice(0, 18), 1);
  save(true);
  start();
};
$('b2p').onclick = () => {
  newGame(($('famName').value.trim() || 'Harlow').slice(0, 18), 2);
  save(true);
  start();
};
$('dealer').addEventListener('click', dealerClick);
$('dlTo').onchange = e => (DL.to = +e.target.value);
$('buildbar').addEventListener('click', buildClick);
$('tbSpeed').onclick = cycleSpeed;
$('tbTags').onclick = toggleTags;
$('tbTags').classList.toggle('on', MAP_TAGS);
$('tbLedger').onclick = toggleLedger;
// Test hook for automated checks (harmless in play).
window.__hn = {
  queueLowboy,
  autoPlace,
  placeBuilding,
  openDealer,
  openBuild,
  refreshUsed,
  bottlenecks,
  get G() {
    return G;
  },
  updateMech,
  shipImpl,
  shipVeh,
  sellImpl,
  sellVeh,
  updateTransit,
  newGame,
  start,
  dayTick,
  updateAI,
  applyJob,
  yearTick,
  makeHeir,
  foundHomestead,
  aiPlan,
};
showTitle();
requestAnimationFrame(frame);
