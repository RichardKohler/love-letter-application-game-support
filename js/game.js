// Logique de jeu : composition, suivi des cartes, partage et classement.
// Les images sont lues depuis ../assets/, car les pages sont dans pages/.
// Connexion Firestore : lecture et écriture des parties, du classement et de l'historique.
const firebaseConfig = {
  apiKey: "AIzaSyDew2krjYRsr4ka9OCTls-fjQPW1d5N0Kc",
  authDomain: "love-letter-game-support.firebaseapp.com",
  projectId: "love-letter-game-support",
  storageBucket: "love-letter-game-support.firebasestorage.app",
  messagingSenderId: "828437076769",
  appId: "1:828437076769:web:602d09f947c8e304083c60"
};
let db = null;
let authReady = Promise.resolve(false);
if (typeof firebase !== 'undefined') {
  firebase.initializeApp(firebaseConfig);
  db = firebase.firestore();
  authReady = firebase.auth().signInAnonymously().then(() => true).catch(() => false);
}
let counts = typeof ALL !== 'undefined' ? ALL.map(() => 0) : [];   // composition de départ
let left = typeof ALL !== 'undefined' ? ALL.map(() => 0) : [];     // cartes encore en jeu
let backTo = 'home';
let current = 'home';
let eventsOpen = false;
let baseSetupOpen = true;
let extSetupOpen = true;
let playedCardsOpen = false;
let drawnEvent = null;
let seenEvents = [];
let gameId = null;
const DEFAULT_PLAYERS = [
  { nom: 'Julien', score: 0 },
  { nom: 'Antoine', score: 0 },
  { nom: 'Richard', score: 0 },
  { nom: 'Léana', score: 0 },
  { nom: 'Clara', score: 0 },
  { nom: 'Aubane', score: 0 },
  { nom: 'Alban', score: 0 },
  { nom: 'Héloïse', score: 0 }
];
const OLD_DEMO_SCORES = { julien: 1240, antoine: 980, richard: 750 };
const ADD_PLAYER = '__add__';
const ADD_GUILD = '__add_guild__';
const GUILD_EMOJIS = ['🛡️', '⚔️', '👑', '🏰', '🐉', '🦁', '🐺', '🦅', '🔥', '⭐', '🌙', '💎', '🎯', '🎲', '🃏', '🍀', '🌹', '🦊', '🦉', '🎭', '🦄'];
let selectedWinner = null;
let selectedGuild = null;
let winnerPlayers = [];
let winnerGuilds = [];
let winnerTokenNames = [];
let winnerTokenCounts = {};
let selectedGuildEmoji = GUILD_EMOJIS[0];
let stopListen = null;
let applyingRemote = false;
let navStack = [];
let goingBack = false;

// Complète un tableau de compteurs si d'anciennes parties ont moins de cartes.
function padCounts(arr) {
  const out = Array.isArray(arr) ? arr.slice(0, ALL.length) : [];
  while (out.length < ALL.length) out.push(0);
  return out;
}

const VIEWPORT_DEFAULT = 'width=device-width, initial-scale=1, viewport-fit=cover';
const VIEWPORT_HOME = 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover';

// Bloque le zoom à deux doigts uniquement sur l'écran d'accueil.
function setHomeZoomLock(locked) {
  const meta = document.querySelector('meta[name="viewport"]');
  if (meta) meta.setAttribute('content', locked ? VIEWPORT_HOME : VIEWPORT_DEFAULT);
}

// Empêche le pincement natif tant que l'accueil est affiché.
function preventHomePinch(e) {
  if (document.body.classList.contains('home-screen')) e.preventDefault();
}

// Affiche un écran et mémorise la navigation.
function show(id) {
  if (!goingBack && current && current !== id) navStack.push(current);
  current = id;
  ['home','setup','game','join','rulesPage','gameRulesPage'].forEach(s => document.getElementById(s).classList.add('hidden'));
  document.getElementById(id).classList.remove('hidden');
  document.getElementById('backBtn').classList.toggle('hidden', id === 'home');
  document.body.classList.toggle('home-screen', id === 'home');
  setHomeZoomLock(id === 'home');
  if (id !== 'setup' && typeof cancelEventTipHold === 'function') cancelEventTipHold();
  if (id === 'setup') {
    const hasDeck = counts.slice(0, EVENT_START).some(n => n > 0);
    if (hasDeck) eventsOpen = eventsOpen || counts.slice(EVENT_START).some(n => n > 0);
    renderSetup(hasDeck);
  }
  if (id === 'game') renderGame();
  if (id !== 'game') closeWinner();
  if (id !== 'game' && typeof closeSaveConfigPopup === 'function') closeSaveConfigPopup();
}

// Revient à l'écran précédent.
function goBack() {
  const presetPopup = document.getElementById('presetPopup');
  if (presetPopup && !presetPopup.classList.contains('hidden')) {
    if (typeof closePresetPopup === 'function') closePresetPopup();
    return;
  }
  const saveConfigPopup = document.getElementById('saveConfigPopup');
  if (saveConfigPopup && !saveConfigPopup.classList.contains('hidden')) {
    if (typeof closeSaveConfigPopup === 'function') closeSaveConfigPopup();
    return;
  }
  if (current === 'rulesPage' || current === 'gameRulesPage') show(backTo);
  else if (current === 'game') {
    goingBack = true;
    show('setup');
    goingBack = false;
  }
  else show('home');
}

// Retourne les deux premières lettres d'un nom, pour l'affichage de secours.
function initials(n) { return n.slice(0, 2).toUpperCase(); }

// Construit l'image d'une carte, ou ses initiales si l'image manque.
function imgHtml(r) {
  if (r.image) return '<div class="img"><img src="' + r.image + '"></div>';
  return '<div class="img" style="background:' + r.color + '"><div style="font-size:1.4rem">' + r.v + '</div><div style="font-size:.8rem">' + initials(r.name) + '</div></div>';
}

// Prépare une nouvelle composition de paquet.
function newGame() {
  counts = ALL.map(() => 0);
  eventsOpen = false;
  baseSetupOpen = true;
  extSetupOpen = true;
  playedCardsOpen = false;
  drawnEvent = null;
  seenEvents = [];
  if (typeof activeConfigId !== 'undefined') activeConfigId = '';
  gameId = null;
  stopGameListen();
  const list = document.getElementById('setupList');
  delete list.dataset.ready;
  show('setup');
}

// Affiche une ligne de personnage dans la composition.
function setupRow(r, i) {
  const card = locCard(r);
  const qty = r.qty ? ' (' + r.qty + ')' : '';
  return '<div class="role' + (counts[i] >= 1 ? ' picked' : '') + '" data-setup="' + i + '">' + imgHtml(r) +
    '<div class="info"><b>' + r.v + ' · ' + card.name + qty + '</b></div>' +
    '<div class="ctrl"><button onclick="change(' + i + ',-1)">−</button><span data-count="' + i + '">' + counts[i] + '</span><button onclick="change(' + i + ',1)">+</button></div></div>';
}

// Affiche une ligne d'événement dans la composition.
function eventSetupRow(r, i) {
  const card = locCard(r);
  return '<div class="role' + (counts[i] >= 1 ? ' picked' : '') + '" data-setup="' + i + '">' + imgHtml(r) +
    '<div class="info"><b>' + r.v + ' · ' + card.name + '</b></div>' +
    '<input type="checkbox" data-event="' + i + '"' + (counts[i] > 0 ? ' checked' : '') + ' onchange="toggleEvent(' + i + ', this.checked)" aria-label="' + t('enable') + ' ' + card.name + '"></div>';
}

// Décoche tous les événements.
function clearEvents() {
  for (let i = EVENT_START; i < ALL.length; i++) counts[i] = 0;
}

// Coche tous les événements.
function selectAllEvents() {
  for (let i = EVENT_START; i < ALL.length; i++) counts[i] = 1;
}

// Donne le nombre de cartes choisies et le maximum d'une section de composition.
function setupSectionCounts(section) {
  if (section === 'base') {
    return {
      count: counts.slice(0, ROLES.length).reduce((sum, n) => sum + n, 0),
      max: ROLES.reduce((sum, role) => sum + (role.qty || 0), 0)
    };
  }
  if (section === 'ext') {
    return {
      count: counts.slice(ROLES.length, EVENT_START).reduce((sum, n) => sum + n, 0),
      max: EXT_V2.reduce((sum, role) => sum + (role.qty || 1), 0)
    };
  }
  return {
    count: counts.slice(EVENT_START).reduce((sum, n) => sum + n, 0),
    max: EVENTS.length
  };
}

// Formate le titre d'une section avec le nombre de cartes choisies.
function setupSectionTitle(section) {
  const label = section === 'base' ? t('baseGame') : (section === 'ext' ? t('setupExpansion') : t('events'));
  const sectionCounts = setupSectionCounts(section);
  return label + ' (' + sectionCounts.count + '/' + sectionCounts.max + ')';
}

// Indique si toutes les cartes d'une section sont déjà au maximum.
function sectionIsFullySelected(section) {
  if (section === 'base') {
    return ROLES.every((role, i) => counts[i] >= (role.qty || 0));
  }
  if (section === 'ext') {
    return EXT_V2.every((role, i) => counts[ROLES.length + i] >= (role.qty || 1));
  }
  return EVENTS.every((_, i) => counts[EVENT_START + i] >= 1);
}

// Met à jour les titres et les boutons de sélection par section.
function paintSectionSelectButtons() {
  [['setupBase', 'base'], ['setupExt', 'ext'], ['setupEventsHead', 'events']].forEach(([id, section]) => {
    const head = document.getElementById(id);
    if (!head) return;
    const title = head.querySelector('[data-section-title]');
    const btn = head.querySelector('.setup-select-all');
    if (title) title.textContent = setupSectionTitle(section);
    if (btn) btn.textContent = t(sectionIsFullySelected(section) ? 'deselectAll' : 'selectAllMax');
  });
}

// Sélectionne au maximum, ou désélectionne, toutes les cartes d'une section.
function toggleSectionMax(section, event) {
  if (event) {
    event.preventDefault();
    event.stopPropagation();
  }
  const fill = !sectionIsFullySelected(section);
  if (section === 'base') {
    ROLES.forEach((role, i) => { counts[i] = fill ? (role.qty || 0) : 0; });
  } else if (section === 'ext') {
    EXT_V2.forEach((role, i) => { counts[ROLES.length + i] = fill ? (role.qty || 1) : 0; });
  } else {
    if (fill) eventsOpen = true;
    EVENTS.forEach((_, i) => { counts[EVENT_START + i] = fill ? 1 : 0; });
  }
  renderSetup();
}

// Met à jour le panneau des événements selon les cases cochées.
function syncEventsPanel() {
  const body = document.getElementById('eventsSetup');
  const master = document.getElementById('eventsEnabled');
  if (master) master.checked = eventsOpen;
  if (body) {
    body.classList.toggle('hidden', !eventsOpen);
    EVENTS.forEach((_, n) => {
      const box = body.querySelector('[data-event="' + (EVENT_START + n) + '"]');
      if (box) box.checked = eventsOpen && counts[EVENT_START + n] > 0;
    });
  }
}

