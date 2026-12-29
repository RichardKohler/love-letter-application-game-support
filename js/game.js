// Logique de jeu : composition, suivi des cartes, partage, classement et infobulles.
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
// Personnages du jeu de base.
const ROLES = [
  { v: 0, name: 'Espionne', qty: 2, color: '#6b6b8a', image: '../assets/portraits/Espionne.png', rule: "Aucun effet actif. Si vous êtes le seul joueur en lice à avoir joué ou défaussé une Espionne à la fin de la manche, vous gagnez 1 pion Faveur." },
  { v: 1, name: 'Garde', qty: 6, color: '#8a5a3c', image: '../assets/portraits/Garde.png', rule: "Choisissez un autre joueur et nommez un personnage autre que le Garde. S'il a cette carte en main, il quitte la manche." },
  { v: 2, name: 'Prêtre', qty: 2, color: '#7a4a8a', image: '../assets/portraits/Pretre.png', rule: "Choisissez un autre joueur et regardez sa main." },
  { v: 3, name: 'Baron', qty: 2, color: '#3c7a6a', image: '../assets/portraits/Baron.png', rule: "Choisissez un autre joueur et comparez discrètement vos mains. Celui dont la carte a la plus faible valeur quitte la manche. En cas d'égalité, personne ne la quitte." },
  { v: 4, name: 'Servante', qty: 2, color: '#5a8a3c', image: '../assets/portraits/Servante.png', rule: "Jusqu'à votre prochain tour, les autres joueurs ne peuvent pas vous cibler." },
  { v: 5, name: 'Prince', qty: 2, color: '#3c6a8a', image: '../assets/portraits/Prince.png', rule: "Choisissez n'importe quel joueur, vous compris. Il défausse sa main sans résoudre son effet et en pioche une nouvelle. Si le paquet est épuisé, il prend la carte mise de côté." },
  { v: 6, name: 'Chancelier', qty: 2, color: '#8a7a3c', image: '../assets/portraits/Chancelier.png', rule: "Piochez 2 cartes, gardez-en une et remettez les 2 autres sous le paquet dans l'ordre de votre choix." },
  { v: 7, name: 'Roi', qty: 1, color: '#8a3c3c', image: '../assets/portraits/Roi.png', rule: "Choisissez un autre joueur et échangez vos mains." },
  { v: 8, name: 'Comtesse', qty: 1, color: '#a0407a', image: '../assets/portraits/Comtesse.png', rule: "Sans effet quand elle est jouée. Si l'autre carte de votre main est le Roi ou un Prince, vous devez jouer la Comtesse." },
  { v: 9, name: 'Princesse', qty: 1, color: '#7a1f3d', image: '../assets/portraits/Princesse.png', rule: "Si vous la jouez ou la défaussez, vous quittez la manche." }
];
// Personnages de l'extension Faveur et Trahison.
const EXT_V2 = [
  { v: 6, name: 'Impératrice', qty: 1, image: '../assets/portraits/Imperatrice.png', rule: "Ciblez 2 joueurs. Leur prochaine carte jouée doit avoir une valeur différente de celles déjà posées devant eux, sinon ils sont éliminés." },
  { v: 6, name: 'Cardinal', qty: 1, image: '../assets/portraits/Cardinal.png', rule: "Si cette carte est dans votre pile de défausse, ajoutez +1 à la valeur de votre carte en main lors du dénouement final." },
  { v: 5, name: 'Intendante', qty: 1, image: '../assets/portraits/Intendante.png', rule: "Regardez secrètement une carte d'un joueur. Répétez l'action pour chaque pion Faveur que vous possédez." },
  { v: 5, name: 'Régent', qty: 1, image: '../assets/portraits/Regent.png', rule: "Chaque joueur doit jouer une carte supérieure à celle du joueur précédent. S'il ne peut pas, il est éliminé et l'effet s'arrête. Lors de cet effet, le Régent vaut 0." },
  { v: 5, name: 'Inquisiteur', qty: 1, image: '../assets/portraits/Inquisiteur.png', rule: "Choisissez un joueur. Au prochain tour, il doit jouer sa carte de valeur la plus haute." },
  { v: 4, name: 'Courtisane', qty: 2, image: '../assets/portraits/Courtisane.png', rule: "Tant qu'aucune carte de valeur supérieure à 4 n'est jouée ou défaussée, vous êtes immunisé contre les effets des cartes des autres joueurs." },
  { v: 4, name: 'Chevalier', qty: 2, image: '../assets/portraits/Chevalier.png', rule: "Jusqu'à votre prochain tour, tout joueur qui vous cible doit vous révéler sa carte." },
  { v: 3, name: 'Duc', qty: 1, image: '../assets/portraits/Duc.png', rule: "Pour chaque joueur éliminé, la valeur de la carte augmente de 1." },
  { v: 3, name: 'Mousquetaire', qty: 3, image: '../assets/portraits/Mousquetaire.png', rule: "Rejouez le pouvoir d'une carte déjà jouée par un joueur ayant posé un Mousquetaire." },
  { v: 3, name: 'Baronne', qty: 1, image: '../assets/portraits/Baronne.png', rule: "Si un Baron vous cible et que vous avez cette carte en main, vous gagnez automatiquement le duel." },
  { v: 3, name: 'Duelliste', qty: 1, image: '../assets/portraits/Duelliste.png', rule: "Choisissez un joueur. Si l'une de vos cartes jouées a la même valeur que sa carte en main, il est éliminé. Sinon, vous êtes éliminé." },
  { v: 2, name: 'Oracle', qty: 2, image: '../assets/portraits/Oracle.png', rule: "Regardez la carte du dessus de la pioche et décidez de la remettre ou non sous la pioche." },
  { v: 2, name: 'Ménestrelle', qty: 2, image: '../assets/portraits/Menestrelle.png', rule: "Choisissez un joueur. Il doit révéler si sa carte est un personnage féminin ou masculin." },
  { v: 2, name: 'Conspirateur', qty: 2, image: '../assets/portraits/Conspirateur.png', rule: "Choisissez un autre joueur. Si la prochaine carte jouée cible un joueur, elle doit cibler celui que vous avez désigné." },
  { v: 1, name: 'Assassin', qty: 1, image: '../assets/portraits/Assassin.png', rule: "Si vous n'avez pas joué de Garde, éliminez les joueurs dont la carte en main égale le nombre de vos cartes jouées. Sinon, jouez cette carte comme un Garde." },
  { v: 1, name: 'Pénitent', qty: 1, image: '../assets/portraits/Penitent.png', rule: "Se joue comme un Garde. Jusqu'à votre prochain tour, vous êtes immunisé contre les effets des cartes des joueurs ayant plus de pions Faveur que vous." },
  { v: 1, name: 'Corsaire', qty: 1, image: '../assets/portraits/Corsaire.png', rule: "Se joue comme un Garde. De plus, choisissez une des cartes jouées par votre cible, placez-la dans la pioche, puis mélangez la pioche." },
  { v: 1, name: 'Capitaine', qty: 1, image: '../assets/portraits/Capitaine.png', rule: "Se joue comme un Garde. Si votre première tentative échoue, vous pouvez cibler un autre joueur et un autre rôle." },
  { v: 0, name: 'Bouffon', qty: 1, image: '../assets/portraits/Bouffon.png', rule: "Choisissez un joueur. Si ce joueur gagne la manche et que vous n'êtes pas éliminé, gagnez aussi un pion Faveur." },
  { v: 0, name: 'Voleuse', qty: 1, image: '../assets/portraits/Voleuse.png', rule: "Si aucun Garde n'a été joué ce tour, nommez un joueur et un rôle. Si votre choix est juste, prenez-lui un pion Faveur. Retirez-vous du round." },
  { v: 0, name: 'Trésorier', qty: 1, image: '../assets/portraits/Tresorier.png', rule: "Lors du dénouement final, si vous avez le plus grand nombre d'occurrences d'une même valeur parmi vos cartes jouées, gagnez 1 pion Faveur." }
];
// Cartes de l'extension Événements.
const EVENTS = [
  { v: 0, name: 'Décret Royal', image: '../assets/evenements/DecretRoyal.jpg', desc: "Le souverain impose son autorité.", rule: "Round appliquant les règles classiques." },
  { v: 1, name: 'Carnaval des Masques', image: '../assets/evenements/CarnavalDesMasques.jpg', desc: "Au carnaval, les apparences sont trompeuses. Les plus modestes peuvent parfois devenir les grands vainqueurs.", rule: "À la fin du round, le joueur possédant la carte de plus faible valeur remporte le jeton, au lieu du joueur possédant la carte de plus forte valeur." },
  { v: 2, name: 'Le Grand Tournoi', image: '../assets/evenements/GrandTournoi.jpg', desc: "Les prétendants rivalisent pour démontrer leur prestige et leur valeur auprès de la cour.", rule: "À la fin du round, chaque joueur encore en jeu additionne les valeurs de ses trois dernières cartes jouées. Le joueur ayant le total le plus élevé remporte le jeton." },
  { v: 3, name: 'La Chasse aux Nobles', image: '../assets/evenements/ChasseAuxNobles.jpg', desc: "Le roi souhaite faire tomber les plus puissants de son royaume. Nul ne peut prétendre au trône sans prendre de risques.", rule: "À la fin du round, le joueur possédant la carte de plus forte valeur est éliminé de la course à la victoire. Le joueur ayant la deuxième plus forte valeur remporte le jeton." },
  { v: 4, name: 'Le Marché Noir', image: '../assets/evenements/MarcheNoir.jpg', desc: "Dans les ruelles sombres, chacun peut se débarrasser d'un mauvais tirage et tenter sa chance auprès de mystérieux marchands.", rule: "Au début du round, après avoir reçu sa première carte, chaque joueur peut choisir de la défausser pour en piocher une nouvelle. Cette possibilité n'est utilisable qu'une seule fois par joueur." },
  { v: 5, name: 'Mariage Royal', image: '../assets/evenements/MariageRoyal.jpg', desc: "Deux nobles sont unis par un mariage arrangé. Désormais, leurs destins sont liés : la fortune de l'un devient celle de l'autre.", rule: "Au début du round, deux joueurs sont désignés aléatoirement comme mariés. Si l'un des deux remporte le round, son partenaire remporte également le jeton. Si l'un des deux est éliminé, l'autre subit le même sort." },
  { v: 6, name: 'Foire des Voyageurs', image: '../assets/evenements/FoireDesVoyageurs.jpg', desc: "De passage dans le royaume, les voyageurs installent leurs étals et proposent des échanges que nul ne saurait refuser.", rule: "Chaque fois qu'un joueur est éliminé, celui-ci peut choisir un joueur pour le forcer à échanger sa carte avec un autre joueur." },
  { v: 7, name: 'Faveur de la Princesse', image: '../assets/evenements/FaveurDeLaPrincesse.jpg', desc: "Deux missives ont été confiées à la cour. Celui qui saura gagner les faveurs de la princesse recevra une récompense exceptionnelle.", rule: "Le vainqueur du round remporte 2 jetons au lieu d'un seul." },
  { v: 8, name: 'La Guerre de Succession', image: '../assets/evenements/GuerreDeSuccession.jpg', desc: "Le royaume sombre dans le chaos. Pour accéder au trône, il ne suffit plus d'être puissant : il faut éliminer ses rivaux.", rule: "À la fin du round, le joueur ayant éliminé le plus d'adversaires remporte le jeton, quelle que soit la valeur de sa carte en main ou même s'il a été éliminé. Le décompte habituel des cartes ne s'applique pas." },
  { v: 9, name: 'La Protection Royale', image: '../assets/evenements/ProtectionRoyale.jpg', desc: "Le roi accorde sa protection au noble qui se distingue par sa puissance. Pour un temps, nul ne pourra l'atteindre.", rule: "À la fin du premier tour, le joueur ayant posé la carte de plus forte valeur bénéficie d'une immunité contre tous les effets des cartes adverses jusqu'à la fin du tour suivant." },
  { v: 10, name: 'Le Pacte des Ombres', image: '../assets/evenements/PacteDesOmbres.jpg', desc: "Dans l'ombre, certains nobles préfèrent s'entendre plutôt que s'affronter.", rule: "Au début du round, chaque joueur choisit secrètement un autre joueur. Si deux joueurs se choisissent mutuellement, ils sont protégés contre les effets de ciblage l'un de l'autre pendant ce round." },
  { v: 11, name: 'La Fortune du Destin', image: '../assets/evenements/FortuneDuDestin.jpg', desc: "La fortune sourit parfois aux audacieux, mais le destin reste imprévisible.", rule: "Au début du round, une valeur de carte est tirée au hasard. Le joueur qui possède cette valeur à la fin du round remporte le jeton, indépendamment des autres cartes. Le décompte habituel des cartes ne s'applique pas." },
  { v: 12, name: 'Disgrâce Royale', image: '../assets/evenements/DisgraceRoyale.png', desc: "À la cour, les faveurs peuvent être aussi éphémères que cruelles. Un prétendant victorieux peut préférer voir son rival perdre ses privilèges plutôt que d'accroître les siens.", rule: "À la fin du round, le vainqueur peut choisir de renoncer à son jeton de faveur pour défausser tous les jetons de faveur d'un autre joueur." }
];
// Pour mettre une vraie image : ajouter image: '../assets/portraits/garde.jpg' dans le rôle.
const ALL = ROLES.concat(EXT_V2).concat(EVENTS);
const EVENT_START = ROLES.length + EXT_V2.length;

