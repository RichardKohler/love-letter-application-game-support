// Préconfigurations de paquet : enregistrement, filtres et chargement.
const CONFIG_KEY = 'loveletter-configs';
const CONFIG_SYMBOLS = ['🛡️', '⚔️', '👑', '🏰', '🐉', '🦁', '🐺', '🦅', '🔥', '⭐', '🌙', '💎', '🎯', '🎲', '🃏', '🍀', '🌹', '🦊', '🦉', '🎭', '🦄'];
const CONFIG_MIN_PLAYERS = 2;
const CONFIG_MAX_PLAYERS = 12;

let deckConfigs = [];
let configCounts = typeof ALL !== 'undefined' ? ALL.map(() => 0) : [];
let configEventsOpen = false;
let configBaseSetupOpen = true;
let configExtSetupOpen = true;
let configSymbol = CONFIG_SYMBOLS[0];
let configPlayersMin = 2;
let configPlayersMax = 4;
let presetPlayers = 4;
let presetBase = true;
let presetExtension = false;
let presetEvents = false;
let savedConfigPlayers = 0;
let savedConfigBase = false;
let savedConfigExtension = false;
let savedConfigEvents = false;
let savedConfigSort = 'saved';
let gameConfigSymbol = CONFIG_SYMBOLS[0];
let gameConfigPlayersMin = 2;
let gameConfigPlayersMax = 4;
let pendingDeleteConfigId = '';
let editingConfigId = '';
let activeConfigId = '';
let pendingConfigRating = 0;

const configFirebase = {
  apiKey: "AIzaSyDew2krjYRsr4ka9OCTls-fjQPW1d5N0Kc",
  authDomain: "love-letter-game-support.firebaseapp.com",
  projectId: "love-letter-game-support",
  storageBucket: "love-letter-game-support.firebasestorage.app",
  messagingSenderId: "828437076769",
  appId: "1:828437076769:web:602d09f947c8e304083c60"
};

// Ouvre Firestore si la page de jeu ne l'a pas déjà fait.
function ensureConfigDb() {
  if (typeof db !== 'undefined' && db) return Promise.resolve(true);
  if (typeof firebase === 'undefined') return Promise.resolve(false);
  if (!firebase.apps.length) firebase.initializeApp(configFirebase);
  db = firebase.firestore();
  authReady = firebase.auth().signInAnonymously().then(() => true).catch(() => false);
  return authReady;
}