// Active ou désactive l'extension Événements.
function toggleEventsEnabled(on) {
  eventsOpen = on;
  if (!on) clearEvents();
  else selectAllEvents();
  syncEventsPanel();
  renderSetup();
}

// Ajoute ou retire un événement du paquet.
function toggleEvent(i, on) {
  if (!eventsOpen) { counts[i] = 0; syncEventsPanel(); return; }
  counts[i] = on ? 1 : 0;
  renderSetup();
}

// Donne l'ordre d'affichage de l'extension Faveur et Trahison.
function v2SetupOrder() {
  return EXT_V2.map((r, i) => ({ r, i })).sort((a, b) => a.r.v - b.r.v || locCard(a.r).name.localeCompare(locCard(b.r).name, getLang()));
}

// Construit un bloc pliable de la composition du paquet.
function setupSection(id, title, body, open, section) {
  return '<details class="setup-section" id="' + id + '"' + (open ? ' open' : '') + ' ontoggle="onSetupSectionToggle(this)">' +
    '<summary class="rules-section"><span data-section-title>' + title + '</span>' +
    '<button class="setup-select-all" type="button" onclick="toggleSectionMax(\'' + section + '\', event)">' + t('selectAllMax') + '</button></summary>' +
    '<div class="setup-section-body">' + body + '</div></details>';
}

// Dessine un graphe du nombre de cartes par numéro.
function paintDeckGraph(boxId, values) {
  const box = document.getElementById(boxId);
  if (!box) return;
  const totals = [];
  for (let v = 0; v <= 9; v++) totals[v] = 0;
  ALL.forEach((card, i) => {
    if (i >= EVENT_START) return;
    totals[card.v] += values[i] || 0;
  });
  const max = Math.max(1, ...totals);
  box.innerHTML = '<h3>' + t('deckGraph') + '</h3><div class="deck-graph-bars">' +
    totals.map((count, value) => {
      const height = Math.round((count / max) * 100);
      return '<div class="deck-graph-col"><span class="deck-graph-count">' + count + '</span>' +
        '<div class="deck-graph-bar' + (count ? '' : ' empty') + '" style="height:' + height + '%"></div>' +
        '<span class="deck-graph-num">' + value + '</span></div>';
    }).join('') + '</div>';
}

// Dessine le graphe de la composition du paquet.
function paintSetupGraph() {
  paintDeckGraph('setupGraph', counts);
}

// Dessine le graphe des cartes encore en jeu.
function paintGameGraph() {
  paintDeckGraph('gameGraph', left);
}

// Mémorise si le jeu de base ou l'extension est plié.
function onSetupSectionToggle(el) {
  if (el.id === 'setupBase') baseSetupOpen = el.open;
  if (el.id === 'setupExt') extSetupOpen = el.open;
}

// Dessine l'écran de composition du paquet.
function renderSetup(preserve) {
  const list = document.getElementById('setupList');
  if (!list.dataset.ready) {
    list.innerHTML =
      setupSection('setupBase', setupSectionTitle('base'), ROLES.map((r, i) => setupRow(r, i)).join(''), baseSetupOpen, 'base') +
      setupSection('setupExt', setupSectionTitle('ext'), v2SetupOrder().map(({ r, i }) => setupRow(r, ROLES.length + i)).join(''), extSetupOpen, 'ext') +
      '<div class="events-head" id="setupEventsHead"><input type="checkbox" id="eventsEnabled" onchange="toggleEventsEnabled(this.checked)"><h3 data-section-title>' + setupSectionTitle('events') + '</h3>' +
      '<button class="setup-select-all" type="button" onclick="toggleSectionMax(\'events\', event)">' + t('selectAllMax') + '</button></div>' +
      '<div id="eventsSetup" class="hidden">' +
      EVENTS.map((r, i) => eventSetupRow(r, EVENT_START + i)).join('') +
      '</div>';
    list.dataset.ready = '1';
    if (!preserve) {
      eventsOpen = false;
      clearEvents();
    }
  } else {
    ALL.forEach((_, i) => {
      const span = list.querySelector('[data-count="' + i + '"]');
      if (span) span.textContent = counts[i];
      const row = list.querySelector('[data-setup="' + i + '"]');
      if (row) row.classList.toggle('picked', counts[i] >= 1);
    });
  }
  syncEventsPanel();
  const total = counts.slice(0, EVENT_START).reduce((a, b) => a + b, 0);
  document.getElementById('setupTotal').textContent = total + ' ' + t('cardsInDeck');
  paintSetupGraph();
  paintSectionSelectButtons();
}

// Augmente ou diminue le nombre d'exemplaires d'une carte.
function change(i, d) { counts[i] = Math.max(0, counts[i] + d); renderSetup(); }

// Liste les événements cochés dans la composition du paquet.
function selectedEvents() {
  const picked = [];
  EVENTS.forEach((_, n) => { if (counts[EVENT_START + n] > 0) picked.push(n); });
  return picked;
}

// Garde seulement les numéros d'événements valides déjà apparus.
function padSeenEvents(list) {
  if (!Array.isArray(list) || typeof EVENTS === 'undefined') return [];
  return list.filter(n => Number.isInteger(n) && n >= 0 && n < EVENTS.length);
}

// Mémorise un événement déjà tiré pendant cette partie.
function rememberEvent(n) {
  if (!Number.isInteger(n)) return;
  if (!seenEvents.includes(n)) seenEvents.push(n);
}

// Donne plus de poids aux événements pas encore apparus dans la partie.
function eventDrawWeight(n) {
  return seenEvents.includes(n) ? 1 : 10;
}

// Tire un événement dans la liste, avec les poids de la partie.
function pickWeightedEvent(pool) {
  const weights = pool.map(eventDrawWeight);
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let roll = Math.random() * total;
  for (let i = 0; i < pool.length; i++) {
    roll -= weights[i];
    if (roll < 0) return pool[i];
  }
  return pool[pool.length - 1];
}

// Tire au hasard un événement parmi ceux sélectionnés.
function drawEvent(avoidCurrent) {
  const picked = selectedEvents();
  if (!picked.length) {
    drawnEvent = null;
    return;
  }
  let pool = picked;
  if (avoidCurrent && drawnEvent != null && picked.length > 1) {
    pool = picked.filter(n => n !== drawnEvent);
  }
  drawnEvent = pickWeightedEvent(pool);
  rememberEvent(drawnEvent);
}

// Affiche l'événement tiré au début de la partie.
function renderDrawnEvent() {
  const box = document.getElementById('drawnEvent');
  if (drawnEvent == null || !EVENTS[drawnEvent]) {
    box.classList.add('hidden');
    box.innerHTML = '';
    return;
  }
  const r = locCard(EVENTS[drawnEvent]);
  box.classList.remove('hidden');
  box.innerHTML = '<img src="' + r.image + '" alt="' + r.name + '">' +
    '<b>' + r.v + ' · ' + r.name + '</b>' +
    (r.desc ? '<p>' + r.desc + '</p>' : '') +
    '<p><b>' + t('effect') + '</b> ' + r.rule + '</p>';
}

// Lance la partie à partir de la composition choisie.
function startGame() {
  if (!eventsOpen) clearEvents();
  if (counts.slice(0, EVENT_START).reduce((a, b) => a + b, 0) === 0) { alert(t('needCard')); return false; }
  left = counts.slice();
  seenEvents = [];
  drawEvent();
  gameId = newGameId();
  selectedWinner = null;
  const announce = document.getElementById('winnerAnnounce');
  if (announce) {
    announce.textContent = '';
    announce.classList.add('hidden');
  }
  save();
  publishGameLink();
  writeGame();
  listenGame();
  show('game');
  return true;
}

// Donne l'ordre d'affichage des cartes encore en jeu, par numéro croissant.
function gameCardOrder() {
  return ALL.map((r, i) => ({ r, i }))
    .filter(({ i }) => i < EVENT_START && counts[i] > 0)
    .sort((a, b) => a.r.v - b.r.v || locCard(a.r).name.localeCompare(locCard(b.r).name, getLang()));
}

// Construit une ligne de carte encore en jeu.
function gameCardRow(r, i) {
  return '<div class="role' + (left[i] === 0 ? ' empty' : '') + '" data-role="' + i + '">' + imgHtml(r) +
    '<div class="info"><b>' + r.v + ' · ' + locCard(r).name + '</b><br><small data-left="' + i + '">' + left[i] + ' ' + t('of') + ' ' + counts[i] + '</small></div>' +
    '<div class="ctrl"><button onclick="play(' + i + ',-1)">−</button><span data-left-count="' + i + '">' + left[i] + '</span><button onclick="play(' + i + ',1)">+</button></div></div>';
}

// Mémorise si la section des cartes déjà jouées est ouverte.
function onPlayedCardsToggle(el) {
  playedCardsOpen = el.open;
}

// Compte les cartes dont plus aucun exemplaire n'est encore en jeu.
function playedCardsCount() {
  return gameCardOrder().reduce((sum, { i }) => left[i] === 0 ? sum + counts[i] : sum, 0);
}

// Dessine les cartes encore en jeu.
function renderGame() {
  renderDrawnEvent();
  const list = document.getElementById('gameList');
  const order = gameCardOrder();
  const key = counts.join(',') + '|' + order.map(({ i }) => left[i] === 0 ? '0' : '1').join('');
  if (list.dataset.key !== key) {
    const active = order.filter(({ i }) => left[i] > 0);
    const played = order.filter(({ i }) => left[i] === 0);
    let html = active.map(({ r, i }) => gameCardRow(r, i)).join('');
    html += '<div id="gameGraph" class="deck-graph"></div>';
    if (played.length) {
      html += '<details class="setup-section played-cards" id="playedCards"' + (playedCardsOpen ? ' open' : '') + ' ontoggle="onPlayedCardsToggle(this)">' +
        '<summary class="rules-section"><span>' + t('playedCards') + '(' + playedCardsCount() + ')</span></summary>' +
        '<div class="setup-section-body">' + played.map(({ r, i }) => gameCardRow(r, i)).join('') + '</div></details>';
    }
    list.innerHTML = html;
    list.dataset.key = key;
  } else {
    ALL.forEach((_, i) => {
      if (i >= EVENT_START || counts[i] === 0) return;
      const row = list.querySelector('[data-role="' + i + '"]');
      const small = list.querySelector('[data-left="' + i + '"]');
      const span = list.querySelector('[data-left-count="' + i + '"]');
      if (row) row.classList.toggle('empty', left[i] === 0);
      if (small) small.textContent = left[i] + ' ' + t('of') + ' ' + counts[i];
      if (span) span.textContent = left[i];
    });
  }
  const total = left.slice(0, EVENT_START).reduce((a, b) => a + b, 0);
  document.getElementById('gameTotal').textContent = total + ' ' + t('cardsStill');
  paintGameGraph();
}