let counts = ALL.map(() => 0);   // composition de départ
let left = ALL.map(() => 0);     // cartes encore en jeu
let backTo = 'home';
let current = 'home';
let eventsOpen = false;
let baseSetupOpen = true;
let extSetupOpen = true;
let drawnEvent = null;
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
  if (id !== 'setup') cancelEventTipHold();
  if (id === 'setup') {
    const hasDeck = counts.slice(0, EVENT_START).some(n => n > 0);
    if (hasDeck) eventsOpen = eventsOpen || counts.slice(EVENT_START).some(n => n > 0);
    renderSetup(hasDeck);
  }
  if (id === 'game') renderGame();
  if (id !== 'game') closeWinner();
}

// Revient à l'écran précédent.
function goBack() {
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
  drawnEvent = null;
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
  return '<div class="role" data-setup="' + i + '">' + imgHtml(r) +
    '<div class="info"><b>' + r.v + ' · ' + card.name + qty + '</b></div>' +
    '<div class="ctrl"><button onclick="change(' + i + ',-1)">−</button><span data-count="' + i + '">' + counts[i] + '</span><button onclick="change(' + i + ',1)">+</button></div></div>';
}

// Affiche une ligne d'événement dans la composition.
function eventSetupRow(r, i) {
  const card = locCard(r);
  return '<div class="role" data-setup="' + i + '">' + imgHtml(r) +
    '<div class="info"><b>' + r.v + ' · ' + card.name + '</b></div>' +
    '<input type="checkbox" data-event="' + i + '"' + (counts[i] > 0 ? ' checked' : '') + ' onchange="toggleEvent(' + i + ', this.checked)" aria-label="' + t('enable') + ' ' + card.name + '"></div>';
}

