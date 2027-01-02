<?php
declare(strict_types=1);
require __DIR__ . '/auth.php';
require __DIR__ . '/galaxy-access.php';
require __DIR__ . '/filter-options.php';
$hasaUser = hasaRequireUser();
$hasaCanAdmin = false;
try {
    $adminQuery = hasaPdo()->prepare('SELECT is_user_admin FROM hasa_users WHERE id = ?');
    $adminQuery->execute([(int)$hasaUser['id']]); $hasaCanAdmin = (bool)$adminQuery->fetchColumn();
} catch (PDOException $e) { /* Seite bleibt vor useradmin-Migration lesbar. */ }
$hasaRound = hasaRound($_GET['round'] ?? null);
$hasaGalaxies = hasaGalaxyCatalog(hasaPdo(), $hasaUser, $hasaRound);
$hasaFilters = hasaFilterOptions(hasaPdo(), $hasaUser, $hasaRound);
// HASA Webansicht 1.2.0-web.14 – eindeutige Planeten und dauerhaft sichtbare Navigation.
$hasaNonce = base64_encode(random_bytes(18));
header('Content-Type: text/html; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
header("Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-$hasaNonce'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
?>
<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>HASA – Galaxiedatenbank</title>
<style>
  :root { color-scheme: dark; font: 18px/1.45 system-ui,sans-serif; background:#111827; color:#f3f4f6; }
  [hidden] { display:none !important; }
  * { box-sizing:border-box; } body { margin:0 auto; max-width:1920px; padding:1rem 1rem 7rem; }
  h1 { margin:0; font-size:1.5rem; } h2 { margin:0 0 .4rem; font-size:1.15rem; }
  p { margin:.4rem 0 .8rem; } form { padding:.8rem; background:#1f2937; border-radius:.6rem; }
  .filters,.toolbar { display:flex; flex-wrap:wrap; gap:.6rem; align-items:end; }
  label { display:grid; gap:.2rem; } input,select,button { font:inherit; padding:.45rem; border:1px solid #64748b; border-radius:.35rem; }
  input,select { width:9rem; background:#172033; color:#f3f4f6; } select[name=type] { width:18rem; max-width:100%; } select[name=galaxy] { width:18rem; max-width:100%; } input[name=q] { width:min(24rem,100%); }
  .system-field { display:grid; gap:.2rem; }
  .system-control { display:flex; width:13rem; max-width:100%; align-items:stretch; }
  .system-control input { width:6rem; min-width:0; flex:1; text-align:center; border-radius:0; appearance:textfield; -moz-appearance:textfield; font-weight:700; }
  .system-control input::-webkit-inner-spin-button,.system-control input::-webkit-outer-spin-button { -webkit-appearance:none; margin:0; }
  .system-control button { flex:0 0 2.6rem; padding:.45rem .3rem; background:#263249; color:#f87171; }
  .system-control button:first-child { border-radius:.35rem 0 0 .35rem; border-right:0; }
  .system-control button:last-child { border-radius:0 .35rem .35rem 0; border-left:0; }
  button { background:#2563eb; color:white; cursor:pointer; } a { color:#bfdbfe; } button:disabled { opacity:.5; cursor:default; }
  button:focus-visible,input:focus-visible,select:focus-visible,summary:focus-visible,.scroll:focus-visible { outline:3px solid #facc15; outline-offset:2px; }
  details.filters-more { margin-top:.6rem; } summary { cursor:pointer; color:#bfdbfe; } .filters-more .filters { padding-top:.6rem; }
  #status { margin:.7rem 0; min-height:1.4rem; } article { background:#1f2937; padding:.8rem; border-radius:.6rem; margin:.8rem 0; }
  .system-grid { display:grid; grid-template-columns:minmax(0,1fr); gap:.45rem; }
  .system-summary { display:flex; flex-wrap:wrap; align-items:center; gap:.2rem .8rem; border-left:4px solid #64748b; padding:.35rem .6rem; }
  .system-summary h2 { margin:0; font-size:.8rem; font-weight:500; }
  .system-summary strong { font-size:.95rem; font-weight:600; }
  .system-summary p { margin:0; font-size:.75rem; }
  .current .system-summary { border-color:#facc15; background:#263249; }
  .coordinate { font-size:1.15rem; font-weight:700; }
  .scroll { overflow-x:auto; scrollbar-color:#60a5fa #111827; scrollbar-width:auto; padding-bottom:.4rem; }
  table { border-collapse:separate; border-spacing:0; width:100%; }
  th,td { padding:.35rem .55rem; border-bottom:1px solid #475569; text-align:left; }
  .comparison { --label-width:128px; --planet-width:86px; table-layout:fixed; width:calc(var(--label-width) + var(--planet-count,0) * var(--planet-width)); min-width:calc(var(--label-width) + var(--planet-count,0) * var(--planet-width)); font:14px/1.25 "Arial Narrow","Liberation Sans Narrow",Arial,sans-serif; }
  .comparison th,.comparison td { padding:5px 4px; overflow-wrap:anywhere; vertical-align:top; font-weight:400; }
  .comparison th:first-child { position:sticky; left:0; background:#1f2937; z-index:1; width:var(--label-width); color:#bfdbfe; font-weight:500; }
  .comparison thead th { background:#172033; } .comparison thead th:first-child { z-index:2; }
  .planet-heading { display:grid; grid-template-columns:minmax(0,1fr) max-content minmax(0,1fr); align-items:center; min-height:24px; }
  .planet-orbit { grid-area:1 / 1; font-size:16px; font-weight:700; }
  .planet-name { display:block; margin-top:2px; }
  .comparison .date-row td { white-space:pre-line; font-size:12.5px; color:#cbd5e1; }
  .comparison .resource-row td { font-weight:600; font-variant-numeric:tabular-nums; }
  .scan { grid-area:1 / 2; background:#facc15; color:#111827; font:12px/1.3 Arial,sans-serif; padding:2px 3px; min-width:26px; min-height:24px; }
  .report { margin:.6rem 0; padding:.7rem; background:#111827; border-radius:.4rem; }
  .report label { display:flex; align-items:center; gap:.6rem; flex-wrap:wrap; font-weight:600; }
  input[type=checkbox] { width:1.2rem; height:1.2rem; accent-color:#60a5fa; }
  .muted { color:#cbd5e1; font-size:.85rem; } .average { padding:.7rem; border:1px solid #60a5fa; border-radius:.4rem; margin:.6rem 0; }
  .report-pane { margin-top:.6rem; } #pages { display:flex; gap:.6rem; align-items:center; justify-content:center; position:fixed; bottom:0; left:0; right:0; z-index:10; padding:.7rem; background:#172033; border-top:1px solid #64748b; box-shadow:0 -3px 12px #0006; }
  @media(max-width:700px) { .comparison { --label-width:112px; } body { padding:.5rem .5rem 7rem; } }
  /* Eigenständige HASA-Gestaltung: ruhiger Graphitton, warme Akzentfarbe, dichte Zeilen. */
  :root { font:15px/1.4 system-ui,sans-serif; background:#20211e; color:#f1eee5; color-scheme:dark; }
  body { max-width:none; padding:16px 20px 24px; }
  h1 { font-size:1.55rem; font-weight:650; letter-spacing:-.03em; }
  a,summary { color:#e8c984; }
  .muted { color:#c1bdb1; }
  .page-head { display:flex; flex-wrap:wrap; align-items:flex-start; justify-content:space-between; gap:4px 18px; border-bottom:1px solid #525249; padding-bottom:12px; margin-bottom:16px; }
  .page-head p { margin:3px 0 0; }
  .main-tabs { display:flex; flex-wrap:wrap; align-items:center; gap:4px 8px; border-bottom:1px solid #525249; margin:-5px 0 15px; }
  .main-tabs button { border:0; border-bottom:3px solid transparent; border-radius:5px 5px 0 0; background:transparent; color:#e4e0d4; padding:9px 15px 8px; font-size:15px; }
  .main-tabs button[aria-pressed=true] { border-bottom-color:#d8b86f; background:#39372b; color:#f6d991; font-weight:650; }
  .main-tabs .planned { color:#b6b1a2; font-size:.9rem; padding:8px 13px; }
  .main-tabs button:hover:not(:disabled) { background:#444338; }
  .workspace { display:grid; grid-template-columns:minmax(210px,250px) minmax(0,1fr); align-items:start; gap:16px; }
  form { background:#2b2c28; border:1px solid #4f5047; border-radius:8px; padding:13px; }
  .search-title { font-size:1rem; font-weight:650; margin:0 0 10px; }
  .filters { display:grid; grid-template-columns:minmax(0,1fr); gap:8px; align-items:stretch; }
  label,.system-field { gap:3px; font-size:.87rem; color:#ddd8cb; }
  input,select,button { border:1px solid #66665c; border-radius:5px; padding:5px 8px; font:inherit; }
  input,select,select[name=galaxy],select[name=type],input[name=q] { width:100%; min-width:0; max-width:100%; background:#1e201d; color:#f1eee5; min-height:32px; }
  .system-control { width:100%; }
  .system-control input { min-width:0; }
  .system-control button { flex-basis:32px; padding:5px 3px; background:#37382f; color:#e6c77e; }
  button { background:#3a3b33; color:#f1eee5; }
  button:hover:not(:disabled) { background:#505044; }
  button.primary { background:#d8b86f; border-color:#d8b86f; color:#24251f; font-weight:650; }
  button.primary:hover:not(:disabled) { background:#f1d595; }
  .filter-actions { display:grid; gap:7px; margin-top:12px; }
  .data-area { min-width:0; }
  .list-tools { display:flex; align-items:center; flex-wrap:wrap; gap:8px; justify-content:space-between; margin-bottom:8px; }
  .view-switch { display:flex; gap:4px; }
  .view-switch button[aria-pressed=true] { border-color:#dbba74; color:#f6d991; background:#3f3b2b; }
  #status { margin:0; font-size:.92rem; color:#ddd7c8; }
  .planet-table-wrap { overflow:auto; border:1px solid #4f5047; border-radius:7px; }
  .planet-list { width:100%; min-width:790px; border-collapse:collapse; font:14px/1.35 system-ui,sans-serif; }
  .planet-list th { background:#34352d; color:#e7c98a; white-space:nowrap; padding:0; }
  .planet-list th:last-child { padding:7px 9px; }
  .planet-list th button { background:transparent; color:inherit; border:0; padding:8px 9px; text-align:left; width:100%; font-size:inherit; font-weight:650; }
  .planet-list td { padding:6px 9px; border-bottom:1px solid #414238; vertical-align:middle; }
  .planet-list .planet-row:nth-child(even) { background:#282924; }
  .planet-list .planet-row:hover { background:#34352b; }
  .planet-list .planet-row.current-planet td:first-child { box-shadow:inset 3px 0 #e7c98a; }
  .planet-list .pos,.planet-list .updated { white-space:nowrap; font-variant-numeric:tabular-nums; }
  .planet-list .type { font-weight:650; white-space:nowrap; color:#e9d29d; }
  .planet-list .report-count { font-size:.85rem; padding:3px 7px; color:#f0d998; min-width:42px; }
  .planet-list .detail-row td { padding:10px 12px; background:#292b26; }
  .planet-list .detail-row .report { background:#20211e; }
  .report-pane,.report,.average { border-color:#786640; background:#242620; }
  .system-grid .comparison th,.system-grid .comparison td { border-color:#4f5047; }
  article,.comparison th:first-child { background:#2b2c28; color:#f1eee5; }
  .comparison thead th { background:#34352d; }
  .current .system-summary { background:#39372b; border-color:#d8b86f; }
  .scroll { scrollbar-color:#a28b55 #20211e; }
  #pages { position:static; background:transparent; border:0; box-shadow:none; padding:10px 0; justify-content:flex-end; }
  @media(max-width:900px) { body{padding:10px} .workspace { grid-template-columns:minmax(0,1fr); } .filters { grid-template-columns:repeat(2,minmax(0,1fr)); } .filter-actions { grid-template-columns:repeat(2,minmax(0,1fr)); } }
  @media(max-width:480px) { .filters { grid-template-columns:1fr; } .page-head{display:block} }
</style>
</head>
<body>
<header class="page-head"><div><h1>HASA – Galaxiedatenbank</h1>
<p class="muted"><?= hasaAuthEscape($hasaUser['player_name']) ?><?php if ($hasaCanAdmin): ?> · <a href="user-admin.php">Benutzerverwaltung</a><?php endif; ?> · <a href="settings.php?round=<?= $hasaRound ?>">Meine Datenfreigaben</a> · <a href="password-change.php">Passwort ändern</a> · <a href="logout.php">Abmelden</a></p>
<p class="muted">Spielrunde <?= $hasaRound ?> · Nur freigegebene Galaxiedaten dieser Runde</p></div></header>
<nav class="main-tabs" aria-label="Galaxiedatenbank">
  <button id="view-planets" type="button" aria-pressed="true">Planetensuche</button>
  <button id="view-reports" type="button" aria-pressed="false">Prospektionsberichte</button>
  <button id="view-systems" type="button" aria-pressed="false">Systemvergleich</button>
  <span class="planned" title="Noch nicht implementiert">Claims · folgt</span>
</nav>
<div class="workspace"><aside><form id="search"><h2 class="search-title">Planeten suchen</h2>
  <input name="round" type="hidden" value="<?= $hasaRound ?>">
  <div class="filters">
    <label>Galaxie <select name="galaxy"><option value="">Alle sichtbaren</option>
      <?php foreach ($hasaGalaxies as $galaxy): ?>
      <option value="<?= (int)$galaxy['galaxy'] ?>"><?= hasaAuthEscape(hasaGalaxyLabel((int)$galaxy['galaxy'], $galaxy['name'])) ?></option>
      <?php endforeach; ?>
    </select></label>
    <div class="system-field"><label for="system-number">System</label><div class="system-control" role="group" aria-label="Systemnavigation">
      <button id="system-back" type="button" aria-label="Vorheriges System" title="Vorheriges System">◀</button>
      <input id="system-number" name="system" type="number" min="0" max="999" placeholder="Alle" title="Leer: alle Systeme; 0–999: bestimmtes System" step="1" inputmode="numeric" aria-label="Systemnummer">
      <button id="system-forward" type="button" aria-label="Nächstes System" title="Nächstes System">▶</button>
    </div></div>
    <label>Suchbegriff <input name="q" type="search" maxlength="160" placeholder="Name, Spieler, Allianz, Typ …"></label>

    <label>Spieler <input name="player" maxlength="120"></label>
    <label>Allianz <select name="alliance"><option value="">Alle</option>
      <?php foreach ($hasaFilters['alliances'] as $alliance): ?>
      <option value="<?= hasaAuthEscape($alliance) ?>"><?= hasaAuthEscape($alliance) ?></option>
      <?php endforeach; ?>
    </select></label>
    <label>Umlaufbahn <select name="orbit"><option value="">Alle</option>
      <?php for ($orbit = 1; $orbit <= 14; $orbit++): ?>
      <option value="<?= $orbit ?>"><?= $orbit ?></option>
      <?php endfor; ?>
    </select></label>
    <label>Planetenname <input name="name" maxlength="160"></label>
    <label>Planetentyp <select name="type"><option value="">Alle</option>
      <?php foreach ($hasaFilters['types'] as $code => $name): ?>
      <option value="<?= hasaAuthEscape((string)$code) ?>"><?= hasaAuthEscape($name === (string)$code ? (string)$code : $name . ' (' . $code . ')') ?></option>
      <?php endforeach; ?>
    </select></label>
    <label>Status <input name="status" maxlength="80"></label>
  </div>
  <div class="filter-actions"><button class="primary" type="submit">Suchen</button><button id="clear" type="button">Filter zurücksetzen</button><button id="position" type="button" disabled>Letzten Standort anzeigen</button></div>
</form></aside>
<section class="data-area" aria-label="Suchergebnisse">
<div class="list-tools"><div id="status" role="status" aria-live="polite"></div></div>
<main id="results"></main>
<nav id="pages" aria-label="Suchergebnisse" hidden><button id="previous" type="button">Zurück</button><span id="page-info"></span><button id="next" type="button">Weiter</button></nav>
</section></div>
<script nonce="<?= hasaAuthEscape($hasaNonce) ?>">
(() => {
  'use strict';
  const form = document.querySelector('#search');
  const status = document.querySelector('#status');
  const results = document.querySelector('#results');
  const columns = ['Bahn', 'Name', 'Typ', 'Spieler', 'Allianz', 'Status', 'Beobachtet (UTC)'];
  const fields = ['orbit', 'name', 'type', 'ruler', 'alliance', 'status', 'last_observed_at'];
  const number = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 3 });
  let searchController;
  let offset = 0;
  let pageLimit = 50;
  let view = 'planets', sort = 'position', sortDir = 'asc';
  let activeParams = new URLSearchParams();
  let position = null;
  const filterNames = ['galaxy','system','q','player','alliance','orbit','name','type','status'];
  const positionButton = document.querySelector('#position');
  const activeRound = String(<?= $hasaRound ?>);
  const pages = document.querySelector('#pages');
  function validPosition(galaxy, system) {
    return /^\d+$/.test(String(galaxy)) && /^\d+$/.test(String(system)) && Number(galaxy) >= 1 && Number(galaxy) <= 255 && Number(system) <= 999;
  }
  function rememberPosition(galaxy, system) {
    if (!validPosition(galaxy, system)) return;
    position = { galaxy: String(Number(galaxy)), system: String(Number(system)) };
    positionButton.disabled = false;
    try { localStorage.setItem('hasa_web_position_v1', JSON.stringify(position)); } catch (_) {}
  }
  function clearFilters() { for (const name of filterNames) form.elements[name].value = ''; }
  positionButton.addEventListener('click', () => {
    if (!position) return;
    clearFilters();
    form.elements.galaxy.value = position.galaxy;
    form.elements.system.value = position.system;
    form.requestSubmit();
  });
  const systemInput = form.elements.system;
  const systemBack = document.querySelector('#system-back');
  const systemForward = document.querySelector('#system-forward');
  let systemTimer = null;
  let lastSystemSearch = null;
  function systemSearchKey() { return form.elements.galaxy.value + ':' + systemInput.value; }
  function updateSystemButtons() {
    const value = systemInput.value.trim();
    const invalid = !systemInput.validity.valid;
    systemBack.disabled = invalid;
    systemForward.disabled = invalid;
  }
  function searchChangedSystem() {
    clearTimeout(systemTimer);
    updateSystemButtons();
    if (systemInput.validity.valid && systemSearchKey() !== lastSystemSearch) form.requestSubmit();
  }
  for (const [button, step] of [[systemBack,-1],[systemForward,1]]) button.addEventListener('click', () => {
    if (!systemInput.validity.valid) return;
    const next = ((systemInput.value === '' ? 0 : Number(systemInput.value)) + step + 1000) % 1000;
    systemInput.value = String(next);
    searchChangedSystem();
  });
  // A name search must not silently retain the last visited system.
  function clearSystemFilter() {
    clearTimeout(systemTimer);
    systemInput.value = '';
    updateSystemButtons();
  }
  for (const name of ['q','name','player']) form.elements[name].addEventListener('input', clearSystemFilter);
  document.querySelector('#clear').addEventListener('click', () => { clearFilters(); form.requestSubmit(); });
  systemInput.addEventListener('input', () => {
    clearTimeout(systemTimer); updateSystemButtons();
    systemTimer = setTimeout(searchChangedSystem, 400);
  });
  systemInput.addEventListener('change', searchChangedSystem);
  document.querySelector('#previous').addEventListener('click', () => { offset = Math.max(0, offset - pageLimit); loadResults(); });
  document.querySelector('#next').addEventListener('click', () => { offset += pageLimit; loadResults(); });
  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  const listColumns = [['type','Typ'],['position','Position'],['name','Planetenname'],['player','Spieler'],['alliance','Allianz'],['status','Status'],['updated','Aktualisiert']];
  function formatObserved(value) {
    if (!value) return '–';
    const match = /^(\d{4})-(\d{2})-(\d{2})(?:[ T].*)?$/.exec(String(value));
    return match ? match[3]+'.'+match[2]+'.'+match[1] : String(value);
  }
  function selectView(next) {
    if (view === next) return;
    view = next; offset = 0;
    document.querySelector('#view-planets').setAttribute('aria-pressed', String(view==='planets'));
    document.querySelector('#view-reports').setAttribute('aria-pressed', String(view==='reports'));
    document.querySelector('#view-systems').setAttribute('aria-pressed', String(view==='systems'));
    loadResults();
  }
  document.querySelector('#view-planets').addEventListener('click', () => selectView('planets'));
  document.querySelector('#view-reports').addEventListener('click', () => selectView('reports'));
  document.querySelector('#view-systems').addEventListener('click', () => selectView('systems'));
  function renderPlanetList(rows) {
    const wrap=element('div',undefined,'planet-table-wrap'); wrap.tabIndex=0;
    wrap.setAttribute('role','region');wrap.setAttribute('aria-label','Gefundene Planeten');
    const table=element('table',undefined,'planet-list'),head=table.createTHead().insertRow();
    for(const [key,label] of listColumns){
      const th=element('th');th.scope='col';
      if(sort===key)th.setAttribute('aria-sort',sortDir==='asc'?'ascending':'descending');
      const b=element('button',label+(sort===key?(sortDir==='asc'?' ↑':' ↓'):''));b.type='button';
      b.addEventListener('click',()=>{sortDir=sort===key&&sortDir==='asc'?'desc':'asc';sort=key;offset=0;loadResults();});
      th.append(b);head.append(th);
    }
    const reportHead=element('th','Sonden');reportHead.scope='col';head.append(reportHead);
    const body=table.createTBody(); let open=null;
    for(const p of rows){
      const row=body.insertRow();row.className='planet-row';
      if(position&&String(p.galaxy)===position.galaxy&&String(p.system)===position.system)row.classList.add('current-planet');
      const pos=p.galaxy+':'+p.system+':'+p.orbit;
      const vals=[p.type,pos,p.name,p.ruler,p.alliance,p.status,formatObserved(p.last_observed_at)];
      vals.forEach((value,i)=>{
        const cell=row.insertCell();cell.textContent=value||'–';
        if(i===0)cell.className='type';
        if(i===1){cell.className='pos';cell.title=[p.system_name,p.data_owner?'Erfasst von '+p.data_owner:''].filter(Boolean).join(' · ');}
        if(i===6){cell.className='updated';if(p.last_observed_at)cell.title=p.last_observed_at+' UTC';}
      });
      const reportCell=row.insertCell();
      if(Number(p.report_count)>0){
        const b=element('button','★ '+p.report_count,'report-count');b.type='button';
        b.setAttribute('aria-expanded','false');b.setAttribute('aria-label','Sondenberichte für '+pos+' öffnen');
        reportCell.append(b);let detailRow=null,loaded=false,loading=false;
        b.addEventListener('click',async()=>{
          if(open&&open.button===b){open.row.hidden=true;b.setAttribute('aria-expanded','false');open=null;return;}
          if(open){open.row.hidden=true;open.button.setAttribute('aria-expanded','false');}
          if(!detailRow){
            detailRow=element('tr',undefined,'detail-row');const td=detailRow.insertCell();td.colSpan=8;
            row.after(detailRow);td.append(element('h2','Sondenberichte · '+pos+' · '+(p.name||'Unbenannt')),element('div',undefined,'report-content'));
          }
          detailRow.hidden=false;b.setAttribute('aria-expanded','true');open={row:detailRow,button:b};
          if(!loaded&&!loading){
            loading=true;const detail=detailRow.querySelector('.report-content');await showReports(detail,p,p);loaded=!!detail.querySelector('.report');loading=false;
          }
        });
      }else reportCell.textContent='–';
    }
    wrap.append(table);return wrap;
  }
  function probeLabel(report, fallback = 'Typ unbekannt') {
    const code = String(report.probe_type_code || '').trim();
    const name = String(report.probe_type_name || '').trim();
    if (code.toUpperCase() === 'PRDR' || (!code && /^Prospekt(?:ion|ierung)ssonden?$/i.test(name))) return 'PRDR';
    return name || code || fallback;
  }
  function metricsTable(values) {
    const table = element('table');
    const head = table.createTHead().insertRow();
    for (const label of ['Merkmal', 'Schätzwert (%)', 'Messungen']) head.append(element('th', label));
    const body = table.createTBody();
    for (const metric of values) {
      const row = body.insertRow();
      row.insertCell().textContent = metric.metric_name;
      row.insertCell().textContent = number.format(Number(metric.value_percent));
      row.insertCell().textContent = metric.count ?? '1';
    }
    return table;
  }
  async function showReports(container, item, planet) {
    container.textContent = 'Lade Sondenberichte …';
    try {
      const params = new URLSearchParams({ round: activeRound, galaxy: item.galaxy, system: item.system, orbit: planet.orbit });
      const response = await fetch('prospection-read.php?' + params, { credentials: 'same-origin' });
      if (response.status === 401) { location.assign('login.php'); return; }
      const payload = await response.json();
      if (response.status === 403 && payload.error === 'password_change_required') { location.assign('password-change.php'); return; }
      if (!response.ok || !payload.ok || !Array.isArray(payload.data)) throw new Error('read_failed');
      container.replaceChildren();
      const reports = payload.data;
      if (!reports.length) { container.textContent = 'Noch keine Sondenberichte vorhanden.'; return; }
      const average = element('div', undefined, 'average');
      const selected = new Set();
      function updateAverage() {
        average.replaceChildren();
        const chosen = [...selected].map(index => reports[index]);
        if (!chosen.length) { average.textContent = 'Berichte für einen Mittelwert auswählen.'; return; }
        const types = new Set(chosen.map(r => r.probe_type_code || r.probe_type_name || 'unbekannt'));
        if (types.size > 1) { average.textContent = 'Für einen Mittelwert bitte denselben Sondentyp auswählen.'; return; }
        const known = chosen.filter(r => r.probe_count !== null && r.probe_count !== undefined);
        const sum = known.reduce((total, r) => total + Number(r.probe_count), 0);
        const times = chosen.map(r => r.observed_at).sort();
        average.append(element('strong', `Mittelwerte · ${chosen.length} Messungen · ${number.format(sum)} Sonden${known.length < chosen.length ? ' bekannt (Summe unvollständig)' : ' insgesamt'}`));
        average.append(element('p', `${times[0]} bis ${times[times.length - 1]} UTC · Arithmetische Mittelwerte je Merkmal, ohne Zerfallskorrektur`, 'muted'));
        const totals = new Map();
        for (const report of chosen) {
          for (const metric of report.measurements || []) {
            const current = totals.get(metric.metric_name) || { sum: 0, count: 0 };
            current.sum += Number(metric.value_percent); current.count++;
            totals.set(metric.metric_name, current);
          }
        }
        const values = [...totals].sort(([a], [b]) => a.localeCompare(b, 'de')).map(([name, value]) => ({ metric_name: name, value_percent: value.sum / value.count, count: value.count }));
        average.append(metricsTable(values));
      }
      container.append(average);
      updateAverage();
      if (Number(planet.report_count) > reports.length) container.append(element('p', `Die neuesten ${reports.length} von ${planet.report_count} Berichten werden angezeigt.`, 'muted'));
      reports.forEach((report, index) => {
        const card = element('section', undefined, 'report');
        const label = element('label');
        const checkbox = element('input'); checkbox.type = 'checkbox';
        checkbox.addEventListener('change', () => { checkbox.checked ? selected.add(index) : selected.delete(index); updateAverage(); });
        label.append(checkbox, element('span', `${report.observed_at} UTC · ${report.probe_count ?? '?'} ${probeLabel(report, 'Sonden')}`));
        card.append(label, metricsTable(report.measurements || []));
        container.append(card);
      });
    } catch (_) { container.textContent = 'Die Sondenberichte konnten nicht geladen werden. Bitte schließen und erneut öffnen.'; }
  }

  function isStandardPlanetName(item, planet) {
    const orbit = Number(planet.orbit);
    if (!item.system_name || !Number.isInteger(orbit) || orbit < 1 || orbit > 65535) return false;
    let remaining = orbit, roman = '';
    for (const [value, numeral] of [[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']]) {
      while (remaining >= value) { roman += numeral; remaining -= value; }
    }
    // Horizon uses both "System XI" and "SystemXI". Preserve other names.
    const name = String(planet.name || '').trim();
    const system = String(item.system_name).trim();
    return name === system + roman || name === system + ' ' + roman;
  }

  function renderSystem(item) {
    const card = element('article');
    const isCurrent = position && String(item.galaxy) === position.galaxy && String(item.system) === position.system;
    if (isCurrent) card.className = 'current';
    const grid = element('div', undefined, 'system-grid');
    const summary = element('aside', undefined, 'system-summary');
    summary.append(element('h2', isCurrent ? 'Aktuelles / letztes System' : 'System'));
    summary.append(element('div', `${item.galaxy}:${item.system}`, 'coordinate'));
    if (item.galaxy_name) summary.append(element('p', item.galaxy_name, 'muted'));
    if (item.system_name) summary.append(element('strong', item.system_name));
    if (item.data_owner) summary.append(element('p', `Erfasst von: ${item.data_owner}`, 'muted'));
    summary.append(element('p', `${(item.planets || []).length} Planeten in dieser Auswahl`, 'muted'));
    if (item.last_observed_at) summary.append(element('p', `System beobachtet: ${item.last_observed_at} UTC`, 'muted'));
    grid.append(summary);
    const wrap = element('div', undefined, 'scroll');
    wrap.tabIndex = 0; wrap.setAttribute('role', 'region');
    wrap.setAttribute('aria-label', `Planetenvergleich im System ${item.galaxy}:${item.system}`);
    const table = element('table', undefined, 'comparison');
    table.style.setProperty('--planet-count', String((item.planets || []).length));
    const header = table.createTHead().insertRow();
    header.append(element('th', 'Merkmal'));
    const pane = element('section', undefined, 'report-pane'); pane.hidden = true;
    let opened = null;
    const reportPanels = new Map();
    for (const planet of item.planets || []) {
      const th = element('th'); th.scope = 'col';
      const heading = element('div', undefined, 'planet-heading');
      heading.append(element('strong', String(planet.orbit), 'planet-orbit'));
      th.append(heading);
      if (Number(planet.report_count) > 0) {
        const button = element('button', `★${planet.report_count}`, 'scan'); button.type = 'button';
        button.setAttribute('aria-label', `${planet.report_count} Sondenberichte für ${planet.name || 'Bahn ' + planet.orbit} öffnen`);
        button.setAttribute('aria-expanded', 'false');
        button.addEventListener('click', async () => {
          if (opened === button && !pane.hidden) {
            pane.hidden = true; button.setAttribute('aria-expanded', 'false'); return;
          }
          if (opened) opened.setAttribute('aria-expanded', 'false');
          opened = button; button.setAttribute('aria-expanded', 'true'); pane.hidden = false;
          for (const panel of reportPanels.values()) panel.section.hidden = true;
          let panel = reportPanels.get(button);
          if (!panel) {
            const section = element('section');
            const title = element('h2', `Sondenberichte · ${item.galaxy}:${item.system}:${planet.orbit} · ${planet.name || 'Unbenannt'}`);
            const detail = element('div'); section.append(title, detail); pane.append(section);
            panel = { section, detail, loading: false, loaded: false }; reportPanels.set(button, panel);
          }
          panel.section.hidden = false;
          if (!panel.loaded && !panel.loading) {
            panel.loading = true;
            await showReports(panel.detail, item, planet);
            panel.loaded = !!panel.detail.querySelector('.report');
            panel.loading = false;
          }
        });
        heading.append(button);
      }
      th.title = `${item.galaxy}:${item.system}:${planet.orbit} · ${planet.name || 'Unbenannt'}`;
      if (!isStandardPlanetName(item, planet)) th.append(element('span', planet.name || 'Unbenannt', 'planet-name'));
      header.append(th);
    }
    const body = table.createTBody();
    function compactDate(value) {
      if (!value) return '–';
      const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}:\d{2}:\d{2})(?:Z)?$/.exec(value);
      return match ? match[3]+'.'+match[2]+'.'+match[1].slice(-2)+'\n'+match[4] : value;
    }
    function compareRow(label, getter, className = '') {
      const row = body.insertRow(); if (className) row.className = className;
      const th = element('th', label); th.scope = 'row'; row.append(th);
      for (const planet of item.planets || []) {
        const value = getter(planet); const td = row.insertCell();
        td.textContent = className === 'date-row' ? compactDate(value) : value ?? '–';
        if (value !== null && value !== undefined) td.title = String(value)+(className === 'date-row' ? ' UTC' : '');
      }
    }
    for (const [label, field] of [['Typ','type'],['Spieler','ruler'],['Allianz','alliance'],['Status','status']]) compareRow(label, p => p[field]);
    compareRow('Sondenbericht (UTC)', p => p.latest_scan?.observed_at, 'date-row');
    compareRow('Sonden', p => p.latest_scan ? `${p.latest_scan.probe_count ?? '?'} · ${probeLabel(p.latest_scan)}` : null);
    const metricNames = new Set((item.planets || []).flatMap(p => (p.latest_scan?.measurements || []).map(m => m.metric_name)));
    for (const name of [...metricNames].sort((a,b) => a.localeCompare(b,'de'))) {
      compareRow(name + ' (%)', p => {
        const metric = (p.latest_scan?.measurements || []).find(m => m.metric_name === name);
        return metric ? number.format(Number(metric.value_percent)) : '–';
      }, 'resource-row');
    }
    wrap.append(table); grid.append(wrap); card.append(grid);
    if (metricNames.size) card.append(element('p', 'Schätzwerte aus dem jeweils letzten Sondenbericht. ★ öffnet Einzelberichte und Mittelwertauswahl.', 'muted'));
    if (!(item.planets || []).length) wrap.append(element('p','Keine erfassten Planeten.'));
    card.append(pane); return card;
  }
  form.elements.galaxy.addEventListener('change', () => {
    form.elements.system.value = '';
    form.requestSubmit();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const galaxy = form.elements.galaxy.value.trim(), system = form.elements.system.value.trim();
    clearTimeout(systemTimer);
    lastSystemSearch = systemSearchKey();
    updateSystemButtons();
    activeParams = new URLSearchParams({ round: activeRound });
    for (const name of filterNames) { const value = form.elements[name].value.trim(); if (value !== '') activeParams.set(name, value); }
    if (galaxy && system !== '') rememberPosition(galaxy, system);
    offset = 0; loadResults();
  });
  async function loadResults() {
    if (searchController) searchController.abort();
    const controller = new AbortController(); searchController = controller;
    document.querySelector('#previous').disabled = true; document.querySelector('#next').disabled = true;
    status.textContent = 'Suche …';
    const params = new URLSearchParams(activeParams); params.set('offset', String(offset));
    if(view!=='systems'){params.set('view','planets');params.set('sort',sort);params.set('dir',sortDir);if(view==='reports')params.set('reports','1');}
    try {
      const response = await fetch('galaxy-read.php?' + params, { credentials:'same-origin', signal:controller.signal });
      if (response.status === 401) { location.assign('login.php'); return; }
      const payload = await response.json();
      if (response.status === 403 && payload.error === 'password_change_required') { location.assign('password-change.php'); return; }
      if (!response.ok || !payload.ok || !Array.isArray(payload.data)) throw new Error('read_failed');
      if (controller !== searchController) return;
      if(view!=='systems'&&payload.view!=='planets')throw new Error('incompatible_api');
      pageLimit = payload.limit;
      const total = Number(payload.total ?? payload.data.length);
      status.textContent = total ? (view!=='systems'?`${total.toLocaleString('de-DE')} ${view==='reports'?'Planeten mit Sondenberichten':'Planeten'} gefunden · ${offset+1}–${offset+payload.data.length}`:`${total} Systeme gefunden · ${payload.data.reduce((sum,item) => sum + (item.planets || []).length,0)} Planeten auf dieser Seite`) : 'Keine erfassten Einträge für diese Suche vorhanden.';
      for (const planet of (view!=='systems'?payload.data:payload.data.flatMap(item=>item.planets||[]))) {
        for (const [name, value] of [['alliance', planet.alliance], ['type', planet.type]]) {
          if (!value) continue;
          const select = form.elements[name];
          if (![...select.options].some(option => option.value === String(value))) {
            select.append(new Option(String(value), String(value)));
          }
        }
      }
      results.replaceChildren();
      const sorted = [...payload.data].sort((a,b) => {
        const current = x => position && String(x.galaxy) === position.galaxy && String(x.system) === position.system ? 1 : 0;
        return current(b) - current(a);
      });
      if(view!=='systems'){if(payload.data.length)results.append(renderPlanetList(payload.data));}
      else for (const item of sorted) results.append(renderSystem(item));
      pages.hidden = total <= pageLimit;
      document.querySelector('#previous').disabled = offset === 0;
      document.querySelector('#next').disabled = !payload.has_more;
      document.querySelector('#page-info').textContent = `Seite ${Math.floor(offset / pageLimit) + 1} von ${Math.max(1,Math.ceil(total / pageLimit))}`;
    } catch (error) {
      if (error.name === 'AbortError' || controller !== searchController) return;
      status.textContent = 'Die Suche konnte nicht geladen werden. Bitte erneut versuchen.';
    }
  }
  const initial = new URLSearchParams(location.search);
  try {
    const saved = JSON.parse(localStorage.getItem('hasa_web_position_v1') || 'null');
    if (saved && validPosition(saved.galaxy,saved.system)) rememberPosition(saved.galaxy,saved.system);
  } catch (_) {}
  if (validPosition(initial.get('galaxy'),initial.get('system'))) rememberPosition(initial.get('galaxy'),initial.get('system'));
  if (position && !filterNames.some(n=>initial.has(n))) { form.elements.galaxy.value = position.galaxy; form.elements.system.value = position.system; }
  if(['systems','reports'].includes(initial.get('view'))){view=initial.get('view');document.querySelector('#view-planets').setAttribute('aria-pressed','false');document.querySelector('#view-'+view).setAttribute('aria-pressed','true');}
  for (const name of filterNames) if (initial.has(name)) form.elements[name].value = initial.get(name);
  form.requestSubmit();
})();
</script>
</body>
</html>