// Met à jour le nombre restant d'une carte pendant la partie.
function play(i, d) { left[i] = Math.min(counts[i], Math.max(0, left[i] + d)); save(); publishGameLink(); writeGame(); renderGame(); }

// Remet les cartes encore en jeu à la composition de départ.
function resetGame() {
  left = counts.slice();
  playedCardsOpen = false;
  if (drawnEvent != null) drawEvent(true);
  save();
  publishGameLink();
  writeGame();
  renderGame();
  showToast(t('gameReset'));
}

// Construit le bloc de règle d'une carte.
function rulesCard(r, extra) {
  const card = locCard(r);
  return '<div class="rules">' + imgHtml(r) +
    '<div class="rules-text"><b>' + r.v + ' · ' + card.name + '</b>' + (extra || '') + '<br>' + card.rule + '</div></div>';
}

// Affiche les règles de la partie en cours.
function renderGameRulesPage() {
  const all = document.getElementById('showAllCharacters').checked;
  const base = ROLES.map((r, i) => all || counts[i] > 0 ? rulesCard(r) : '').join('');
  const ext = EXT_V2.map((r, i) => all || counts[ROLES.length + i] > 0 ? rulesCard(r, ' · x' + r.qty) : '').join('');
  document.getElementById('gameRulesList').innerHTML =
    (base ? '<h3 class="rules-section">' + t('baseGame') + '</h3>' + base : '') +
    (ext ? '<h3 class="rules-section">' + t('expansion') + '</h3>' + ext : '');
}

// Ouvre les règles des personnages depuis l'accueil ou la partie.
function showRules(from) {
  backTo = from;
  if (from === 'game') {
    document.getElementById('showAllCharacters').checked = false;
    renderGameRulesPage();
    show('gameRulesPage');
    return;
  }
  const base = ROLES.slice().reverse().map(r => rulesCard(r)).join('');
  const ext = EXT_V2.map(r => rulesCard(r, ' · x' + r.qty)).join('');
  const events = EVENTS.map(r => rulesCard(r)).join('');
  document.getElementById('rulesList').innerHTML =
    '<h3 class="rules-section">' + t('baseGame') + '</h3>' + base +
    '<h3 class="rules-section">' + t('expansion') + '</h3>' + ext +
    '<h3 class="rules-section">' + t('events') + '</h3>' + events;
  show('rulesPage');
}

// Enregistre la partie en cours dans le navigateur.
function save() { localStorage.setItem('loveletter', JSON.stringify({ counts, left, drawnEvent, seenEvents, gameId, configId: typeof activeConfigId !== 'undefined' ? activeConfigId : '' })); }