// Décoche tous les événements.
function clearEvents() {
  for (let i = EVENT_START; i < ALL.length; i++) counts[i] = 0;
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
function setupSection(id, title, body, open) {
  return '<details class="setup-section" id="' + id + '"' + (open ? ' open' : '') + ' ontoggle="onSetupSectionToggle(this)">' +
    '<summary class="rules-section">' + title + '</summary>' +
    '<div class="setup-section-body">' + body + '</div></details>';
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
      setupSection('setupBase', t('baseGame'), ROLES.map((r, i) => setupRow(r, i)).join(''), baseSetupOpen) +
      setupSection('setupExt', t('setupExpansion'), v2SetupOrder().map(({ r, i }) => setupRow(r, ROLES.length + i)).join(''), extSetupOpen) +
      '<div class="events-head"><input type="checkbox" id="eventsEnabled" onchange="toggleEventsEnabled(this.checked)"><h3>' + t('events') + '</h3></div>' +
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
    });
  }
  syncEventsPanel();
  const total = counts.slice(0, EVENT_START).reduce((a, b) => a + b, 0);
  document.getElementById('setupTotal').textContent = total + ' ' + t('cardsInDeck');
}

// Augmente ou diminue le nombre d'exemplaires d'une carte.
function change(i, d) { counts[i] = Math.max(0, counts[i] + d); renderSetup(); }