// Échappe un texte avant de l'afficher dans la page.
function configEscape(text) {
  return String(text).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

// Complète un tableau de compteurs si une ancienne config a moins de cartes.
function configPadCounts(arr) {
  const out = Array.isArray(arr) ? arr.slice(0, ALL.length) : [];
  while (out.length < ALL.length) out.push(0);
  return out.map(n => Math.max(0, Number(n) || 0));
}

// Indique si la config utilise au moins une carte du jeu de base.
function configUsesBase(counts) {
  return counts.slice(0, ROLES.length).some(n => n > 0);
}

// Indique si la config utilise au moins une carte de l'extension.
function configUsesExtension(counts) {
  return counts.slice(ROLES.length, EVENT_START).some(n => n > 0);
}

// Indique si la config utilise au moins un événement.
function configUsesEvents(counts) {
  return counts.slice(EVENT_START).some(n => n > 0);
}

// Garde seulement les notes valides, par demi-étoile, de 0,5 à 5.
function normalizeConfigNotes(list) {
  if (!Array.isArray(list)) return [];
  return list.map(n => Math.round(Number(n) * 2) / 2).filter(n => n >= 0.5 && n <= 5);
}

// Nettoie une préconfiguration lue en mémoire ou dans Firestore.
function normalizeConfig(item) {
  if (!item) return null;
  const nom = String(item.nom || '').trim();
  const symbole = String(item.symbole || '').trim();
  const joueursMin = Math.max(CONFIG_MIN_PLAYERS, Math.min(CONFIG_MAX_PLAYERS, Number(item.joueursMin) || CONFIG_MIN_PLAYERS));
  const joueursMax = Math.max(joueursMin, Math.min(CONFIG_MAX_PLAYERS, Number(item.joueursMax) || joueursMin));
  const counts = configPadCounts(item.counts);
  if (!nom || !symbole) return null;
  if (counts.slice(0, EVENT_START).reduce((a, b) => a + b, 0) === 0) return null;
  return {
    id: String(item.id || ('c' + Date.now().toString(36))),
    nom,
    symbole,
    joueursMin,
    joueursMax,
    counts,
    notes: normalizeConfigNotes(item.notes),
    base: configUsesBase(counts),
    extension: configUsesExtension(counts),
    events: configUsesEvents(counts)
  };
}

// Lit les préconfigurations déjà mémorisées dans le navigateur.
function readLocalConfigs() {
  try {
    const raw = JSON.parse(localStorage.getItem(CONFIG_KEY) || '[]');
    return (Array.isArray(raw) ? raw : []).map(normalizeConfig).filter(Boolean);
  } catch (e) {
    return [];
  }
}

// Mémorise les préconfigurations dans le navigateur.
function writeLocalConfigs(list) {
  localStorage.setItem(CONFIG_KEY, JSON.stringify(list));
}

// Charge les préconfigurations depuis Firestore, avec repli local.
function loadDeckConfigs() {
  const local = readLocalConfigs();
  deckConfigs = local;
  return ensureConfigDb().then(ok => {
    if (!ok || !db) return local;
    return authReady.then(() => db.collection('parties').doc('configurations').get()).then(doc => {
      const stored = doc.exists && doc.data() && Array.isArray(doc.data().configs) ? doc.data().configs : [];
      const remote = stored.map(normalizeConfig).filter(Boolean);
      deckConfigs = remote.length ? remote : local;
      writeLocalConfigs(deckConfigs);
      return deckConfigs;
    });
  }).catch(() => local);
}

// Enregistre la liste complète des préconfigurations.
function saveDeckConfigs(list) {
  deckConfigs = list.map(normalizeConfig).filter(Boolean);
  writeLocalConfigs(deckConfigs);
  return ensureConfigDb().then(ok => {
    if (!ok || !db) return deckConfigs;
    return authReady.then(() => db.collection('parties').doc('configurations').set({
      configs: deckConfigs,
      updatedAt: Date.now()
    })).then(() => deckConfigs);
  });
}

// Construit l'image d'une carte pour l'éditeur de configuration.
function configImgHtml(r) {
  if (r.image) return '<div class="img"><img src="' + r.image + '"></div>';
  return '<div class="img" style="background:' + (r.color || '#7a1f3d') + '"><div style="font-size:1.4rem">' + r.v + '</div></div>';
}

// Affiche une ligne de personnage dans l'éditeur.
function configSetupRow(r, i) {
  const card = locCard(r);
  const qty = r.qty ? ' (' + r.qty + ')' : '';
  return '<div class="role' + (configCounts[i] >= 1 ? ' picked' : '') + '" data-config-setup="' + i + '">' + configImgHtml(r) +
    '<div class="info"><b>' + r.v + ' · ' + card.name + qty + '</b></div>' +
    '<div class="ctrl"><button type="button" onclick="changeConfigCount(' + i + ',-1)">−</button><span data-config-count="' + i + '">' + configCounts[i] + '</span><button type="button" onclick="changeConfigCount(' + i + ',1)">+</button></div></div>';
}

// Affiche une ligne d'événement dans l'éditeur.
function configEventRow(r, i) {
  const card = locCard(r);
  return '<div class="role' + (configCounts[i] >= 1 ? ' picked' : '') + '" data-config-setup="' + i + '">' + configImgHtml(r) +
    '<div class="info"><b>' + r.v + ' · ' + card.name + '</b></div>' +
    '<input type="checkbox" data-config-event="' + i + '"' + (configCounts[i] > 0 ? ' checked' : '') + ' onchange="toggleConfigEvent(' + i + ', this.checked)" aria-label="' + t('enable') + ' ' + card.name + '"></div>';
}

// Dessine la grille de symboles.
function fillConfigSymbolPick() {
  const box = document.getElementById('configSymbolPick');
  if (!box) return;
  box.innerHTML = CONFIG_SYMBOLS.map(symbol =>
    '<button type="button" class="' + (symbol === configSymbol ? 'selected' : '') + '" onclick="chooseConfigSymbol(\'' + symbol + '\')" aria-label="' + symbol + '">' + symbol + '</button>'
  ).join('');
}

// Mémorise le symbole choisi.
function chooseConfigSymbol(symbol) {
  configSymbol = symbol;
  fillConfigSymbolPick();
}

// Met à jour l'affichage des bornes de joueurs.
function syncConfigPlayerRange() {
  const minEl = document.getElementById('configPlayersMin');
  const maxEl = document.getElementById('configPlayersMax');
  if (minEl) minEl.textContent = configPlayersMin;
  if (maxEl) maxEl.textContent = configPlayersMax;
}

// Change le minimum ou le maximum de joueurs.
function changeConfigPlayers(which, delta) {
  if (which === 'min') {
    configPlayersMin = Math.max(CONFIG_MIN_PLAYERS, Math.min(CONFIG_MAX_PLAYERS, configPlayersMin + delta));
    if (configPlayersMin > configPlayersMax) configPlayersMax = configPlayersMin;
  } else {
    configPlayersMax = Math.max(CONFIG_MIN_PLAYERS, Math.min(CONFIG_MAX_PLAYERS, configPlayersMax + delta));
    if (configPlayersMax < configPlayersMin) configPlayersMin = configPlayersMax;
  }
  syncConfigPlayerRange();
}

// Met à jour le panneau des événements de l'éditeur.
function syncConfigEventsPanel() {
  const body = document.getElementById('configEventsSetup');
  const master = document.getElementById('configEventsEnabled');
  if (master) master.checked = configEventsOpen;
  if (body) {
    body.classList.toggle('hidden', !configEventsOpen);
    EVENTS.forEach((_, n) => {
      const box = body.querySelector('[data-config-event="' + (EVENT_START + n) + '"]');
      if (box) box.checked = configEventsOpen && configCounts[EVENT_START + n] > 0;
    });
  }
}

// Active ou désactive les événements dans l'éditeur.
function toggleConfigEventsEnabled(on) {
  configEventsOpen = on;
  if (!on) {
    for (let i = EVENT_START; i < ALL.length; i++) configCounts[i] = 0;
  }
  syncConfigEventsPanel();
  renderConfigEditor();
}

// Coche ou décoche un événement.
function toggleConfigEvent(i, on) {
  if (!configEventsOpen) {
    configCounts[i] = 0;
    syncConfigEventsPanel();
    return;
  }
  configCounts[i] = on ? 1 : 0;
  renderConfigEditor();
}

// Change le nombre d'exemplaires d'une carte.
function changeConfigCount(i, delta) {
  configCounts[i] = Math.max(0, configCounts[i] + delta);
  renderConfigEditor();
}

// Donne le nombre de cartes choisies et le maximum d'une section de l'éditeur.
function configSectionCounts(section) {
  if (section === 'base') {
    return {
      count: configCounts.slice(0, ROLES.length).reduce((sum, n) => sum + n, 0),
      max: ROLES.reduce((sum, role) => sum + (role.qty || 0), 0)
    };
  }
  if (section === 'ext') {
    return {
      count: configCounts.slice(ROLES.length, EVENT_START).reduce((sum, n) => sum + n, 0),
      max: EXT_V2.reduce((sum, role) => sum + (role.qty || 1), 0)
    };
  }
  return {
    count: configCounts.slice(EVENT_START).reduce((sum, n) => sum + n, 0),
    max: EVENTS.length
  };
}

// Formate le titre d'une section avec le nombre de cartes choisies.
function configSectionTitle(section) {
  const label = section === 'base' ? t('baseGame') : (section === 'ext' ? t('setupExpansion') : t('events'));
  const counts = configSectionCounts(section);
  return label + ' (' + counts.count + '/' + counts.max + ')';
}

// Indique si toutes les cartes d'une section sont déjà au maximum.
function configSectionIsFullySelected(section) {
  if (section === 'base') return ROLES.every((role, i) => configCounts[i] >= (role.qty || 0));
  if (section === 'ext') return EXT_V2.every((role, i) => configCounts[ROLES.length + i] >= (role.qty || 1));
  return EVENTS.every((_, i) => configCounts[EVENT_START + i] >= 1);
}

// Met à jour les titres et les boutons de sélection des sections.
function paintConfigSectionHeads() {
  [['configSetupBase', 'base'], ['configSetupExt', 'ext'], ['configEventsHead', 'events']].forEach(([id, section]) => {
    const head = document.getElementById(id);
    if (!head) return;
    const title = head.querySelector('[data-section-title]');
    const btn = head.querySelector('.setup-select-all');
    if (title) title.textContent = configSectionTitle(section);
    if (btn) btn.textContent = t(configSectionIsFullySelected(section) ? 'deselectAll' : 'selectAllMax');
  });
}

// Sélectionne au maximum, ou désélectionne, toutes les cartes d'une section.
function toggleConfigSectionMax(section, event) {
  if (event) {
    event.preventDefault();
    event.stopPropagation();
  }
  const fill = !configSectionIsFullySelected(section);
  if (section === 'base') {
    ROLES.forEach((role, i) => { configCounts[i] = fill ? (role.qty || 0) : 0; });
  } else if (section === 'ext') {
    EXT_V2.forEach((role, i) => { configCounts[ROLES.length + i] = fill ? (role.qty || 1) : 0; });
  } else {
    if (fill) configEventsOpen = true;
    EVENTS.forEach((_, i) => { configCounts[EVENT_START + i] = fill ? 1 : 0; });
  }
  renderConfigEditor();
}

// Construit un bloc pliable de l'éditeur de préconfiguration.
function configSetupSection(id, title, body, open, section) {
  return '<details class="setup-section" id="' + id + '"' + (open ? ' open' : '') + ' ontoggle="onConfigSetupSectionToggle(this)">' +
    '<summary class="rules-section"><span data-section-title>' + title + '</span>' +
    '<button class="setup-select-all" type="button" onclick="toggleConfigSectionMax(\'' + section + '\', event)">' + t('selectAllMax') + '</button></summary>' +
    '<div class="setup-section-body">' + body + '</div></details>';
}

// Mémorise si le jeu de base ou l'extension est plié dans l'éditeur.
function onConfigSetupSectionToggle(el) {
  if (el.id === 'configSetupBase') configBaseSetupOpen = el.open;
  if (el.id === 'configSetupExt') configExtSetupOpen = el.open;
}

// Dessine l'éditeur de cartes de la page de création.
function renderConfigEditor() {
  const list = document.getElementById('configSetupList');
  if (!list) return;
  if (!list.dataset.ready) {
    const v2 = EXT_V2.map((r, i) => ({ r, i })).sort((a, b) => a.r.v - b.r.v || locCard(a.r).name.localeCompare(locCard(b.r).name, getLang()));
    list.innerHTML =
      configSetupSection('configSetupBase', configSectionTitle('base'), ROLES.map((r, i) => configSetupRow(r, i)).join(''), configBaseSetupOpen, 'base') +
      configSetupSection('configSetupExt', configSectionTitle('ext'), v2.map(({ r, i }) => configSetupRow(r, ROLES.length + i)).join(''), configExtSetupOpen, 'ext') +
      '<div class="events-head" id="configEventsHead"><input type="checkbox" id="configEventsEnabled" onchange="toggleConfigEventsEnabled(this.checked)"><h3 data-section-title>' + configSectionTitle('events') + '</h3>' +
      '<button class="setup-select-all" type="button" onclick="toggleConfigSectionMax(\'events\', event)">' + t('selectAllMax') + '</button></div>' +
      '<div id="configEventsSetup" class="hidden">' +
      EVENTS.map((r, i) => configEventRow(r, EVENT_START + i)).join('') +
      '</div>';
    list.dataset.ready = '1';
  } else {
    ALL.forEach((_, i) => {
      const span = list.querySelector('[data-config-count="' + i + '"]');
      if (span) span.textContent = configCounts[i];
      const row = list.querySelector('[data-config-setup="' + i + '"]');
      if (row) row.classList.toggle('picked', configCounts[i] >= 1);
    });
  }
  syncConfigEventsPanel();
  paintConfigSectionHeads();
  paintConfigDeckGraph();
  const total = configCounts.slice(0, EVENT_START).reduce((a, b) => a + b, 0);
  const totalEl = document.getElementById('configSetupTotal');
  if (totalEl) totalEl.textContent = total + ' ' + t('cardsInDeck');
}

// Dessine le graphe de répartition par numéro pour l'éditeur de préconfiguration.
function paintConfigDeckGraph() {
  const box = document.getElementById('configSetupGraph');
  if (!box) return;
  const totals = [];
  for (let v = 0; v <= 9; v++) totals[v] = 0;
  ALL.forEach((card, i) => {
    if (i >= EVENT_START) return;
    totals[card.v] += configCounts[i] || 0;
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

// Compte les cartes du paquet, sans les événements.
function configDeckSize(cfg) {
  return cfg.counts.slice(0, EVENT_START).reduce((sum, n) => sum + n, 0);
}

// Formate le nombre de cartes pour l'affichage compact d'une préconfiguration.
function configDeckSizeLabel(cfg) {
  const n = configDeckSize(cfg);
  return n + ' ' + t(n === 1 ? 'presetCardOne' : 'presetCards');
}

// Calcule la moyenne des notes d'une préconfiguration.
function configRatingAverage(cfg) {
  const notes = cfg && Array.isArray(cfg.notes) ? cfg.notes : [];
  if (!notes.length) return null;
  return notes.reduce((sum, n) => sum + n, 0) / notes.length;
}

// Dessine cinq étoiles, avec des demi-étoiles selon la note.
function configStarsHtml(value) {
  const score = Math.max(0, Math.min(5, Number(value) || 0));
  let html = '<span class="config-stars" aria-hidden="true">';
  for (let i = 1; i <= 5; i++) {
    const fill = score >= i ? 100 : (score >= i - 0.5 ? 50 : 0);
    html += '<span class="config-star"><span class="config-star-fill" style="width:' + fill + '%">★</span>★</span>';
  }
  return html + '</span>';
}

// Formate la note moyenne à afficher à côté du nombre de cartes.
function configRatingLabel(cfg) {
  const avg = configRatingAverage(cfg);
  if (avg == null) return configStarsHtml(0);
  const rounded = Math.round(avg * 10) / 10;
  const notes = Array.isArray(cfg.notes) ? cfg.notes : [];
  return configStarsHtml(rounded) + ' ' + rounded.toFixed(1) + ' (' + notes.length + ')';
}

// Construit la ligne compacte des filtres, suivie du nombre de cartes et de la note.
function configSummaryLine(cfg) {
  return t('presetPlayersRange') + ' ' + cfg.joueursMin + '–' + cfg.joueursMax +
    (cfg.base ? ' · ' + t('baseGame') : '') +
    (cfg.extension ? ' · ' + t('setupExpansion') : '') +
    (cfg.events ? ' · ' + t('events') : '') +
    ' · ' + configDeckSizeLabel(cfg) +
    ' · ' + configRatingLabel(cfg);
}

// Indique si une préconfiguration correspond aux filtres de la liste enregistrée.
function savedConfigMatches(cfg) {
  if (savedConfigPlayers && (savedConfigPlayers < cfg.joueursMin || savedConfigPlayers > cfg.joueursMax)) return false;
  if (savedConfigBase && !cfg.base) return false;
  if (savedConfigExtension && !cfg.extension) return false;
  if (savedConfigEvents && !cfg.events) return false;
  return true;
}

// Met à jour l'affichage des filtres de la liste enregistrée.
function syncSavedConfigFilters() {
  const playersEl = document.getElementById('savedConfigPlayers');
  const baseEl = document.getElementById('savedConfigBase');
  const extEl = document.getElementById('savedConfigExtension');
  const eventsEl = document.getElementById('savedConfigEvents');
  if (playersEl) playersEl.textContent = savedConfigPlayers ? String(savedConfigPlayers) : t('presetFilterAll');
  if (baseEl) baseEl.checked = savedConfigBase;
  if (extEl) extEl.checked = savedConfigExtension;
  if (eventsEl) eventsEl.checked = savedConfigEvents;
}

// Change le nombre de joueurs du filtre de la liste enregistrée.
function changeSavedConfigPlayers(delta) {
  if (!savedConfigPlayers) savedConfigPlayers = delta > 0 ? CONFIG_MIN_PLAYERS : 0;
  else {
    savedConfigPlayers += delta;
    if (savedConfigPlayers < CONFIG_MIN_PLAYERS) savedConfigPlayers = 0;
    if (savedConfigPlayers > CONFIG_MAX_PLAYERS) savedConfigPlayers = CONFIG_MAX_PLAYERS;
  }
  syncSavedConfigFilters();
  renderSavedConfigs();
}

// Active ou désactive un filtre de la liste enregistrée.
function toggleSavedConfigFilter(which, on) {
  if (which === 'base') savedConfigBase = on;
  if (which === 'extension') savedConfigExtension = on;
  if (which === 'events') savedConfigEvents = on;
  renderSavedConfigs();
}

// Trie les préconfigurations selon le choix de la liste enregistrée.
function sortedSavedConfigs(list) {
  if (savedConfigSort !== 'rating') return list;
  return list.slice().sort((a, b) => {
    const avgA = configRatingAverage(a);
    const avgB = configRatingAverage(b);
    if (avgA == null && avgB == null) return 0;
    if (avgA == null) return 1;
    if (avgB == null) return -1;
    return avgB - avgA;
  });
}

// Applique le tri choisi pour la liste enregistrée.
function onSavedConfigSort() {
  const select = document.getElementById('savedConfigSort');
  savedConfigSort = select && select.value === 'rating' ? 'rating' : 'saved';
  renderSavedConfigs();
}

// Affiche les préconfigurations déjà enregistrées.
function renderSavedConfigs() {
  const box = document.getElementById('savedConfigList');
  if (!box) return;
  syncSavedConfigFilters();
  const sortEl = document.getElementById('savedConfigSort');
  if (sortEl) sortEl.value = savedConfigSort;
  if (!deckConfigs.length) {
    box.innerHTML = '<p class="history-empty">' + t('presetEmpty') + '</p>';
    return;
  }
  const matches = sortedSavedConfigs(deckConfigs.filter(savedConfigMatches));
  if (!matches.length) {
    box.innerHTML = '<p class="history-empty">' + t('presetNoMatch') + '</p>';
    return;
  }
  box.innerHTML = matches.map(cfg =>
    '<article class="config-card">' +
      '<div><b>' + configEscape(cfg.symbole + ' ' + cfg.nom) + '</b>' +
      '<p>' + configSummaryLine(cfg) + '</p></div>' +
      '<div class="config-card-actions">' +
        '<button type="button" class="config-duplicate" onclick="editDeckConfig(\'' + configEscape(cfg.id) + '\')" aria-label="' + t('presetEdit') + '">' + t('presetEditShort') + '</button>' +
        '<button type="button" class="config-duplicate" onclick="duplicateDeckConfig(\'' + configEscape(cfg.id) + '\')" aria-label="' + t('presetDuplicate') + '">' + t('presetDuplicateShort') + '</button>' +
        '<button type="button" class="admin-minus" onclick="askDeleteDeckConfig(\'' + configEscape(cfg.id) + '\')" aria-label="' + t('presetDelete') + '">−</button>' +
      '</div>' +
    '</article>'
  ).join('');
}

// Construit un nom libre pour la copie d'une préconfiguration.
function duplicateConfigName(nom) {
  const suffix = t('presetCopySuffix');
  let n = 1;
  let name = (nom + suffix).slice(0, 40);
  while (deckConfigs.some(cfg => cfg.nom.toLowerCase() === name.toLowerCase())) {
    n += 1;
    name = (nom + suffix + ' ' + n).slice(0, 40);
  }
  return name;
}

// Remplit l'éditeur avec le nom, le symbole, la plage et les cartes d'une préconfiguration.
function fillConfigEditor(cfg, nom) {
  const nameEl = document.getElementById('configName');
  if (nameEl) nameEl.value = nom;
  configSymbol = cfg.symbole;
  configPlayersMin = cfg.joueursMin;
  configPlayersMax = cfg.joueursMax;
  configCounts = configPadCounts(cfg.counts);
  configEventsOpen = configUsesEvents(configCounts);
  fillConfigSymbolPick();
  syncConfigPlayerRange();
  renderConfigEditor();
  window.scrollTo(0, 0);
}

// Remet l'éditeur à vide, pour une nouvelle préconfiguration.
function resetConfigEditor() {
  const nameEl = document.getElementById('configName');
  if (nameEl) nameEl.value = '';
  configSymbol = CONFIG_SYMBOLS[0];
  configPlayersMin = 2;
  configPlayersMax = 4;
  configCounts = ALL.map(() => 0);
  configEventsOpen = false;
  fillConfigSymbolPick();
  syncConfigPlayerRange();
  const list = document.getElementById('configSetupList');
  if (list) delete list.dataset.ready;
  renderConfigEditor();
}

// Met à jour le bouton d'enregistrement et le bouton d'annulation selon le mode.
function syncConfigEditUi() {
  const saveBtn = document.getElementById('configSaveBtn');
  const cancelBtn = document.getElementById('configCancelEdit');
  const editing = !!editingConfigId;
  if (saveBtn) {
    saveBtn.setAttribute('data-i18n', editing ? 'presetSaveEdit' : 'presetSave');
    saveBtn.textContent = t(editing ? 'presetSaveEdit' : 'presetSave');
  }
  if (cancelBtn) cancelBtn.classList.toggle('hidden', !editing);
}

// Charge une préconfiguration dans l'éditeur pour la modifier.
function editDeckConfig(id) {
  const cfg = deckConfigs.find(item => item.id === id);
  if (!cfg) return;
  editingConfigId = cfg.id;
  fillConfigEditor(cfg, cfg.nom);
  syncConfigEditUi();
  showConfigToast(t('presetEditing'));
}

// Quitte le mode modification sans enregistrer.
function cancelEditDeckConfig() {
  editingConfigId = '';
  resetConfigEditor();
  syncConfigEditUi();
}

// Remplit l'éditeur avec une préconfiguration existante, sans l'enregistrer.
function duplicateDeckConfig(id) {
  const cfg = deckConfigs.find(item => item.id === id);
  if (!cfg) return;
  editingConfigId = '';
  fillConfigEditor(cfg, duplicateConfigName(cfg.nom));
  syncConfigEditUi();
  showConfigToast(t('presetDuplicated'));
}

// Enregistre une nouvelle préconfiguration.
function saveNewDeckConfig() {
  const nameEl = document.getElementById('configName');
  const nom = nameEl ? nameEl.value.trim() : '';
  if (!nom) { showConfigToast(t('presetNeedName')); return; }
  if (!configSymbol) { showConfigToast(t('presetNeedSymbol')); return; }
  if (configCounts.slice(0, EVENT_START).reduce((a, b) => a + b, 0) === 0) { showConfigToast(t('needCard')); return; }
  const editing = !!editingConfigId && deckConfigs.some(cfg => cfg.id === editingConfigId);
  const previous = editing ? deckConfigs.find(cfg => cfg.id === editingConfigId) : null;
  const next = normalizeConfig({
    id: editing ? editingConfigId : ('c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)),
    nom,
    symbole: configSymbol,
    joueursMin: configPlayersMin,
    joueursMax: configPlayersMax,
    counts: configCounts.slice(),
    notes: previous ? previous.notes : []
  });
  const list = editing
    ? deckConfigs.map(cfg => cfg.id === editingConfigId ? next : cfg)
    : deckConfigs.concat([next]);
  saveDeckConfigs(list).then(() => {
    editingConfigId = '';
    resetConfigEditor();
    syncConfigEditUi();
    renderSavedConfigs();
    showConfigToast(t(editing ? 'presetUpdated' : 'presetSaved'));
  }).catch(() => showConfigToast(t('presetSaveFail')));
}

// Demande confirmation avant de supprimer une préconfiguration.
function askDeleteDeckConfig(id) {
  pendingDeleteConfigId = id;
  const popup = document.getElementById('deleteConfigPopup');
  const nameEl = document.getElementById('deleteConfigName');
  const cfg = deckConfigs.find(item => item.id === id);
  if (nameEl) nameEl.textContent = cfg ? cfg.symbole + ' ' + cfg.nom : '';
  if (popup) popup.classList.remove('hidden');
}

// Ferme la confirmation de suppression sans rien effacer.
function closeDeleteConfigPopup() {
  pendingDeleteConfigId = '';
  const popup = document.getElementById('deleteConfigPopup');
  if (popup) popup.classList.add('hidden');
}

// Supprime la préconfiguration après confirmation.
function confirmDeleteDeckConfig() {
  const id = pendingDeleteConfigId;
  closeDeleteConfigPopup();
  if (id) deleteDeckConfig(id);
}

// Supprime une préconfiguration enregistrée.
function deleteDeckConfig(id) {
  saveDeckConfigs(deckConfigs.filter(cfg => cfg.id !== id)).then(() => {
    if (editingConfigId === id) cancelEditDeckConfig();
    renderSavedConfigs();
    showConfigToast(t('presetDeleted'));
  }).catch(() => showConfigToast(t('presetSaveFail')));
}

// Affiche un message temporaire sur la page de création.
function showConfigToast(text) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = text;
  toast.classList.remove('hidden');
  clearTimeout(showConfigToast.timer);
  showConfigToast.timer = setTimeout(() => toast.classList.add('hidden'), 2200);
}

// Prépare la page de création des préconfigurations.
function initConfigPage() {
  if (!document.getElementById('configSetupList')) return;
  fillConfigSymbolPick();
  syncConfigPlayerRange();
  renderConfigEditor();
  syncConfigEditUi();
  syncSavedConfigFilters();
  loadDeckConfigs().then(() => renderSavedConfigs());
}

// Filtre les préconfigurations selon les choix de la popup.
function matchingDeckConfigs() {
  return deckConfigs.filter(cfg =>
    presetPlayers >= cfg.joueursMin &&
    presetPlayers <= cfg.joueursMax &&
    cfg.base === presetBase &&
    cfg.extension === presetExtension &&
    cfg.events === presetEvents
  );
}

// Met à jour les filtres et la liste de la popup.
function renderPresetPopup() {
  const playersEl = document.getElementById('presetPlayers');
  const baseEl = document.getElementById('presetBase');
  const extEl = document.getElementById('presetExtension');
  const eventsEl = document.getElementById('presetEvents');
  const list = document.getElementById('presetList');
  if (playersEl) playersEl.textContent = presetPlayers;
  if (baseEl) baseEl.checked = presetBase;
  if (extEl) extEl.checked = presetExtension;
  if (eventsEl) eventsEl.checked = presetEvents;
  if (!list) return;
  const matches = matchingDeckConfigs();
  if (!matches.length) {
    list.innerHTML = '<p class="history-empty">' + t('presetNoMatch') + '</p>';
    return;
  }
  list.innerHTML = matches.map(cfg =>
    '<button type="button" class="preset-choice" onclick="applyDeckConfig(\'' + configEscape(cfg.id) + '\')">' +
      '<span class="preset-symbol">' + configEscape(cfg.symbole) + '</span>' +
      '<span><b>' + configEscape(cfg.nom) + '</b><small>' + t('presetPlayersRange') + ' ' + cfg.joueursMin + '–' + cfg.joueursMax + ' · ' + configDeckSizeLabel(cfg) + ' · ' + configRatingLabel(cfg) + '</small></span>' +
    '</button>'
  ).join('');
}

// Change le nombre de joueurs du filtre.
function changePresetPlayers(delta) {
  presetPlayers = Math.max(CONFIG_MIN_PLAYERS, Math.min(CONFIG_MAX_PLAYERS, presetPlayers + delta));
  renderPresetPopup();
}

// Active ou désactive le filtre jeu de base.
function togglePresetBase(on) {
  presetBase = !!on;
  renderPresetPopup();
}

// Active ou désactive le filtre extension.
function togglePresetExtension(on) {
  presetExtension = !!on;
  renderPresetPopup();
}

// Active ou désactive le filtre événements.
function togglePresetEvents(on) {
  presetEvents = !!on;
  renderPresetPopup();
}

// Ouvre la popup de chargement des préconfigurations.
function openPresetPopup() {
  const popup = document.getElementById('presetPopup');
  if (!popup) return;
  popup.classList.remove('hidden');
  renderPresetPopup();
  loadDeckConfigs().then(() => renderPresetPopup());
}

// Ferme la popup de chargement.
function closePresetPopup() {
  const popup = document.getElementById('presetPopup');
  if (popup) popup.classList.add('hidden');
}

// Applique une préconfiguration à la composition du paquet.
function applyDeckConfig(id) {
  const cfg = deckConfigs.find(item => item.id === id);
  if (!cfg || typeof counts === 'undefined') return;
  counts = configPadCounts(cfg.counts);
  eventsOpen = cfg.events;
  activeConfigId = cfg.id;
  pendingConfigRating = 0;
  if (!eventsOpen) {
    for (let i = EVENT_START; i < ALL.length; i++) counts[i] = 0;
  }
  const list = document.getElementById('setupList');
  if (list) delete list.dataset.ready;
  if (typeof renderSetup === 'function') renderSetup(true);
  closePresetPopup();
  if (typeof showToast === 'function') showToast(t('presetLoaded'));
}

// Dessine la grille d'emojis de la popup d'enregistrement en partie.
function fillGameConfigSymbolPick() {
  const box = document.getElementById('gameConfigSymbolPick');
  if (!box) return;
  box.innerHTML = CONFIG_SYMBOLS.map(symbol =>
    '<button type="button" class="' + (symbol === gameConfigSymbol ? 'selected' : '') + '" onclick="chooseGameConfigSymbol(\'' + symbol + '\')" aria-label="' + symbol + '">' + symbol + '</button>'
  ).join('');
}

// Mémorise l'emoji choisi pour la configuration en cours.
function chooseGameConfigSymbol(symbol) {
  gameConfigSymbol = symbol;
  fillGameConfigSymbolPick();
}

// Met à jour l'affichage de la plage de joueurs de la popup.
function syncGameConfigPlayerRange() {
  const minEl = document.getElementById('gameConfigPlayersMin');
  const maxEl = document.getElementById('gameConfigPlayersMax');
  if (minEl) minEl.textContent = gameConfigPlayersMin;
  if (maxEl) maxEl.textContent = gameConfigPlayersMax;
}

// Change le minimum ou le maximum de joueurs de la popup.
function changeGameConfigPlayers(which, delta) {
  if (which === 'min') {
    gameConfigPlayersMin = Math.max(CONFIG_MIN_PLAYERS, Math.min(CONFIG_MAX_PLAYERS, gameConfigPlayersMin + delta));
    if (gameConfigPlayersMin > gameConfigPlayersMax) gameConfigPlayersMax = gameConfigPlayersMin;
  } else {
    gameConfigPlayersMax = Math.max(CONFIG_MIN_PLAYERS, Math.min(CONFIG_MAX_PLAYERS, gameConfigPlayersMax + delta));
    if (gameConfigPlayersMax < gameConfigPlayersMin) gameConfigPlayersMin = gameConfigPlayersMax;
  }
  syncGameConfigPlayerRange();
}

// Ouvre la demande d'enregistrement de la configuration en cours.
function openSaveConfigPopup() {
  const popup = document.getElementById('saveConfigPopup');
  const ask = document.getElementById('saveConfigAsk');
  const form = document.getElementById('saveConfigForm');
  if (!popup || !ask || !form) return;
  ask.classList.remove('hidden');
  form.classList.add('hidden');
  popup.classList.remove('hidden');
}

// Passe de la confirmation au choix de l'emoji et de la plage de joueurs.
function confirmSaveConfigAsk() {
  const ask = document.getElementById('saveConfigAsk');
  const form = document.getElementById('saveConfigForm');
  if (!ask || !form) return;
  ask.classList.add('hidden');
  form.classList.remove('hidden');
  fillGameConfigSymbolPick();
  syncGameConfigPlayerRange();
}

// Ferme la popup d'enregistrement de configuration.
function closeSaveConfigPopup() {
  const popup = document.getElementById('saveConfigPopup');
  if (popup) popup.classList.add('hidden');
}

// Enregistre la composition de la partie comme préconfiguration.
function saveGameDeckConfig() {
  const nameEl = document.getElementById('gameConfigName');
  const nom = nameEl ? nameEl.value.trim() : '';
  if (!nom) { if (typeof showToast === 'function') showToast(t('presetNeedName')); return; }
  if (!gameConfigSymbol) { if (typeof showToast === 'function') showToast(t('presetNeedSymbol')); return; }
  if (typeof counts === 'undefined' || counts.slice(0, EVENT_START).reduce((a, b) => a + b, 0) === 0) {
    if (typeof showToast === 'function') showToast(t('needCard'));
    return;
  }
  const next = normalizeConfig({
    id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    nom,
    symbole: gameConfigSymbol,
    joueursMin: gameConfigPlayersMin,
    joueursMax: gameConfigPlayersMax,
    counts: counts.slice()
  });
  loadDeckConfigs().then(() => saveDeckConfigs(deckConfigs.concat([next]))).then(() => {
    if (nameEl) nameEl.value = '';
    closeSaveConfigPopup();
    if (typeof showToast === 'function') showToast(t('presetSaved'));
  }).catch(() => {
    if (typeof showToast === 'function') showToast(t('presetSaveFail'));
  });
}

// Dessine les étoiles cliquables, avec une demi-étoile à gauche et une étoile entière à droite.
function fillConfigStarPick() {
  const box = document.getElementById('configStarPick');
  if (!box) return;
  box.innerHTML = [1, 2, 3, 4, 5].map(i => {
    const fill = pendingConfigRating >= i ? 100 : (pendingConfigRating >= i - 0.5 ? 50 : 0);
    return '<span class="star-pick-star">' +
      '<button type="button" class="star-half left" onclick="setConfigRating(' + (i - 0.5) + ')" aria-label="' + (i - 0.5) + ' ' + t('presetStars') + '"></button>' +
      '<button type="button" class="star-half right" onclick="setConfigRating(' + i + ')" aria-label="' + i + ' ' + t('presetStars') + '"></button>' +
      '<span class="config-star"><span class="config-star-fill" style="width:' + fill + '%">★</span>★</span>' +
    '</span>';
  }).join('');
  const valueEl = document.getElementById('configStarValue');
  if (valueEl) valueEl.textContent = pendingConfigRating ? pendingConfigRating.toFixed(1) + ' / 5' : t('presetRateOptional');
}

// Mémorise la note choisie pour la préconfiguration de la partie.
function setConfigRating(value) {
  pendingConfigRating = Math.round(Number(value) * 2) / 2;
  fillConfigStarPick();
}

// Affiche la notation si la partie a utilisé une préconfiguration.
function fillConfigRating() {
  const box = document.getElementById('configRatingBox');
  if (!box) return;
  if (!activeConfigId) {
    box.classList.add('hidden');
    return;
  }
  const paint = () => {
    const cfg = deckConfigs.find(item => item.id === activeConfigId);
    if (!cfg) {
      box.classList.add('hidden');
      return;
    }
    box.classList.remove('hidden');
    const nameEl = document.getElementById('configRatingName');
    if (nameEl) nameEl.textContent = cfg.symbole + ' ' + cfg.nom;
    fillConfigStarPick();
  };
  if (deckConfigs.length) paint();
  else loadDeckConfigs().then(paint);
}

// Enregistre la note de la préconfiguration utilisée pendant la partie.
function saveActiveConfigRating() {
  const value = pendingConfigRating;
  const id = activeConfigId;
  pendingConfigRating = 0;
  if (!id || value < 0.5) return Promise.resolve();
  return loadDeckConfigs().then(() => {
    const cfg = deckConfigs.find(item => item.id === id);
    if (!cfg) return deckConfigs;
    cfg.notes = normalizeConfigNotes((cfg.notes || []).concat([value]));
    return saveDeckConfigs(deckConfigs);
  });
}

if (document.getElementById('configSetupList')) {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initConfigPage);
  else initConfigPage();
}

window.addEventListener('loveletter-lang', () => {
  const list = document.getElementById('configSetupList');
  if (list && list.dataset.ready) {
    delete list.dataset.ready;
    renderConfigEditor();
  }
  if (document.getElementById('savedConfigList')) renderSavedConfigs();
  if (document.getElementById('configSetupGraph')) paintConfigDeckGraph();
  if (document.getElementById('configSaveBtn')) syncConfigEditUi();
  if (document.getElementById('presetPopup') && !document.getElementById('presetPopup').classList.contains('hidden')) renderPresetPopup();
  if (document.getElementById('winnerPopup') && !document.getElementById('winnerPopup').classList.contains('hidden')) fillConfigRating();
  if (document.getElementById('saveConfigForm') && !document.getElementById('saveConfigForm').classList.contains('hidden')) fillGameConfigSymbolPick();
});