// Crée un identifiant unique pour une partie partagée.
function newGameId() {
  return 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// Rassemble l'état de la partie pour le lien et Firestore.
function gameState() {
  return { id: gameId, counts, left, drawnEvent, seenEvents, configId: typeof activeConfigId !== 'undefined' ? activeConfigId : '' };
}

// Écrit l'état de la partie dans Firestore.
function writeGame() {
  if (!gameId || applyingRemote) return Promise.resolve();
  return authReady.then(() => {
    if (!firebase.auth().currentUser) return;
    return db.collection('parties').doc(gameId).set({
      etat: JSON.stringify(gameState()),
      updatedAt: Date.now()
    });
  }).catch(() => showToast(t('writeFail')));
}

// Applique un état reçu depuis Firestore.
function applyRemoteState(data) {
  if (!data || !Array.isArray(data.counts) || !Array.isArray(data.left)) return;
  const nextCounts = padCounts(data.counts);
  const nextLeft = padCounts(data.left);
  const nextEvent = Number.isInteger(data.drawnEvent) ? data.drawnEvent : null;
  const nextSeen = padSeenEvents(data.seenEvents);
  const nextConfigId = String(data.configId || '');
  const currentConfigId = typeof activeConfigId !== 'undefined' ? activeConfigId : '';
  if (JSON.stringify({ counts, left, drawnEvent, seenEvents, configId: currentConfigId }) === JSON.stringify({ counts: nextCounts, left: nextLeft, drawnEvent: nextEvent, seenEvents: nextSeen, configId: nextConfigId })) return;
  applyingRemote = true;
  counts = nextCounts;
  left = nextLeft;
  drawnEvent = nextEvent;
  seenEvents = nextSeen.slice();
  rememberEvent(drawnEvent);
  if (typeof activeConfigId !== 'undefined') activeConfigId = String(data.configId || '');
  if (data.id) gameId = data.id;
  save();
  publishGameLink();
  if (current === 'game') renderGame();
  applyingRemote = false;
}

// Arrête l'écoute de la partie partagée.
function stopGameListen() {
  if (stopListen) { stopListen(); stopListen = null; }
}

// Écoute les mises à jour de la partie partagée.
function listenGame() {
  stopGameListen();
  if (!gameId) return;
  stopListen = db.collection('parties').doc(gameId).onSnapshot(doc => {
    if (!doc.exists) { writeGame(); return; }
    const raw = doc.data() && doc.data().etat;
    if (!raw) return;
    try { applyRemoteState(typeof raw === 'string' ? JSON.parse(raw) : raw); }
    catch (e) {}
  }, () => showToast(t('syncFail')));
}

// Crée le document Firestore de la partie s'il n'existe pas.
function ensureGameDoc() {
  if (!gameId) return Promise.resolve();
  return db.collection('parties').doc(gameId).get().then(doc => {
    if (!doc.exists) return writeGame();
  }).catch(() => {});
}

let toastTimer = null;

// Protège un texte avant de l'insérer dans la page.
function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

// Nettoie la liste des joueurs lue dans Firestore.
function normalizePlayers(list) {
  const seen = {};
  const out = [];
  (Array.isArray(list) ? list : []).forEach(item => {
    const nom = String(item && item.nom != null ? item.nom : item || '').trim();
    if (!nom) return;
    const key = nom.toLowerCase();
    if (seen[key]) return;
    seen[key] = true;
    const score = Number(item && item.score);
    const jetons = Number(item && item.jetons);
    out.push({
      nom,
      score: Number.isFinite(score) ? score : 0,
      jetons: Number.isFinite(jetons) && jetons > 0 ? Math.floor(jetons) : 0
    });
  });
  return out;
}

// Retourne la référence Firestore du classement.
function playersRef() {
  return db.collection('parties').doc('joueurs');
}

// Remplace d'anciens scores de démonstration par des scores à zéro.
function applyDemoScores(players) {
  let changed = false;
  players.forEach(player => {
    const key = player.nom.toLowerCase();
    const next = DEFAULT_PLAYERS.find(item => item.nom.toLowerCase() === key);
    if (next && OLD_DEMO_SCORES[key] === player.score) {
      player.score = next.score;
      changed = true;
    }
  });
  return changed;
}

// Lit les joueurs et leurs scores.
function loadPlayers() {
  if (!db) return Promise.resolve(DEFAULT_PLAYERS.map(player => ({ nom: player.nom, score: player.score })));
  return authReady.then(() => playersRef().get()).then(doc => {
    const stored = doc.exists && doc.data() ? normalizePlayers(doc.data().joueurs) : [];
    if (!stored.length) {
      return playersRef().set({ joueurs: DEFAULT_PLAYERS, updatedAt: Date.now() }).then(() => DEFAULT_PLAYERS.map(player => ({ nom: player.nom, score: player.score })));
    }
    if (!applyDemoScores(stored)) return stored;
    return savePlayers(stored).then(() => stored);
  }).catch(() => DEFAULT_PLAYERS.map(player => ({ nom: player.nom, score: player.score })));
}

// Enregistre les joueurs et leurs scores.
function savePlayers(players) {
  if (!db) return Promise.reject(new Error('Firestore indisponible'));
  return authReady.then(() => playersRef().set({ joueurs: normalizePlayers(players), updatedAt: Date.now() }, { merge: true }));
}

// Nettoie la liste des guildes lue dans Firestore.
function normalizeGuilds(list) {
  const seen = {};
  const out = [];
  (Array.isArray(list) ? list : []).forEach(item => {
    const nom = String(item && item.nom != null ? item.nom : '').trim();
    const emoji = String(item && item.emoji != null ? item.emoji : '').trim();
    if (!nom || !emoji) return;
    const key = nom.toLowerCase();
    if (seen[key]) return;
    seen[key] = true;
    const membres = normalizePlayers(item && item.membres);
    out.push({
      id: String(item && item.id ? item.id : nom),
      nom,
      emoji,
      membres,
      trophees: normalizeTrophees(item && item.trophees)
    });
  });
  return out;
}

// Lit les guildes et les scores de leurs membres.
function loadGuilds() {
  if (!db) return Promise.resolve([]);
  return authReady.then(() => playersRef().get()).then(doc => {
    return doc.exists && doc.data() ? normalizeGuilds(doc.data().guildes) : [];
  }).catch(() => []);
}

// Enregistre les guildes sans écraser le classement général.
function saveGuilds(guilds) {
  if (!db) return Promise.reject(new Error('Firestore indisponible'));
  return authReady.then(() => playersRef().set({ guildes: normalizeGuilds(guilds), updatedAt: Date.now() }, { merge: true }));
}

// Nettoie les trophées d'une guilde.
function normalizeTrophees(value) {
  const src = value && typeof value === 'object' ? value : {};
  return {
    clown: String(src.clown || '').trim(),
    second: String(src.second || '').trim(),
    killer: String(src.killer || '').trim(),
    tank: String(src.tank || '').trim(),
    mastermind: String(src.mastermind || '').trim(),
    princess: String(src.princess || '').trim()
  };
}

// Ajoute un joueur dans la guilde s'il n'y est pas encore.
function ensureGuildMember(guild, name) {
  if (!guild || !name) return;
  const member = guild.membres.find(item => item.nom.toLowerCase() === name.toLowerCase());
  if (!member) guild.membres.push({ nom: name, score: 0, jetons: 0 });
}

// Remet les trophées en jeu, puis attribue ceux de la partie.
function setGuildTrophees(guild, trophees) {
  if (!guild) return;
  guild.trophees = normalizeTrophees(trophees);
  ['clown', 'second', 'killer', 'tank', 'mastermind', 'princess'].forEach(key => {
    if (guild.trophees[key]) ensureGuildMember(guild, guild.trophees[key]);
  });
}

// Lit le joueur choisi pour un trophée.
function readTrophySelect(id) {
  const select = document.getElementById(id);
  return select ? String(select.value || '').trim() : '';
}

// Remplit les listes de trophées avec les joueurs connus.
function fillTrophySelects(players, guilds) {
  const names = [];
  const seen = {};
  const guild = (guilds || []).find(item => item.nom === selectedGuild);
  const source = [];
  if (guild) guild.membres.forEach(member => source.push(member.nom));
  (players || []).forEach(player => source.push(player.nom));
  if (selectedWinner) source.push(selectedWinner);
  source.forEach(nom => {
    const key = String(nom || '').trim().toLowerCase();
    if (!key || seen[key]) return;
    seen[key] = true;
    names.push(String(nom).trim());
  });
  ['trophyClown', 'trophySecond', 'trophyKiller', 'trophyTank', 'trophyMastermind', 'trophyPrincess'].forEach(id => {
    const select = document.getElementById(id);
    if (!select) return;
    const current = select.value;
    select.innerHTML = '<option value="">' + t('trophyNone') + '</option>' +
      names.map(nom => '<option value="' + escapeHtml(nom) + '">' + escapeHtml(nom) + '</option>').join('');
    if (current && names.some(nom => nom === current)) select.value = current;
  });
}

// Ajoute un point au joueur dans la guilde choisie.
function addGuildWin(guilds, guildName, winnerName) {
  const guild = guilds.find(item => item.nom.toLowerCase() === guildName.toLowerCase());
  if (!guild) return guilds;
  const member = guild.membres.find(item => item.nom.toLowerCase() === winnerName.toLowerCase());
  if (member) member.score += 1;
  else guild.membres.push({ nom: winnerName, score: 1, jetons: 0 });
  return guilds;
}

// Retourne la collection Firestore de l'historique des parties.
function historyRef() {
  return db.collection('historique');
}

// Retrouve la préconfiguration utilisée pendant la partie, si elle existe encore.
function activeHistoryConfig() {
  const id = typeof activeConfigId !== 'undefined' ? String(activeConfigId || '') : '';
  if (!id) return Promise.resolve(null);
  const find = () => (typeof deckConfigs !== 'undefined' ? deckConfigs.find(item => item.id === id) : null) || null;
  const found = find();
  if (found) return Promise.resolve(found);
  if (typeof loadDeckConfigs !== 'function') return Promise.resolve(null);
  return loadDeckConfigs().then(find).catch(() => null);
}

// Construit la ligne de préconfiguration d'une partie enregistrée.
function historyConfigHtml(entry) {
  const nom = String(entry && entry.configNom || '').trim();
  if (!nom) return '';
  const symbole = String(entry && entry.configSymbole || '').trim();
  return '<p><b>' + t('historyConfig') + '</b> ' + escapeHtml((symbole ? symbole + ' ' : '') + nom) + '</p>';
}

// Enregistre une partie terminée avec le gagnant et la date.
function saveHistoryEntry(winnerName, guild) {
  if (!db) return Promise.reject(new Error('Firestore indisponible'));
  const entry = {
    gagnant: winnerName,
    date: firebase.firestore.Timestamp.now()
  };
  if (guild) {
    entry.guilde = guild.nom;
    entry.emoji = guild.emoji;
    entry.trophees = normalizeTrophees(guild.trophees);
  }
  return activeHistoryConfig().then(cfg => {
    if (cfg) {
      entry.configId = cfg.id;
      entry.configNom = cfg.nom;
      entry.configSymbole = cfg.symbole;
    }
    return authReady.then(() => historyRef().add(entry));
  });
}

// Lit la date d'une partie, qu'elle vienne de Firestore ou d'un ancien enregistrement.
function historyDateValue(value) {
  if (!value) return 0;
  if (typeof value.toDate === 'function') return value.toDate().getTime();
  if (value.seconds) return value.seconds * 1000;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

// Affiche la date d'une partie dans la langue active.
function formatHistoryDate(value) {
  const ms = historyDateValue(value);
  if (!ms) return '';
  return new Date(ms).toLocaleString(getLang() === 'en' ? 'en-GB' : 'fr-FR', { dateStyle: 'short', timeStyle: 'short' });
}

let historyEntries = [];
let historyFilter = '';
let historyGuildFilter = '';
let historyReady = false;
let latestHistoryKey = '';
let historyBannerTimer = null;
const HISTORY_SEEN_KEY = 'loveletter-history-seen';

// Liste les gagnants distincts présents dans l'historique.
function historyWinners() {
  const seen = {};
  const names = [];
  historyEntries.forEach(entry => {
    const nom = String(entry.gagnant || '').trim();
    if (!nom) return;
    const key = nom.toLowerCase();
    if (seen[key]) return;
    seen[key] = true;
    names.push(nom);
  });
  return names.sort((a, b) => a.localeCompare(b, getLang()));
}

// Remplit la liste déroulante des gagnants, avec Tous par défaut.
function fillHistoryFilter() {
  const select = document.getElementById('historyFilter');
  if (!select) return;
  const winners = historyWinners();
  select.innerHTML = '<option value="">' + t('historyAll') + '</option>' +
    winners.map(nom => '<option value="' + escapeHtml(nom) + '">' + escapeHtml(nom) + '</option>').join('');
  if (historyFilter && winners.some(nom => nom === historyFilter)) select.value = historyFilter;
  else {
    historyFilter = '';
    select.value = '';
  }
}

// Liste les guildes distinctes présentes dans l'historique.
function historyGuilds() {
  const seen = {};
  const names = [];
  historyEntries.forEach(entry => {
    const nom = String(entry.guilde || '').trim();
    if (!nom) return;
    const key = nom.toLowerCase();
    if (seen[key]) return;
    seen[key] = true;
    names.push(nom);
  });
  return names.sort((a, b) => a.localeCompare(b, getLang()));
}

// Remplit la liste déroulante des guildes, avec Toutes par défaut.
function fillHistoryGuildFilter() {
  const select = document.getElementById('historyGuildFilter');
  if (!select) return;
  const guilds = historyGuilds();
  select.innerHTML = '<option value="">' + t('historyAllGuilds') + '</option>' +
    guilds.map(nom => '<option value="' + escapeHtml(nom) + '">' + escapeHtml(nom) + '</option>').join('');
  if (historyGuildFilter && guilds.some(nom => nom === historyGuildFilter)) select.value = historyGuildFilter;
  else {
    historyGuildFilter = '';
    select.value = '';
  }
}

// Retourne les parties correspondant aux filtres de gagnant et de guilde.
function filteredHistory() {
  return historyEntries.filter(entry => {
    if (historyFilter && String(entry.gagnant || '') !== historyFilter) return false;
    if (historyGuildFilter && String(entry.guilde || '') !== historyGuildFilter) return false;
    return true;
  });
}

// Affiche le nombre de parties, total ou filtré.
function paintHistoryCount(count) {
  const el = document.getElementById('historyCount');
  if (!el) return;
  el.textContent = count + ' ' + t(count === 1 ? 'historyPlayedOne' : 'historyPlayed');
}

// Applique le filtre choisi dans la liste des gagnants.
function onHistoryFilter() {
  const select = document.getElementById('historyFilter');
  historyFilter = select ? select.value : '';
  paintHistory(historyEntries);
}

// Applique le filtre choisi dans la liste des guildes.
function onHistoryGuildFilter() {
  const select = document.getElementById('historyGuildFilter');
  historyGuildFilter = select ? select.value : '';
  paintHistory(historyEntries);
}

// Dessine la liste des parties, de la plus récente à la plus ancienne.
function paintHistory(entries) {
  const list = document.getElementById('historyList');
  if (!list) return;
  historyEntries = entries.slice().sort((a, b) => historyDateValue(b.date) - historyDateValue(a.date));
  fillHistoryFilter();
  fillHistoryGuildFilter();
  const shown = filteredHistory();
  paintHistoryCount(shown.length);
  if (!shown.length) {
    list.innerHTML = '<p class="history-empty">' + t('historyEmpty') + '</p>';
    return;
  }
  list.innerHTML = shown.map(entry => {
    return '<article class="history-card">' +
      '<p><b>' + t('historyDate') + '</b> ' + escapeHtml(formatHistoryDate(entry.date)) + '</p>' +
      '<p><b>' + t('historyWinner') + '</b> ' + escapeHtml(entry.gagnant || '') + '</p>' +
      (entry.guilde ? '<p><b>' + t('guild') + '</b> ' + escapeHtml((entry.emoji ? entry.emoji + ' ' : '') + entry.guilde) + '</p>' : '') +
      historyConfigHtml(entry) +
      historyTropheeHtml(entry.trophees) +
      '</article>';
  }).join('');
}

// Construit une clé stable pour la partie la plus récente.
function historyEntryKey(entry) {
  return historyDateValue(entry && entry.date) + '|' + String(entry && entry.gagnant || '');
}

// Affiche brièvement le gagnant de la dernière partie.
function showHistoryWinnerBanner(name) {
  const banner = document.getElementById('historyBanner');
  if (!banner || !name) return;
  banner.textContent = name + ' ' + t('historyWon');
  banner.dataset.winner = name;
  banner.classList.remove('hidden');
  clearTimeout(historyBannerTimer);
  historyBannerTimer = setTimeout(() => banner.classList.add('hidden'), 4000);
}

// Annonce seulement le gagnant le plus récent, s'il s'agit d'une nouvelle partie.
function noteHistoryWinner(entries) {
  if (!document.getElementById('historyBanner')) return;
  const latest = entries.slice().sort((a, b) => historyDateValue(b.date) - historyDateValue(a.date))[0];
  if (!latest || !latest.gagnant) {
    historyReady = true;
    return;
  }
  const key = historyEntryKey(latest);
  const seen = sessionStorage.getItem(HISTORY_SEEN_KEY);
  if (!historyReady) {
    historyReady = true;
    latestHistoryKey = key;
    if (seen !== key) {
      sessionStorage.setItem(HISTORY_SEEN_KEY, key);
      showHistoryWinnerBanner(latest.gagnant);
    }
    return;
  }
  if (key === latestHistoryKey) return;
  latestHistoryKey = key;
  sessionStorage.setItem(HISTORY_SEEN_KEY, key);
  showHistoryWinnerBanner(latest.gagnant);
}

// Écoute l'historique en direct.
function listenHistory() {
  if (!document.getElementById('historyList')) return;
  if (!db) {
    paintHistory([]);
    return;
  }
  authReady.then(() => {
    historyRef().orderBy('date', 'desc').onSnapshot(snapshot => {
      const entries = [];
      snapshot.forEach(doc => entries.push(doc.data() || {}));
      noteHistoryWinner(entries);
      paintHistory(entries);
    }, () => {
      const list = document.getElementById('historyList');
      if (list) list.innerHTML = '<p class="history-empty">' + t('historyLoadFail') + '</p>';
    });
  }).catch(() => {
    const list = document.getElementById('historyList');
    if (list) list.innerHTML = '<p class="history-empty">' + t('historyLoadFail') + '</p>';
  });
}

// Remplit la liste des joueurs pour annoncer un vainqueur.
function fillWinnerSelect(players, selected) {
  const select = document.getElementById('winnerSelect');
  if (!select) return;
  select.innerHTML = players.map(p => '<option value="' + escapeHtml(p.nom) + '">' + escapeHtml(p.nom) + '</option>').join('') +
    '<option value="' + ADD_PLAYER + '">' + t('addName') + '</option>';
  if (selected && players.some(p => p.nom === selected)) select.value = selected;
  else if (players.length) select.value = players[0].nom;
  else select.value = ADD_PLAYER;
  onWinnerSelect();
}

// Dessine la grille d'emojis pour créer une guilde.
function fillGuildEmojiPick() {
  const box = document.getElementById('guildEmojiPick');
  if (!box) return;
  box.innerHTML = GUILD_EMOJIS.map(emoji =>
    '<button type="button" class="' + (emoji === selectedGuildEmoji ? 'selected' : '') + '" onclick="chooseGuildEmoji(\'' + emoji + '\')" aria-label="' + emoji + '">' + emoji + '</button>'
  ).join('');
}

// Mémorise l'emoji choisi pour la nouvelle guilde.
function chooseGuildEmoji(emoji) {
  selectedGuildEmoji = emoji;
  const custom = document.getElementById('guildNewEmoji');
  if (custom) custom.value = '';
  fillGuildEmojiPick();
}

// Remplit la liste des guildes pour annoncer un vainqueur.
function fillGuildSelect(guilds, selected) {
  const select = document.getElementById('guildSelect');
  if (!select) return;
  select.innerHTML = guilds.map(g => '<option value="' + escapeHtml(g.nom) + '">' + escapeHtml(g.emoji + ' ' + g.nom) + '</option>').join('') +
    '<option value="' + ADD_GUILD + '">' + t('addGuild') + '</option>';
  if (selected && guilds.some(g => g.nom === selected)) select.value = selected;
  else if (guilds.length) select.value = guilds[0].nom;
  else select.value = ADD_GUILD;
  onGuildSelect();
}

// Lit le total de jetons d'un joueur.
function tokenCount(player) {
  const value = Number(player && player.jetons);
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

// Ajoute les jetons de la partie au classement général et à la guilde.
function applyWinnerTokens(players, guild, tokens) {
  Object.keys(tokens || {}).forEach(name => {
    const add = Number(tokens[name]);
    if (!name || !Number.isFinite(add) || add <= 0) return;
    const key = name.toLowerCase();
    let player = players.find(item => item.nom.toLowerCase() === key);
    if (!player) {
      player = { nom: name, score: 0, jetons: 0 };
      players.push(player);
    }
    player.jetons = tokenCount(player) + Math.floor(add);
    if (!guild) return;
    ensureGuildMember(guild, player.nom);
    const member = guild.membres.find(item => item.nom.toLowerCase() === key);
    if (member) member.jetons = tokenCount(member) + Math.floor(add);
  });
}

// Liste les membres dont on peut renseigner les jetons.
function winnerTokenMembers() {
  const names = [];
  const seen = {};
  const guild = (winnerGuilds || []).find(item => item.nom === selectedGuild);
  const source = [];
  if (guild) guild.membres.forEach(member => source.push(member.nom));
  if (selectedWinner) source.push(selectedWinner);
  source.forEach(nom => {
    const key = String(nom || '').trim().toLowerCase();
    if (!key || seen[key]) return;
    seen[key] = true;
    names.push(String(nom).trim());
  });
  return names;
}

// Dessine les compteurs de jetons de la partie.
function fillWinnerTokens() {
  const box = document.getElementById('winnerTokenList');
  if (!box) return;
  if (!selectedGuild) {
    winnerTokenNames = [];
    box.innerHTML = '<p class="token-empty">' + t('tokensNeedGuild') + '</p>';
    return;
  }
  winnerTokenNames = winnerTokenMembers();
  if (!winnerTokenNames.length) {
    box.innerHTML = '<p class="token-empty">' + t('guildNoPlayers') + '</p>';
    return;
  }
  box.innerHTML = winnerTokenNames.map((nom, index) => {
    const key = nom.toLowerCase();
    if (winnerTokenCounts[key] == null) winnerTokenCounts[key] = 0;
    return '<div class="token-row"><span>' + escapeHtml(nom) + '</span><div class="ctrl">' +
      '<button type="button" onclick="changeWinnerToken(' + index + ',-1)">−</button>' +
      '<span>' + winnerTokenCounts[key] + '</span>' +
      '<button type="button" onclick="changeWinnerToken(' + index + ',1)">+</button>' +
      '</div></div>';
  }).join('');
}

// Modifie les jetons saisis pour un membre, sans descendre sous zéro.
function changeWinnerToken(index, delta) {
  const nom = winnerTokenNames[index];
  if (!nom) return;
  const key = nom.toLowerCase();
  winnerTokenCounts[key] = Math.max(0, (winnerTokenCounts[key] || 0) + delta);
  fillWinnerTokens();
}

// Relit les jetons saisis pour la partie en cours.
function readWinnerTokens() {
  const tokens = {};
  winnerTokenNames.forEach(nom => {
    tokens[nom] = Math.max(0, winnerTokenCounts[nom.toLowerCase()] || 0);
  });
  return tokens;
}

// Compare deux joueurs selon la colonne de tri active.
function compareRankingPlayers(a, b) {
  const dir = rankingSortDir === 'asc' ? 1 : -1;
  const primary = rankingSortKey === 'tokens'
    ? tokenCount(a) - tokenCount(b)
    : a.score - b.score;
  if (primary) return primary * dir;
  const secondary = rankingSortKey === 'tokens'
    ? a.score - b.score
    : tokenCount(a) - tokenCount(b);
  if (secondary) return secondary * dir;
  return a.nom.localeCompare(b.nom, getLang());
}

// Construit l'en-tête triable d'une colonne de classement.
function rankingSortHeader(key, labelKey, ariaKey) {
  const active = rankingSortKey === key;
  const mark = active ? (rankingSortDir === 'asc' ? '▲' : '▼') : '';
  const ariaSort = active ? (rankingSortDir === 'asc' ? 'ascending' : 'descending') : 'none';
  return '<th aria-sort="' + ariaSort + '"><button class="rank-sort" type="button" data-sort="' + key + '" onclick="setRankingSort(\'' + key + '\')" aria-label="' + escapeHtml(t(ariaKey)) + '"><span>' + escapeHtml(t(labelKey)) + '</span><span class="rank-sort-mark" aria-hidden="true">' + mark + '</span></button></th>';
}

// Met à jour les flèches de tri du classement général.
function paintRankingSortHeaders() {
  document.querySelectorAll('.ranking thead th[aria-sort]').forEach(th => {
    const button = th.querySelector('.rank-sort');
    if (!button) return;
    const key = button.getAttribute('data-sort');
    const active = rankingSortKey === key;
    th.setAttribute('aria-sort', active ? (rankingSortDir === 'asc' ? 'ascending' : 'descending') : 'none');
    const mark = button.querySelector('.rank-sort-mark');
    if (mark) mark.textContent = active ? (rankingSortDir === 'asc' ? '▲' : '▼') : '';
  });
}

// Change le tri des classements, ou inverse le sens si la colonne est déjà active.
function setRankingSort(key) {
  if (key !== 'score' && key !== 'tokens') return;
  if (rankingSortKey === key) rankingSortDir = rankingSortDir === 'desc' ? 'asc' : 'desc';
  else {
    rankingSortKey = key;
    rankingSortDir = 'desc';
  }
  paintRankingPage(rankingPlayers, rankingGuilds);
}

// Construit les lignes d'un tableau de classement.
function rankingRows(players, trophees) {
  const sorted = players.slice().sort(compareRankingPlayers);
  const topScore = players.length ? Math.max.apply(null, players.map(p => p.score)) : null;
  const allZero = players.length > 0 && players.every(p => p.score === 0);
  return sorted.map((p, i) => {
    const crown = !allZero && topScore !== null && p.score === topScore
      ? '<span class="rank-crown" aria-hidden="true">👑</span>'
      : '';
    return '<tr><td>' + (i + 1) + '</td><td><a class="rank-player" href="joueur.html?nom=' + encodeURIComponent(p.nom) + '">' + escapeHtml(p.nom) + '</a>' + crown + trophyMarks(p.nom, trophees) + '</td><td>' + p.score + '</td><td>' + tokenCount(p) + '</td></tr>';
  }).join('');
}

// Icône du trophée Tank, à la place de l'ancien emoji.
function tankTrophyIcon() {
  return '<img class="trophy-tank" src="../assets/tank.png?v=1" alt="">';
}

// Affiche les trophées d'un joueur, à côté de son nom.
function trophyMarks(name, trophees) {
  const current = normalizeTrophees(trophees);
  const key = String(name || '').toLowerCase();
  let html = '';
  if (current.clown && current.clown.toLowerCase() === key) html += '<span class="rank-crown" title="' + t('trophyClown') + '">🤡</span>';
  if (current.second && current.second.toLowerCase() === key) html += '<span class="rank-crown" title="' + t('trophySecond') + '">🥈</span>';
  if (current.killer && current.killer.toLowerCase() === key) html += '<span class="rank-crown" title="' + t('trophyKiller') + '">🗡️</span>';
  if (current.tank && current.tank.toLowerCase() === key) html += '<span class="rank-crown" title="' + t('trophyTank') + '">' + tankTrophyIcon() + '</span>';
  if (current.mastermind && current.mastermind.toLowerCase() === key) html += '<span class="rank-crown" title="' + t('trophyMastermind') + '">🧠</span>';
  if (current.princess && current.princess.toLowerCase() === key) html += '<span class="rank-crown" title="' + t('trophyPrincess') + '">💅</span>';
  return html;
}

// Résume les trophées d'une partie dans l'historique.
function historyTropheeHtml(trophees) {
  const current = normalizeTrophees(trophees);
  const lines = [];
  if (current.clown) lines.push('<p>🤡 ' + escapeHtml(t('trophyClown') + ' : ' + current.clown) + '</p>');
  if (current.second) lines.push('<p>🥈 ' + escapeHtml(t('trophySecond') + ' : ' + current.second) + '</p>');
  if (current.killer) lines.push('<p>🗡️ ' + escapeHtml(t('trophyKiller') + ' : ' + current.killer) + '</p>');
  if (current.tank) lines.push('<p>' + tankTrophyIcon() + ' ' + escapeHtml(t('trophyTank') + ' : ' + current.tank) + '</p>');
  if (current.mastermind) lines.push('<p>🧠 ' + escapeHtml(t('trophyMastermind') + ' : ' + current.mastermind) + '</p>');
  if (current.princess) lines.push('<p>💅 ' + escapeHtml(t('trophyPrincess') + ' : ' + current.princess) + '</p>');
  return lines.join('');
}

// Dessine le tableau du classement général.
function paintRanking(players) {
  const body = document.getElementById('rankingBody');
  if (!body) return;
  body.innerHTML = rankingRows(players);
  paintRankingSortHeaders();
}

let rankingGuilds = [];
let rankingPlayers = [];
let rankingSortKey = 'score';
let rankingSortDir = 'desc';
let guildMemberTarget = -1;

// Dessine un classement pour chaque guilde, sous le classement général.
function paintGuildRankings(guilds) {
  const box = document.getElementById('guildRankings');
  if (!box) return;
  rankingGuilds = guilds || [];
  if (!rankingGuilds.length) {
    box.innerHTML = '<h2 class="page-heading">' + t('rankingGuilds') + '</h2><p class="guild-empty">' + t('guildEmpty') + '</p>';
    return;
  }
  box.innerHTML = '<h2 class="page-heading">' + t('rankingGuilds') + '</h2>' + rankingGuilds.map((guild, index) => {
    const rows = guild.membres.length
      ? rankingRows(guild.membres, guild.trophees)
      : '<tr><td class="ranking-empty" colspan="4">' + t('guildNoPlayers') + '</td></tr>';
    return '<section class="guild-ranking">' +
      '<div class="guild-ranking-head">' +
      '<h3>' + escapeHtml(guild.emoji + ' ' + guild.nom + ' ' + guild.emoji) + '</h3>' +
      '<button class="guild-add" type="button" onclick="openGuildMemberPopup(' + index + ')" aria-label="' + t('guildAddMember') + '">+</button>' +
      '</div>' +
      '<table class="ranking"><thead><tr>' +
      '<th>' + t('rank') + '</th><th>' + t('player') + '</th>' + rankingSortHeader('score', 'score', 'sortWins') + rankingSortHeader('tokens', 'tokens', 'sortTokens') +
      '</tr></thead><tbody>' + rows + '</tbody></table></section>';
  }).join('');
}

// Ouvre la fenêtre pour ajouter un joueur dans une guilde.
function openGuildMemberPopup(index) {
  guildMemberTarget = index;
  const popup = document.getElementById('guildMemberPopup');
  const input = document.getElementById('guildMemberName');
  if (!popup) return;
  popup.classList.remove('hidden');
  if (input) {
    input.value = '';
    input.focus();
  }
}

// Ferme la fenêtre d'ajout d'un joueur dans une guilde.
function closeGuildMemberPopup() {
  const popup = document.getElementById('guildMemberPopup');
  if (popup) popup.classList.add('hidden');
  guildMemberTarget = -1;
}

// Ajoute un joueur dans la guilde choisie, avec un score de zéro.
function addGuildMember() {
  const input = document.getElementById('guildMemberName');
  const nom = input ? input.value.trim() : '';
  if (!nom) {
    showToast(t('needName'));
    return;
  }
  const target = rankingGuilds[guildMemberTarget];
  if (!target) return;
  Promise.all([loadPlayers(), loadGuilds()]).then(([players, guilds]) => {
    const guild = guilds.find(item => item.id === target.id) || guilds.find(item => item.nom.toLowerCase() === target.nom.toLowerCase());
    if (!guild) return Promise.reject(new Error('guilde manquante'));
    if (guild.membres.some(member => member.nom.toLowerCase() === nom.toLowerCase())) {
      showToast(t('guildMemberExists'));
      return;
    }
    guild.membres.push({ nom, score: 0, jetons: 0 });
    if (!players.some(player => player.nom.toLowerCase() === nom.toLowerCase())) {
      players.push({ nom, score: 0, jetons: 0 });
    }
    return savePlayers(players).then(() => saveGuilds(guilds)).then(() => {
      closeGuildMemberPopup();
      showToast(t('guildMemberAdded'));
    });
  }).catch(() => showToast(t('guildMemberFail')));
}

// Affiche le classement général et les classements de guildes.
function paintRankingPage(players, guilds) {
  rankingPlayers = players || [];
  rankingGuilds = guilds || [];
  paintRanking(rankingPlayers);
  paintGuildRankings(rankingGuilds);
}

// Charge puis affiche le classement.
function renderRanking() {
  if (!document.getElementById('rankingBody')) return;
  Promise.all([loadPlayers(), loadGuilds()]).then(([players, guilds]) => paintRankingPage(players, guilds));
}

// Écoute le classement en direct.
function listenRanking() {
  if (!document.getElementById('rankingBody')) return;
  const memberName = document.getElementById('guildMemberName');
  if (memberName) {
    memberName.addEventListener('keydown', event => {
      if (event.key === 'Enter') addGuildMember();
    });
  }
  if (!db) {
    paintRankingPage(DEFAULT_PLAYERS, []);
    return;
  }
  authReady.then(() => {
    playersRef().onSnapshot(doc => {
      const data = doc.exists && doc.data() ? doc.data() : {};
      const stored = normalizePlayers(data.joueurs);
      const guilds = normalizeGuilds(data.guildes);
      if (!stored.length) {
        loadPlayers().then(players => paintRankingPage(players, guilds));
        return;
      }
      if (applyDemoScores(stored)) {
        savePlayers(stored).then(() => paintRankingPage(stored, guilds));
        return;
      }
      paintRankingPage(stored, guilds);
    }, () => renderRanking());
  }).catch(() => renderRanking());
}

// Ouvre la fenêtre d'annonce du vainqueur.
function openWinner() {
  selectedWinner = null;
  selectedGuild = null;
  selectedGuildEmoji = GUILD_EMOJIS[0];
  const box = document.getElementById('winnerNewBox');
  const input = document.getElementById('winnerNewName');
  const guildBox = document.getElementById('guildNewBox');
  const guildName = document.getElementById('guildNewName');
  const guildEmoji = document.getElementById('guildNewEmoji');
  if (box) box.classList.add('hidden');
  if (input) input.value = '';
  if (guildBox) guildBox.classList.add('hidden');
  if (guildName) guildName.value = '';
  if (guildEmoji) guildEmoji.value = '';
  fillGuildEmojiPick();
  const advanced = document.getElementById('advancedResults');
  if (advanced) advanced.open = false;
  const tokens = document.getElementById('tokenResults');
  if (tokens) tokens.open = false;
  winnerTokenNames = [];
  winnerTokenCounts = {};
  fillWinnerTokens();
  if (typeof pendingConfigRating !== 'undefined') pendingConfigRating = 0;
  if (typeof fillConfigRating === 'function') fillConfigRating();
  ['trophyClown', 'trophySecond', 'trophyKiller', 'trophyTank', 'trophyMastermind', 'trophyPrincess'].forEach(id => {
    const select = document.getElementById(id);
    if (select) select.value = '';
  });
  document.getElementById('winnerPopup').classList.remove('hidden');
  Promise.all([loadPlayers(), loadGuilds()]).then(([players, guilds]) => {
    winnerPlayers = players;
    winnerGuilds = guilds;
    fillWinnerSelect(players);
    fillGuildSelect(guilds);
    fillTrophySelects(players, guilds);
    fillWinnerTokens();
  });
}

// Affiche le champ de nouveau nom si besoin.
function onWinnerSelect() {
  const select = document.getElementById('winnerSelect');
  const box = document.getElementById('winnerNewBox');
  const input = document.getElementById('winnerNewName');
  if (!select || !box) return;
  const adding = select.value === ADD_PLAYER;
  box.classList.toggle('hidden', !adding);
  selectedWinner = adding ? null : select.value;
  fillTrophySelects(winnerPlayers, winnerGuilds);
  fillWinnerTokens();
  if (adding && input) input.focus();
}

// Affiche le formulaire de création de guilde si besoin.
function onGuildSelect() {
  const select = document.getElementById('guildSelect');
  const box = document.getElementById('guildNewBox');
  const input = document.getElementById('guildNewName');
  if (!select || !box) return;
  const adding = select.value === ADD_GUILD;
  box.classList.toggle('hidden', !adding);
  selectedGuild = adding ? null : select.value;
  fillTrophySelects(winnerPlayers, winnerGuilds);
  fillWinnerTokens();
  if (adding) {
    fillGuildEmojiPick();
    if (input) input.focus();
  }
}

// Ajoute un nouveau joueur au classement.
function addWinnerName() {
  const input = document.getElementById('winnerNewName');
  const nom = input ? input.value.trim() : '';
  if (!nom) {
    showToast(t('needName'));
    return;
  }
  loadPlayers().then(players => {
    const existing = players.find(p => p.nom.toLowerCase() === nom.toLowerCase());
    if (existing) {
      fillWinnerSelect(players, existing.nom);
      if (input) input.value = '';
      return;
    }
    players.push({ nom, score: 0, jetons: 0 });
    return savePlayers(players).then(() => {
      winnerPlayers = players;
      fillWinnerSelect(players, nom);
      if (input) input.value = '';
      renderRanking();
    });
  }).catch(() => showToast(t('addNameFail')));
}

// Crée une nouvelle guilde avec un nom et un emoji.
function addGuild() {
  const input = document.getElementById('guildNewName');
  const custom = document.getElementById('guildNewEmoji');
  const nom = input ? input.value.trim() : '';
  const emoji = ((custom && custom.value.trim()) || selectedGuildEmoji || '').trim();
  if (!nom) {
    showToast(t('needGuild'));
    return;
  }
  if (!emoji) {
    showToast(t('needGuildEmoji'));
    return;
  }
  loadGuilds().then(guilds => {
    const existing = guilds.find(g => g.nom.toLowerCase() === nom.toLowerCase());
    if (existing) {
      fillGuildSelect(guilds, existing.nom);
      if (input) input.value = '';
      if (custom) custom.value = '';
      return;
    }
    guilds.push({ id: 'guilde-' + Date.now().toString(36), nom, emoji, membres: [] });
    return saveGuilds(guilds).then(() => {
      fillGuildSelect(guilds, nom);
      if (input) input.value = '';
      if (custom) custom.value = '';
      renderRanking();
    });
  }).catch(() => showToast(t('addGuildFail')));
}

// Ferme la fenêtre du vainqueur.
function closeWinner() {
  const popup = document.getElementById('winnerPopup');
  if (popup) popup.classList.add('hidden');
}

// Enregistre le vainqueur, la guilde, les scores et l'historique.
function confirmWinner() {
  const select = document.getElementById('winnerSelect');
  const guildSelect = document.getElementById('guildSelect');
  if (select && select.value && select.value !== ADD_PLAYER) selectedWinner = select.value;
  if (guildSelect && guildSelect.value && guildSelect.value !== ADD_GUILD) selectedGuild = guildSelect.value;
  if (!selectedWinner) {
    showToast(t('choosePlayer'));
    return;
  }
  if (!selectedGuild) {
    showToast(t('chooseGuild'));
    return;
  }
  const winnerName = selectedWinner;
  const guildName = selectedGuild;
  let chosenGuild = null;
  Promise.all([loadPlayers(), loadGuilds()]).then(([players, guilds]) => {
    const player = players.find(item => item.nom.toLowerCase() === winnerName.toLowerCase());
    if (player) player.score += 1;
    else players.push({ nom: winnerName, score: 1, jetons: 0 });
    chosenGuild = guilds.find(item => item.nom.toLowerCase() === guildName.toLowerCase()) || null;
    if (!chosenGuild) return Promise.reject(new Error('guilde manquante'));
    addGuildWin(guilds, guildName, winnerName);
    chosenGuild = guilds.find(item => item.nom.toLowerCase() === guildName.toLowerCase()) || chosenGuild;
    applyWinnerTokens(players, chosenGuild, readWinnerTokens());
    setGuildTrophees(chosenGuild, {
      clown: readTrophySelect('trophyClown'),
      second: readTrophySelect('trophySecond'),
      killer: readTrophySelect('trophyKiller'),
      tank: readTrophySelect('trophyTank'),
      mastermind: readTrophySelect('trophyMastermind'),
      princess: readTrophySelect('trophyPrincess')
    });
    return savePlayers(players).then(() => saveGuilds(guilds));
  }).then(() => {
    return saveHistoryEntry(winnerName, chosenGuild).catch(() => showToast(t('historyFail')));
  }).then(() => {
    if (typeof saveActiveConfigRating !== 'function') return;
    return saveActiveConfigRating().catch(() => showToast(t('presetRateFail')));
  }).then(() => {
    const announce = document.getElementById('winnerAnnounce');
    announce.textContent = t('winner') + ' ' + winnerName;
    announce.dataset.winner = winnerName;
    announce.classList.remove('hidden');
    closeWinner();
  }).catch(() => showToast(t('scoreFail')));
}

// Affiche un message court en haut de l'écran.
function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 5000);
}

// Encode l'état de la partie pour le lien de partage.
function encodeGame() {
  return btoa(unescape(encodeURIComponent(JSON.stringify(gameState()))));
}

// Décode un lien de partie.
function decodeGame(raw) {
  const data = JSON.parse(decodeURIComponent(escape(atob(raw))));
  if (!data || !Array.isArray(data.counts) || !Array.isArray(data.left)) return null;
  return data;
}

// Construit le lien de la partie en cours.
function gameLink() {
  return location.origin + location.pathname + '#partie=' + encodeGame();
}

// Met à jour l'adresse de la page avec le lien de partie.
function publishGameLink() {
  history.replaceState(null, '', gameLink());
}

// Affiche la fenêtre du lien à copier.
function showShare() {
  document.getElementById('shareLink').value = gameLink();
  document.getElementById('sharePopup').classList.remove('hidden');
}

// Ferme la fenêtre de partage.
function closeShare() {
  document.getElementById('sharePopup').classList.add('hidden');
}

// Copie un texte quand le presse-papiers moderne n'est pas disponible.
function fallbackCopy(text) {
  const input = document.createElement('textarea');
  input.value = text;
  input.setAttribute('readonly', '');
  input.style.position = 'fixed';
  input.style.top = '0';
  input.style.left = '-9999px';
  document.body.appendChild(input);
  input.focus();
  input.select();
  input.setSelectionRange(0, text.length);
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
  document.body.removeChild(input);
  return ok;
}

// Copie un texte dans le presse-papiers.
function copyText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text).then(() => true).catch(() => fallbackCopy(text));
  }
  return Promise.resolve(fallbackCopy(text));
}