// Liste les événements cochés dans la composition du paquet.
function selectedEvents() {
  const picked = [];
  EVENTS.forEach((_, n) => { if (counts[EVENT_START + n] > 0) picked.push(n); });
  return picked;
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
  drawnEvent = pool[Math.floor(Math.random() * pool.length)];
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

// Dessine les cartes encore en jeu.
function renderGame() {
  renderDrawnEvent();
  const list = document.getElementById('gameList');
  const key = counts.join(',');
  if (list.dataset.key !== key) {
    list.innerHTML = gameCardOrder().map(({ r, i }) =>
      '<div class="role' + (left[i] === 0 ? ' empty' : '') + '" data-role="' + i + '">' + imgHtml(r) +
      '<div class="info"><b>' + r.v + ' · ' + locCard(r).name + '</b><br><small data-left="' + i + '">' + left[i] + ' ' + t('of') + ' ' + counts[i] + '</small></div>' +
      '<div class="ctrl"><button onclick="play(' + i + ',-1)">−</button><span data-left-count="' + i + '">' + left[i] + '</span><button onclick="play(' + i + ',1)">+</button></div></div>'
    ).join('');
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
}

// Met à jour le nombre restant d'une carte pendant la partie.
function play(i, d) { left[i] = Math.min(counts[i], Math.max(0, left[i] + d)); save(); publishGameLink(); writeGame(); renderGame(); }

// Remet les cartes encore en jeu à la composition de départ.
function resetGame() {
  left = counts.slice();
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
function save() { localStorage.setItem('loveletter', JSON.stringify({ counts, left, drawnEvent, gameId })); }

// Crée un identifiant unique pour une partie partagée.
function newGameId() {
  return 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// Rassemble l'état de la partie pour le lien et Firestore.
function gameState() {
  return { id: gameId, counts, left, drawnEvent };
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
  if (JSON.stringify({ counts, left, drawnEvent }) === JSON.stringify({ counts: nextCounts, left: nextLeft, drawnEvent: nextEvent })) return;
  applyingRemote = true;
  counts = nextCounts;
  left = nextLeft;
  drawnEvent = nextEvent;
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
    out.push({ nom, score: Number.isFinite(score) ? score : 0 });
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
    mastermind: String(src.mastermind || '').trim()
  };
}

// Ajoute un joueur dans la guilde s'il n'y est pas encore.
function ensureGuildMember(guild, name) {
  if (!guild || !name) return;
  const member = guild.membres.find(item => item.nom.toLowerCase() === name.toLowerCase());
  if (!member) guild.membres.push({ nom: name, score: 0 });
}

// Remet les trophées en jeu, puis attribue ceux de la partie.
function setGuildTrophees(guild, trophees) {
  if (!guild) return;
  guild.trophees = normalizeTrophees(trophees);
  ['clown', 'second', 'killer', 'tank', 'mastermind'].forEach(key => {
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
  ['trophyClown', 'trophySecond', 'trophyKiller', 'trophyTank', 'trophyMastermind'].forEach(id => {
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
  else guild.membres.push({ nom: winnerName, score: 1 });
  return guilds;
}

// Retourne la collection Firestore de l'historique des parties.
function historyRef() {
  return db.collection('historique');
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
  return authReady.then(() => historyRef().add(entry));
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

// Retourne les parties correspondant au filtre de gagnant.
function filteredHistory() {
  if (!historyFilter) return historyEntries;
  return historyEntries.filter(entry => String(entry.gagnant || '') === historyFilter);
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

// Dessine la liste des parties, de la plus récente à la plus ancienne.
function paintHistory(entries) {
  const list = document.getElementById('historyList');
  if (!list) return;
  historyEntries = entries.slice().sort((a, b) => historyDateValue(b.date) - historyDateValue(a.date));
  fillHistoryFilter();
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

// Construit les lignes d'un tableau de classement.
function rankingRows(players, trophees) {
  const sorted = players.slice().sort((a, b) => b.score - a.score || a.nom.localeCompare(b.nom, getLang()));
  const topScore = sorted.length ? sorted[0].score : null;
  const allZero = sorted.length > 0 && sorted.every(p => p.score === 0);
  return sorted.map((p, i) => {
    const crown = !allZero && topScore !== null && p.score === topScore
      ? '<span class="rank-crown" aria-hidden="true">👑</span>'
      : '';
    return '<tr><td>' + (i + 1) + '</td><td>' + escapeHtml(p.nom) + crown + trophyMarks(p.nom, trophees) + '</td><td>' + p.score + '</td></tr>';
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
  return lines.join('');
}

// Dessine le tableau du classement général.
function paintRanking(players) {
  const body = document.getElementById('rankingBody');
  if (!body) return;
  body.innerHTML = rankingRows(players);
}

let rankingGuilds = [];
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
      : '<tr><td class="ranking-empty" colspan="3">' + t('guildNoPlayers') + '</td></tr>';
    return '<section class="guild-ranking">' +
      '<div class="guild-ranking-head">' +
      '<h3>' + escapeHtml(guild.emoji + ' ' + guild.nom + ' ' + guild.emoji) + '</h3>' +
      '<button class="guild-add" type="button" onclick="openGuildMemberPopup(' + index + ')" aria-label="' + t('guildAddMember') + '">+</button>' +
      '</div>' +
      '<table class="ranking"><thead><tr>' +
      '<th>' + t('rank') + '</th><th>' + t('player') + '</th><th>' + t('score') + '</th>' +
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
    guild.membres.push({ nom, score: 0 });
    if (!players.some(player => player.nom.toLowerCase() === nom.toLowerCase())) {
      players.push({ nom, score: 0 });
    }
    return savePlayers(players).then(() => saveGuilds(guilds)).then(() => {
      closeGuildMemberPopup();
      showToast(t('guildMemberAdded'));
    });
  }).catch(() => showToast(t('guildMemberFail')));
}

// Affiche le classement général et les classements de guildes.
function paintRankingPage(players, guilds) {
  paintRanking(players);
  paintGuildRankings(guilds || []);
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
  ['trophyClown', 'trophySecond', 'trophyKiller', 'trophyTank', 'trophyMastermind'].forEach(id => {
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
    players.push({ nom, score: 0 });
    return savePlayers(players).then(() => {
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
    else players.push({ nom: winnerName, score: 1 });
    chosenGuild = guilds.find(item => item.nom.toLowerCase() === guildName.toLowerCase()) || null;
    if (!chosenGuild) return Promise.reject(new Error('guilde manquante'));
    addGuildWin(guilds, guildName, winnerName);
    chosenGuild = guilds.find(item => item.nom.toLowerCase() === guildName.toLowerCase()) || chosenGuild;
    setGuildTrophees(chosenGuild, {
      clown: readTrophySelect('trophyClown'),
      second: readTrophySelect('trophySecond'),
      killer: readTrophySelect('trophyKiller'),
      tank: readTrophySelect('trophyTank'),
      mastermind: readTrophySelect('trophyMastermind')
    });
    return savePlayers(players).then(() => saveGuilds(guilds));
  }).then(() => {
    return saveHistoryEntry(winnerName, chosenGuild).catch(() => showToast(t('historyFail')));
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

let eventTipTimer = null;
let eventTipHold = null;
let eventTipShown = false;
let eventTipSuppressClick = false;

// Masque l'infobulle.
function hideEventTip() {
  const tip = document.getElementById('eventTip');
  if (tip) {
    tip.classList.add('hidden');
    tip.classList.remove('role-tip');
    tip.innerHTML = '';
  }
  eventTipShown = false;
}

// Annule l'appui long en cours.
function cancelEventTipHold() {
  clearTimeout(eventTipTimer);
  eventTipTimer = null;
  eventTipHold = null;
  hideEventTip();
}

// Place l'infobulle au-dessus de la carte.
function placeEventTip(anchor) {
  const tip = document.getElementById('eventTip');
  const rect = anchor.getBoundingClientRect();
  tip.classList.remove('hidden');
  const tipRect = tip.getBoundingClientRect();
  let left = rect.left + (rect.width - tipRect.width) / 2;
  let top = rect.top - tipRect.height - 8;
  if (left + tipRect.width > window.innerWidth - 12) left = window.innerWidth - tipRect.width - 12;
  if (left < 12) left = 12;
  if (top < 12) top = rect.bottom + 8;
  if (top + tipRect.height > window.innerHeight - 12) top = Math.max(12, window.innerHeight - tipRect.height - 12);
  tip.style.left = left + 'px';
  tip.style.top = top + 'px';
}

// Affiche la description et l'effet d'un événement.
function showEventTip(index, anchor) {
  const event = locCard(EVENTS[index - EVENT_START]);
  if (!event) return;
  const tip = document.getElementById('eventTip');
  const desc = event.desc ? '<p class="event-tip-desc">' + event.desc + '</p>' : '';
  tip.classList.remove('role-tip');
  tip.innerHTML = '<b>' + event.v + ' · ' + event.name + '</b>' + desc + '<p><b>' + t('effect') + '</b> ' + event.rule + '</p>';
  eventTipShown = true;
  placeEventTip(anchor);
}

// Affiche la règle d'un personnage.
function showRoleTip(index, anchor) {
  const role = locCard(ALL[index]);
  if (!role || index >= EVENT_START || !role.rule) return;
  const tip = document.getElementById('eventTip');
  tip.classList.add('role-tip');
  tip.innerHTML = '<b>' + role.v + ' · ' + role.name + '</b><p class="event-tip-desc">' + role.rule + '</p>';
  eventTipShown = true;
  placeEventTip(anchor);
}

// Retrouve la ligne d'événement sous le doigt.
function eventHoldRow(target) {
  return target && target.closest ? target.closest('#eventsSetup .role') : null;
}

// Retrouve la ligne de personnage sous le doigt.
function roleHoldRow(target) {
  if (!target || !target.closest) return null;
  if (current !== 'setup' && current !== 'game') return null;
  const row = target.closest('#setupList .role, #gameList .role');
  if (!row || row.closest('#eventsSetup')) return null;
  return row;
}

// Choisit la ligne concernée par l'appui long.
function tipHoldRow(target) {
  return eventHoldRow(target) || roleHoldRow(target);
}

// Démarre le délai d'appui long.
function beginEventHold(id, x, y, target) {
  const eventRow = eventHoldRow(target);
  if (eventRow && current === 'setup') {
    const box = eventRow.querySelector('[data-event]');
    if (!box) return;
    cancelEventTipHold();
    eventTipHold = { id, x, y, kind: 'event', index: Number(box.dataset.event), row: eventRow };
  } else {
    const roleRow = roleHoldRow(target);
    if (!roleRow) return;
    const index = roleRow.dataset.role != null ? Number(roleRow.dataset.role) : Number(roleRow.dataset.setup);
    if (!Number.isInteger(index) || index < 0 || index >= EVENT_START) return;
    cancelEventTipHold();
    eventTipHold = { id, x, y, kind: 'role', index, row: roleRow };
  }
  eventTipTimer = setTimeout(() => {
    if (!eventTipHold) return;
    if (eventTipHold.kind === 'role') showRoleTip(eventTipHold.index, eventTipHold.row);
    else showEventTip(eventTipHold.index, eventTipHold.row);
    eventTipTimer = null;
  }, 250);
}

// Annule l'appui long si le doigt bouge trop.
function moveEventHold(id, x, y) {
  if (!eventTipHold || eventTipHold.id !== id) return;
  if (Math.hypot(x - eventTipHold.x, y - eventTipHold.y) > 10) {
    const shown = eventTipShown;
    cancelEventTipHold();
    if (shown) eventTipSuppressClick = true;
  }
}

// Termine l'appui long et masque l'infobulle.
function endEventHold(id) {
  if (!eventTipHold || (id != null && eventTipHold.id !== id)) return;
  const shown = eventTipShown;
  clearTimeout(eventTipTimer);
  eventTipTimer = null;
  eventTipHold = null;
  hideEventTip();
  if (shown) eventTipSuppressClick = true;
}

document.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  beginEventHold(e.pointerId, e.clientX, e.clientY, e.target);
});

document.addEventListener('pointermove', e => {
  moveEventHold(e.pointerId, e.clientX, e.clientY);
});

document.addEventListener('pointerup', e => endEventHold(e.pointerId));
document.addEventListener('pointercancel', e => endEventHold(e.pointerId));

document.addEventListener('touchstart', e => {
  if (eventTipHold || e.touches.length !== 1) return;
  const t = e.touches[0];
  beginEventHold('touch', t.clientX, t.clientY, e.target);
}, { passive: true });

document.addEventListener('touchmove', e => {
  if (!eventTipHold || eventTipHold.id !== 'touch' || e.touches.length !== 1) return;
  const t = e.touches[0];
  moveEventHold('touch', t.clientX, t.clientY);
}, { passive: true });

document.addEventListener('touchend', () => {
  if (eventTipHold && eventTipHold.id === 'touch') endEventHold('touch');
}, { passive: true });

document.addEventListener('touchcancel', () => {
  if (eventTipHold && eventTipHold.id === 'touch') endEventHold('touch');
}, { passive: true });

document.addEventListener('contextmenu', e => {
  if (tipHoldRow(e.target)) e.preventDefault();
});

document.addEventListener('click', e => {
  if (!eventTipSuppressClick || !tipHoldRow(e.target)) return;
  eventTipSuppressClick = false;
  e.preventDefault();
  e.stopPropagation();
}, true);

if (document.getElementById('home')) {
  const saved = localStorage.getItem('loveletter');
  if (saved) { const s = JSON.parse(saved); counts = padCounts(s.counts); left = padCounts(s.left); drawnEvent = Number.isInteger(s.drawnEvent) ? s.drawnEvent : null; gameId = s.gameId || null; }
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

if (document.getElementById('rankingBody')) listenRanking();
if (document.getElementById('historyList')) listenHistory();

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
  const banner = document.getElementById('historyBanner');
  if (banner && banner.dataset.winner && !banner.classList.contains('hidden')) {
    banner.textContent = banner.dataset.winner + ' ' + t('historyWon');
  }
});