// Copie le lien affiché dans la fenêtre de partage.
function copyShareLink() {
  const link = document.getElementById('shareLink').value || gameLink();
  copyText(link).then(ok => showToast(ok ? t('linkCopied') : link));
}

// Démarre le partage et copie le lien de la partie.
function copyLink() {
  if (current === 'setup' && !startGame()) return;
  else if (current === 'game') publishGameLink();
  const link = gameLink();
  copyText(link).then(ok => showToast(ok ? t('linkCopied') : link));
}

// Construit le générateur de QR code chargé dans la page.
function qrFactory() {
  return typeof qrcode === 'function' ? qrcode : null;
}

// Affiche le QR code du lien de la partie.
function openQrLink() {
  if (current === 'game') publishGameLink();
  const popup = document.getElementById('qrPopup');
  const box = document.getElementById('qrBox');
  if (!popup || !box) return;
  const link = gameLink();
  const makeQr = qrFactory();
  try {
    if (!makeQr) throw new Error('qr');
    const qr = makeQr(0, 'M');
    qr.addData(link);
    qr.make();
    box.innerHTML = qr.createImgTag(5, 8);
  } catch (e) {
    box.innerHTML = '<p>' + t('qrFail') + '</p>';
  }
  popup.classList.remove('hidden');
}

// Ferme la fenêtre du QR code.
function closeQrLink() {
  const popup = document.getElementById('qrPopup');
  if (popup) popup.classList.add('hidden');
}

// Ouvre une partie à partir d'un lien reçu.
function applySharedGame(raw) {
  try {
    const text = String(raw || '').trim();
    const marker = '#partie=';
    const at = text.indexOf(marker);
    const payload = at >= 0 ? text.slice(at + marker.length) : text;
    const data = decodeGame(payload);
    if (!data) return false;
    counts = padCounts(data.counts);
    left = padCounts(data.left);
    drawnEvent = Number.isInteger(data.drawnEvent) ? data.drawnEvent : null;
    seenEvents = padSeenEvents(data.seenEvents);
    rememberEvent(drawnEvent);
    if (typeof activeConfigId !== 'undefined') activeConfigId = String(data.configId || '');
    gameId = data.id || gameId || newGameId();
    save();
    publishGameLink();
    listenGame();
    ensureGameDoc();
    show('game');
    return true;
  } catch (e) {
    return false;
  }
}

// Rejoint la partie collée dans le champ de lien.
function joinGame() {
  if (!applySharedGame(document.getElementById('joinInput').value)) showToast(t('badLink'));
}

// Ouvre la partie si l'adresse contient un lien de partage.
function openSharedGame() {
  if (location.hash.indexOf('#partie=') === 0) applySharedGame(location.href);
}

window.addEventListener('hashchange', openSharedGame);

// Revient en arrière après un geste de balayage.
function swipeBack() {
  if (!document.getElementById('home')) {
    location.href = (document.getElementById('historyList') || document.getElementById('faqList')) ? 'patch-menu.html' : 'index.html';
    return;
  }
  if (current === 'home') return;
  const sharePopup = document.getElementById('sharePopup');
  if (sharePopup && !sharePopup.classList.contains('hidden')) return;
  const winnerPopup = document.getElementById('winnerPopup');
  if (winnerPopup && !winnerPopup.classList.contains('hidden')) return;
  const presetPopup = document.getElementById('presetPopup');
  if (presetPopup && !presetPopup.classList.contains('hidden')) {
    if (typeof closePresetPopup === 'function') closePresetPopup();
    return;
  }
  const saveConfigPopup = document.getElementById('saveConfigPopup');
  if (saveConfigPopup && !saveConfigPopup.classList.contains('hidden')) {
    if (typeof closeSaveConfigPopup === 'function') closeSaveConfigPopup();
    return;
  }
  const prev = navStack.pop() || (current === 'rulesPage' || current === 'gameRulesPage' ? backTo : 'home');
  goingBack = true;
  show(prev);
  goingBack = false;
}

let gesture = null;

// Indique si la page est déjà tout en haut.
function pageAtTop() {
  return (window.scrollY || document.documentElement.scrollTop || 0) <= 0;
}

// Affiche ou masque l'indication de tirer pour actualiser.
function setPullHint(on, ready) {
  const hint = document.getElementById('pullHint');
  if (!hint) return;
  hint.classList.toggle('hidden', !on);
  hint.textContent = ready ? t('release') : t('pull');
}

document.addEventListener('touchstart', e => {
  if (e.touches.length !== 1) { gesture = null; return; }
  const t = e.touches[0];
  gesture = { x: t.clientX, y: t.clientY, axis: null, pull: 0, dx: 0, atTop: pageAtTop() };
}, { passive: true });

document.addEventListener('touchmove', e => {
  if (!gesture || e.touches.length !== 1) return;
  const t = e.touches[0];
  const dx = t.clientX - gesture.x;
  const dy = t.clientY - gesture.y;
  gesture.dx = dx;
  if (!gesture.axis && (Math.abs(dx) > 12 || Math.abs(dy) > 12)) {
    gesture.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
  }
  const sharePopup = document.getElementById('sharePopup');
  if (gesture.axis === 'y' && current === 'game' && gesture.atTop && dy > 0 && sharePopup && sharePopup.classList.contains('hidden')) {
    gesture.pull = dy;
    setPullHint(true, dy >= 70);
  } else if (gesture.axis !== 'y') {
    setPullHint(false, false);
  }
}, { passive: true });

document.addEventListener('touchend', () => {
  if (!gesture) return;
  const axis = gesture.axis;
  const pull = gesture.pull;
  const dx = gesture.dx;
  gesture = null;
  setPullHint(false, false);
  if (axis === 'y' && current === 'game' && pull >= 70) {
    location.reload();
    return;
  }
  if (axis === 'x' && dx >= 70) swipeBack();
}, { passive: true });

document.addEventListener('touchcancel', () => {
  gesture = null;
  setPullHint(false, false);
}, { passive: true });

if (document.getElementById('home')) {
  const saved = localStorage.getItem('loveletter');
  if (saved) { const s = JSON.parse(saved); counts = padCounts(s.counts); left = padCounts(s.left); drawnEvent = Number.isInteger(s.drawnEvent) ? s.drawnEvent : null; seenEvents = padSeenEvents(s.seenEvents); rememberEvent(drawnEvent); gameId = s.gameId || null; if (typeof activeConfigId !== 'undefined') activeConfigId = String(s.configId || ''); }
  openSharedGame();
  setHomeZoomLock(document.body.classList.contains('home-screen'));
  document.addEventListener('gesturestart', preventHomePinch, { passive: false });
  document.addEventListener('gesturechange', preventHomePinch, { passive: false });
  document.addEventListener('touchmove', e => {
    if (document.body.classList.contains('home-screen') && e.touches.length > 1) e.preventDefault();
  }, { passive: false });
}
// Autorise l'actualisation par geste seulement sur mobile.
function rankingPullEnabled() {
  return !!document.getElementById('rankingBody') && window.matchMedia('(max-width: 700px)').matches && (navigator.maxTouchPoints > 0 || 'ontouchstart' in window);
}

// Affiche ou masque l'indicateur d'actualisation du classement.
function setRankRefresh(on) {
  const box = document.getElementById('rankRefresh');
  if (box) box.classList.toggle('hidden', !on);
}

// Relit le classement après le geste mobile.
function refreshRankingFromPull() {
  if (!document.getElementById('rankingBody')) return Promise.resolve();
  setRankRefresh(true);
  const started = Date.now();
  return Promise.all([loadPlayers(), loadGuilds()]).then(([players, guilds]) => {
    paintRankingPage(players, guilds);
  }).catch(() => {}).then(() => {
    const wait = Math.max(0, 450 - (Date.now() - started));
    return new Promise(resolve => setTimeout(resolve, wait));
  }).then(() => setRankRefresh(false));
}

let rankPull = null;
let rankRefreshing = false;

// Gestes mobiles du classement : tirer vers le bas pour relire les scores.
document.addEventListener('touchstart', e => {
  if (!rankingPullEnabled() || rankRefreshing || e.touches.length !== 1) { rankPull = null; return; }
  const t = e.touches[0];
  rankPull = { x: t.clientX, y: t.clientY, axis: null, pull: 0, atTop: pageAtTop() };
}, { passive: true });

document.addEventListener('touchmove', e => {
  if (!rankPull || !rankingPullEnabled() || e.touches.length !== 1) return;
  const t = e.touches[0];
  const dx = t.clientX - rankPull.x;
  const dy = t.clientY - rankPull.y;
  if (!rankPull.axis && (Math.abs(dx) > 12 || Math.abs(dy) > 12)) {
    rankPull.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
  }
  if (rankPull.axis === 'y' && rankPull.atTop && dy > 0) {
    rankPull.pull = dy;
    setRankRefresh(dy >= 24);
  } else if (rankPull.axis !== 'y') {
    setRankRefresh(false);
  }
}, { passive: true });

document.addEventListener('touchend', () => {
  if (!rankPull) return;
  const pull = rankPull.pull;
  const axis = rankPull.axis;
  rankPull = null;
  if (axis === 'y' && pull >= 70 && rankingPullEnabled() && !rankRefreshing) {
    rankRefreshing = true;
    refreshRankingFromPull().then(() => { rankRefreshing = false; });
    return;
  }
  if (!rankRefreshing) setRankRefresh(false);
}, { passive: true });

document.addEventListener('touchcancel', () => {
  rankPull = null;
  if (!rankRefreshing) setRankRefresh(false);
}, { passive: true });

let playerSheetName = '';
let playerSheetPlayers = [];
let playerSheetGuilds = [];
let playerSheetHistory = [];
const PLAYER_RECENT_PAGE = 10;
let playerRecentShown = PLAYER_RECENT_PAGE;

// Lit le nom du joueur demandé dans l'adresse de la fiche.
function playerSheetQueryName() {
  const params = new URLSearchParams(location.search);
  return String(params.get('nom') || '').trim();
}

// Indique si un nom correspond au joueur de la fiche.
function playerSheetMatch(name) {
  return String(name || '').trim().toLowerCase() === playerSheetName.toLowerCase();
}

// Compte les trophées obtenus par le joueur dans l'historique.
function playerTrophyCounts(entries) {
  const keys = ['clown', 'second', 'killer', 'tank', 'mastermind', 'princess'];
  const counts = {};
  keys.forEach(key => { counts[key] = 0; });
  entries.forEach(entry => {
    const trophees = normalizeTrophees(entry.trophees);
    keys.forEach(key => {
      if (playerSheetMatch(trophees[key])) counts[key] += 1;
    });
  });
  return counts;
}

// Retourne les dernières parties où le joueur a gagné ou reçu un trophée.
function playerRecentGames(entries) {
  return entries.filter(entry => {
    if (playerSheetMatch(entry.gagnant)) return true;
    const trophees = normalizeTrophees(entry.trophees);
    return ['clown', 'second', 'killer', 'tank', 'mastermind', 'princess'].some(key => playerSheetMatch(trophees[key]));
  });
}

// Affiche les 10 parties suivantes de la fiche joueur.
function showMorePlayerGames() {
  playerRecentShown += PLAYER_RECENT_PAGE;
  paintPlayerSheet();
}

// Dessine la fiche du joueur.
function paintPlayerSheet() {
  const box = document.getElementById('playerSheet');
  if (!box) return;
  if (!playerSheetName) {
    box.innerHTML = '<p class="history-empty">' + t('playerMissing') + '</p>';
    return;
  }
  const player = playerSheetPlayers.find(item => playerSheetMatch(item.nom));
  const guilds = playerSheetGuilds.filter(guild => guild.membres.some(member => playerSheetMatch(member.nom)));
  if (!player && !guilds.length) {
    box.innerHTML = '<p class="history-empty">' + t('playerMissing') + '</p>';
    return;
  }
  const wins = player ? player.score : 0;
  const tokens = player ? tokenCount(player) : 0;
  const current = [];
  guilds.forEach(guild => {
    const marks = trophyMarks(playerSheetName, guild.trophees);
    if (marks) current.push('<p>' + escapeHtml(guild.emoji + ' ' + guild.nom) + ' ' + marks + '</p>');
  });
  const obtained = playerTrophyCounts(playerSheetHistory);
  const obtainedHtml = [
    ['clown', '🤡', 'trophyClown'],
    ['second', '🥈', 'trophySecond'],
    ['killer', '🗡️', 'trophyKiller'],
    ['tank', tankTrophyIcon(), 'trophyTank'],
    ['mastermind', '🧠', 'trophyMastermind'],
    ['princess', '💅', 'trophyPrincess']
  ].map(([key, icon, label]) => '<p>' + icon + ' ' + escapeHtml(t(label)) + ' : ' + obtained[key] + '</p>').join('');
  const guildHtml = guilds.length
    ? guilds.map(guild => {
      const member = guild.membres.find(item => playerSheetMatch(item.nom));
      return '<p>' + escapeHtml(guild.emoji + ' ' + guild.nom) + ' · ' + t('score') + ' ' + (member ? member.score : 0) + ' · ' + t('tokens') + ' ' + (member ? tokenCount(member) : 0) + '</p>';
    }).join('')
    : '<p>' + t('adminNoGuild') + '</p>';
  const allRecent = playerRecentGames(playerSheetHistory);
  const recent = allRecent.slice(0, playerRecentShown);
  const recentHtml = recent.length
    ? '<div class="player-games">' + recent.map(entry =>
      '<article class="history-card">' +
        '<p><b>' + t('historyDate') + '</b> ' + escapeHtml(formatHistoryDate(entry.date)) + '</p>' +
        '<p><b>' + t('historyWinner') + '</b> ' + escapeHtml(entry.gagnant || '') + '</p>' +
        (entry.guilde ? '<p><b>' + t('guild') + '</b> ' + escapeHtml((entry.emoji ? entry.emoji + ' ' : '') + entry.guilde) + '</p>' : '') +
        historyConfigHtml(entry) +
        historyTropheeHtml(entry.trophees) +
      '</article>'
    ).join('') + '</div>' +
      (allRecent.length > recent.length
        ? '<button class="big ghost" type="button" onclick="showMorePlayerGames()">' + t('playerShowMore') + '</button>'
        : '')
    : '<p class="history-empty">' + t('playerNoGames') + '</p>';
  box.innerHTML =
    '<h2 class="page-heading">' + escapeHtml(player ? player.nom : playerSheetName) + '</h2>' +
    '<div class="player-stats">' +
      '<p><b>' + t('score') + '</b> ' + wins + '</p>' +
      '<p><b>' + t('tokens') + '</b> ' + tokens + '</p>' +
    '</div>' +
    '<h3 class="rules-section">' + t('playerGuilds') + '</h3>' + guildHtml +
    '<h3 class="rules-section">' + t('playerCurrentTrophies') + '</h3>' + (current.length ? current.join('') : '<p>' + t('playerNoTrophy') + '</p>') +
    '<h3 class="rules-section">' + t('playerTrophiesWon') + '</h3>' + obtainedHtml +
    '<h3 class="rules-section">' + t('playerRecentGames') + '</h3>' + recentHtml;
}

// Charge le classement, les guildes et l'historique pour la fiche joueur.
function loadPlayerSheet() {
  const box = document.getElementById('playerSheet');
  if (!box) return;
  playerSheetName = playerSheetQueryName();
  playerRecentShown = PLAYER_RECENT_PAGE;
  box.innerHTML = '<p class="history-empty">' + t('loading') + '</p>';
  const historyLoad = db
    ? authReady.then(() => historyRef().orderBy('date', 'desc').get()).then(snapshot => {
      const entries = [];
      snapshot.forEach(doc => entries.push(doc.data() || {}));
      return entries;
    })
    : Promise.resolve([]);
  Promise.all([loadPlayers(), loadGuilds(), historyLoad]).then(([players, guilds, entries]) => {
    playerSheetPlayers = players || [];
    playerSheetGuilds = guilds || [];
    playerSheetHistory = (entries || []).slice().sort((a, b) => historyDateValue(b.date) - historyDateValue(a.date));
    paintPlayerSheet();
  }).catch(() => {
    box.innerHTML = '<p class="history-empty">' + t('historyLoadFail') + '</p>';
  });
}

if (document.getElementById('rankingBody')) listenRanking();
if (document.getElementById('historyList')) listenHistory();
if (document.getElementById('playerSheet')) loadPlayerSheet();

// Quand la langue change, les écrans déjà affichés sont redessinés.
window.addEventListener('loveletter-lang', () => {
  const setupList = document.getElementById('setupList');
  if (setupList && setupList.dataset.ready) {
    delete setupList.dataset.ready;
    renderSetup(true);
  }
  const gameList = document.getElementById('gameList');
  if (gameList) {
    delete gameList.dataset.key;
    if (current === 'game') renderGame();
  }
  if (current === 'rulesPage') {
    const base = ROLES.slice().reverse().map(r => rulesCard(r)).join('');
    const ext = EXT_V2.map(r => rulesCard(r, ' · x' + r.qty)).join('');
    const events = EVENTS.map(r => rulesCard(r)).join('');
    document.getElementById('rulesList').innerHTML =
      '<h3 class="rules-section">' + t('baseGame') + '</h3>' + base +
      '<h3 class="rules-section">' + t('expansion') + '</h3>' + ext +
      '<h3 class="rules-section">' + t('events') + '</h3>' + events;
  }
  if (current === 'gameRulesPage') renderGameRulesPage();
  const announce = document.getElementById('winnerAnnounce');
  if (announce && announce.dataset.winner) announce.textContent = t('winner') + ' ' + announce.dataset.winner;
  const select = document.getElementById('winnerSelect');
  if (select && select.options.length) {
    const add = select.querySelector('option[value="' + ADD_PLAYER + '"]');
    if (add) add.textContent = t('addName');
  }
  const guildSelect = document.getElementById('guildSelect');
  if (guildSelect && guildSelect.options.length) {
    const addGuildOption = guildSelect.querySelector('option[value="' + ADD_GUILD + '"]');
    if (addGuildOption) addGuildOption.textContent = t('addGuild');
  }
  if (document.getElementById('trophyClown')) fillTrophySelects(winnerPlayers, winnerGuilds);
  if (document.getElementById('rankingBody')) renderRanking();
  if (document.getElementById('historyList')) paintHistory(historyEntries);
  if (document.getElementById('playerSheet')) paintPlayerSheet();
  const banner = document.getElementById('historyBanner');
  if (banner && banner.dataset.winner && !banner.classList.contains('hidden')) {
    banner.textContent = banner.dataset.winner + ' ' + t('historyWon');
  }
});
