// Traduction de l'interface et des cartes.
// La langue choisie est mémorisée dans le navigateur.
const LANG_KEY = 'loveletter-lang';
const FONT_SIZE_KEY = 'loveletter-font-size';

// Textes de l'interface, en français et en anglais.
const UI = {
  fr: {
    titleApp: 'Compteur Love Letter',
    titleRanking: 'Classement',
    titlePatch: 'Notes de patch',
    titleSettings: 'Paramètres',
    subtitle: 'Faveurs & Trahisons',
    favorTitle: 'Faveurs & Trahisons',
    newGame: 'Nouvelle partie',
    joinGame: 'Rejoindre une partie',
    rules: 'Règles',
    ranking: 'Classement',
    rankingGeneral: '🏆 Classement général 🏆',
    rankingGuilds: 'Classements des guildes',
    guild: 'Guilde',
    guildTitle: 'Choisir la guilde',
    newGuild: 'Nom de la guilde',
    addGuild: 'Créer une guilde',
    createGuild: 'Créer la guilde',
    guildEmoji: 'Emoji de la guilde',
    guildEmojiCustom: 'Ou coller un emoji',
    needGuild: 'Saisis un nom de guilde.',
    needGuildEmoji: 'Choisis un emoji pour la guilde.',
    chooseGuild: 'Choisis une guilde.',
    addGuildFail: "Impossible de créer cette guilde.",
    guildEmpty: 'Aucune guilde pour le moment.',
    guildNoPlayers: 'Aucun joueur dans cette guilde.',
    guildAddMember: 'Ajouter un joueur',
    guildAddMemberTitle: 'Ajouter un joueur à la guilde',
    guildMemberAdded: 'Joueur ajouté.',
    guildMemberExists: 'Ce joueur est déjà dans la guilde.',
    guildMemberFail: "Impossible d'ajouter ce joueur.",
    resetGame: 'Remettre la partie à zéro',
    gameReset: 'Partie remise à zéro.',
    patchNotes: 'Notes de patch',
    settings: 'Paramètres',
    history: 'Historique',
    titleHistory: 'Historique',
    historyEmpty: 'Aucune partie enregistrée.',
    historyDate: 'Date',
    historyWinner: 'Gagnant',
    historyAll: 'Tous',
    historyPlayedOne: 'partie jouée',
    historyPlayed: 'parties jouées',
    historyLoadFail: "Impossible de charger l'historique.",
    historyFail: 'Historique non enregistré.',
    historyWon: 'a gagné',
    faq: 'FAQ',
    titleFaq: 'FAQ',
    faqTitle: 'Questions fréquentes',
    faqRegentQ: 'Est-ce que le Régent affecte les joueurs sous Servante ?',
    faqRegentA: 'Oui.',
    faqDucQ: "L'effet du Duc vaut-il seulement pour le décompte final ?",
    faqDucA: "Oui. L'effet du Duc ne vaut que pour le décompte final.",
    faqConspirateurQ: "Le Conspirateur peut-il forcer l'adversaire à se cibler lui-même ?",
    faqConspirateurA: "Non. La carte ne permet pas d'imposer au joueur adverse de se cibler lui-même.",
    back: 'Retour',
    backHome: "Retour à l'accueil",
    setupTitle: 'Composition du paquet',
    startGame: 'Commencer la partie',
    copyLink: 'Copier le lien',
    cardsInPlay: 'Cartes encore en jeu',
    announceWinner: '👑 Annoncer un vainqueur 👑',
    joinTitle: 'Rejoindre une partie',
    joinHelp: 'Colle ici le lien reçu.',
    joinPlaceholder: 'Lien de la partie',
    join: 'Rejoindre',
    rulesCharacters: 'Règles des personnages',
    rulesGame: 'Règles de la partie',
    showAll: 'Afficher tous les personnages',
    baseGame: 'Jeu de base',
    expansion: 'Extension Faveur et Trahison',
    events: 'Événements',
    effect: 'Effet :',
    enable: 'Activer',
    cardsInDeck: 'cartes dans le paquet',
    cardsStill: 'cartes encore en jeu',
    of: 'sur',
    needCard: 'Ajoute au moins une carte.',
    shareTitle: 'Lien de la partie',
    copy: 'Copier',
    close: 'Fermer',
    winnerTitle: 'Choisir le vainqueur',
    newName: 'Nouveau nom',
    add: 'Ajouter',
    confirm: 'Confirmer',
    cancel: 'Annuler',
    addName: 'Ajouter un nouveau nom',
    winner: 'Vainqueur :',
    needName: 'Saisis un nom.',
    addNameFail: "Impossible d'ajouter ce nom.",
    choosePlayer: 'Choisis un joueur.',
    advancedResults: 'Résultats avancés',
    advancedHelp: 'Ces trophées concernent la guilde choisie et remplacent ceux de la partie précédente.',
    trophyNone: 'Personne',
    trophyClown: 'Clown',
    trophySecond: 'Éternel second',
    trophyKiller: 'Killer',
    trophyTank: 'Tank',
    trophyMastermind: 'Mastermind',
    scoreFail: 'Score non enregistré.',
    linkCopied: 'Lien copié.',
    badLink: 'Lien de partie invalide.',
    writeFail: 'Écriture Firestore impossible. Le lien reste utilisable.',
    syncFail: 'Synchronisation Firestore indisponible. Le lien reste utilisable.',
    pull: 'Glissez pour actualiser',
    release: 'Relâchez pour actualiser',
    loading: 'Chargement…',
    refreshing: 'Actualisation…',
    rank: 'Rang',
    player: 'Joueur',
    score: 'Score',
    language: 'Langue',
    french: 'Français',
    english: 'Anglais',
    fontSize: 'Taille du texte',
    fontMedium: 'Moyen',
    fontGrand: 'Grand',
    version: 'Version 1.0',
    version11: 'Version 1.1',
    version12: 'Version 1.2',
    patchDate: '27 décembre 2026',
    patchDateToday: '28 décembre 2026',
    patchDateLatest: '29 décembre 2026',
    note1: 'Rejoindre une partie grâce à un lien partagé.',
    note2: 'Connexion simplifiée, sans créer de compte.',
    note3: 'Appui long sur un événement pour voir sa description et son effet.',
    note4: 'Page de classement avec les scores, une couronne pour le premier, et une mise à jour en direct.',
    note5: 'Annonce du vainqueur, avec mise à jour automatique de son score.',
    note6: 'Ajout de nouveaux joueurs au classement.',
    note7: "Ajout de l'extension Faveur et Trahison.",
    note8: "Ajout de l'extension Événements.",
    note9: 'Cartes mises à jour en direct pendant la partie.',
    note10: 'Accès aux notes de patch.',
    note11: "Ajout de la FAQ dans l'application.",
    note12: 'Choix de la langue entre français et anglais.',
    note13: 'Choix de la taille du texte.',
    note14: 'Cartes encore en jeu triées par numéro, du plus petit au plus grand.',
    note15: 'Bouton pour remettre la partie à zéro sur la page des cartes encore en jeu.',
    note16: 'Classements de guildes, avec un emoji avant et après le nom de chaque guilde.',
    note17: "Ajout d'un joueur à une guilde depuis le classement, avec un score de zéro.",
    note18: "Résultats avancés à l'annonce du vainqueur : trophées Clown, Éternel second, Killer, Tank et Mastermind, visibles dans le classement de la guilde.",
    note19: "Espace Administration protégé par mot de passe, avec Face ID sur l'appareil, et envoi du mot de passe par mail en cas d'oubli.",
    admin: 'Administration',
    titleAdmin: 'Administration',
    adminPassword: 'Mot de passe',
    adminEnter: 'Entrer',
    adminWrongPassword: 'Mot de passe incorrect.',
    adminForgot: 'Mot de passe oublié',
    adminForgotSending: 'Envoi du mail…',
    adminForgotSent: 'Un mail a été envoyé à ton Gmail.',
    adminForgotActivate: 'Ouvre le premier mail reçu et clique sur Activer, puis redemande le mot de passe.',
    adminForgotWait: 'Un mail a déjà été envoyé. Réessaie dans un instant.',
    adminForgotFail: "Impossible d'envoyer le mail.",
    adminFaceId: 'Face ID',
    adminFaceIdEnable: 'Activer Face ID sur cet appareil ?',
    adminFaceIdYes: 'Activer',
    adminFaceIdLater: 'Plus tard',
    adminFaceIdFail: 'Face ID indisponible. Utilise le mot de passe.',
    adminFaceIdSaved: 'Face ID activé.',
    adminGames: 'Parties enregistrées',
    adminGuilds: 'Guildes',
    adminPlayers: 'Joueurs',
    adminLeave: "Quitter l'administration",
    adminDeleteGame: 'Supprimer cette partie ?',
    adminDeleteGuild: 'Supprimer cette guilde ?',
    adminDeletePlayer: 'Supprimer ce joueur de tous les classements ?',
    adminDeleted: 'Supprimé.',
    adminDeleteFail: 'Suppression impossible.',
    adminScoreSaved: 'Score enregistré.',
    adminScoreFail: 'Score non enregistré.',
    adminGeneralScore: 'Score général',
    adminNoGuild: "N'appartient à aucune guilde."
  },
  en: {
    titleApp: 'Love Letter Counter',
    titleRanking: 'Ranking',
    titlePatch: 'Patch notes',
    titleSettings: 'Settings',
    subtitle: 'Favors & Betrayals',
    favorTitle: 'Favors & Betrayals',
    newGame: 'New game',
    joinGame: 'Join a game',
    rules: 'Rules',
    ranking: 'Ranking',
    rankingGeneral: '🏆 Overall ranking 🏆',
    rankingGuilds: 'Guild rankings',
    guild: 'Guild',
    guildTitle: 'Choose the guild',
    newGuild: 'Guild name',
    addGuild: 'Create a guild',
    createGuild: 'Create the guild',
    guildEmoji: 'Guild emoji',
    guildEmojiCustom: 'Or paste an emoji',
    needGuild: 'Enter a guild name.',
    needGuildEmoji: 'Choose an emoji for the guild.',
    chooseGuild: 'Choose a guild.',
    addGuildFail: 'Could not create this guild.',
    guildEmpty: 'No guilds yet.',
    guildNoPlayers: 'No players in this guild.',
    guildAddMember: 'Add a player',
    guildAddMemberTitle: 'Add a player to the guild',
    guildMemberAdded: 'Player added.',
    guildMemberExists: 'This player is already in the guild.',
    guildMemberFail: 'Could not add this player.',
    resetGame: 'Reset the game',
    gameReset: 'Game reset.',
    patchNotes: 'Patch notes',
    settings: 'Settings',
    history: 'History',
    titleHistory: 'History',
    historyEmpty: 'No games recorded yet.',
    historyDate: 'Date',
    historyWinner: 'Winner',
    historyAll: 'All',
    historyPlayedOne: 'game played',
    historyPlayed: 'games played',
    historyLoadFail: 'Could not load the history.',
    historyFail: 'History not saved.',
    historyWon: 'won',
    faq: 'FAQ',
    titleFaq: 'FAQ',
    faqTitle: 'Frequently asked questions',
    faqRegentQ: 'Does the Regent affect players protected by the Handmaid?',
    faqRegentA: 'Yes.',
    faqDucQ: 'Does the Duke effect apply only to the final count?',
    faqDucA: 'Yes. The Duke effect applies only to the final count.',
    faqConspirateurQ: 'Can the Conspirator force the opponent to target themselves in a duel?',
    faqConspirateurA: 'No. In a duel, the card does not allow forcing the opposing player to target themselves.',
    back: 'Back',
    backHome: 'Back to home',
    setupTitle: 'Deck composition',
    startGame: 'Start the game',
    copyLink: 'Copy the link',
    cardsInPlay: 'Cards still in play',
    announceWinner: '👑 Announce a winner 👑',
    joinTitle: 'Join a game',
    joinHelp: 'Paste the link you received.',
    joinPlaceholder: 'Game link',
    join: 'Join',
    rulesCharacters: 'Character rules',
    rulesGame: 'Game rules',
    showAll: 'Show all characters',
    baseGame: 'Base game',
    expansion: 'Favors & Betrayals expansion',
    events: 'Events',
    effect: 'Effect:',
    enable: 'Enable',
    cardsInDeck: 'cards in the deck',
    cardsStill: 'cards still in play',
    of: 'of',
    needCard: 'Add at least one card.',
    shareTitle: 'Game link',
    copy: 'Copy',
    close: 'Close',
    winnerTitle: 'Choose the winner',
    newName: 'New name',
    add: 'Add',
    confirm: 'Confirm',
    cancel: 'Cancel',
    addName: 'Add a new name',
    winner: 'Winner:',
    needName: 'Enter a name.',
    addNameFail: 'Could not add this name.',
    choosePlayer: 'Choose a player.',
    advancedResults: 'Advanced results',
    advancedHelp: 'These trophies belong to the chosen guild and replace those from the previous game.',
    trophyNone: 'Nobody',
    trophyClown: 'Clown',
    trophySecond: 'Eternal second',
    trophyKiller: 'Killer',
    trophyTank: 'Tank',
    trophyMastermind: 'Mastermind',
    scoreFail: 'Score not saved.',
    linkCopied: 'Link copied.',
    badLink: 'Invalid game link.',
    writeFail: 'Could not write to Firestore. The link still works.',
    syncFail: 'Firestore sync unavailable. The link still works.',
    pull: 'Pull to refresh',
    release: 'Release to refresh',
    loading: 'Loading…',
    refreshing: 'Refreshing…',
    rank: 'Rank',
    player: 'Player',
    score: 'Score',
    language: 'Language',
    french: 'French',
    english: 'English',
    fontSize: 'Text size',
    fontMedium: 'Medium',
    fontGrand: 'Large',
    version: 'Version 1.0',
    version11: 'Version 1.1',
    version12: 'Version 1.2',
    patchDate: 'December 27, 2026',
    patchDateToday: 'December 28, 2026',
    patchDateLatest: 'December 29, 2026',
    note1: 'Join a game with a shared link.',
    note2: 'Simple sign-in, without creating an account.',
    note3: 'Long-press an event to see its description and effect.',
    note4: 'Ranking page with scores, a crown for first place, and live updates.',
    note5: 'Winner announcement, with an automatic score update.',
    note6: 'New players can be added to the ranking.',
    note7: 'Favors & Betrayals expansion added.',
    note8: 'Events expansion added.',
    note9: 'Cards update live during the game.',
    note10: 'Access to the patch notes.',
    note11: 'FAQ added to the app.',
    note12: 'Language choice between French and English.',
    note13: 'Text size choice.',
    note14: 'Remaining cards sorted by number, from lowest to highest.',
    note15: 'Button to reset the game on the remaining cards page.',
    note16: 'Guild rankings, with an emoji before and after each guild name.',
    note17: 'A player can be added to a guild from the ranking, with a score of zero.',
    note18: 'Advanced results when announcing the winner: Clown, Eternal second, Killer, Tank and Mastermind trophies, shown in the guild ranking.',
    note19: 'Password-protected Administration area, with Face ID on the device, and password recovery by email if forgotten.',
    admin: 'Administration',
    titleAdmin: 'Administration',
    adminPassword: 'Password',
    adminEnter: 'Enter',
    adminWrongPassword: 'Incorrect password.',
    adminForgot: 'Forgot password',
    adminForgotSending: 'Sending the email…',
    adminForgotSent: 'An email was sent to your Gmail.',
    adminForgotActivate: 'Open the first email and click Activate, then request the password again.',
    adminForgotWait: 'An email was already sent. Try again in a moment.',
    adminForgotFail: 'Could not send the email.',
    adminFaceId: 'Face ID',
    adminFaceIdEnable: 'Enable Face ID on this device?',
    adminFaceIdYes: 'Enable',
    adminFaceIdLater: 'Later',
    adminFaceIdFail: 'Face ID unavailable. Use the password.',
    adminFaceIdSaved: 'Face ID enabled.',
    adminGames: 'Saved games',
    adminGuilds: 'Guilds',
    adminPlayers: 'Players',
    adminLeave: 'Leave administration',
    adminDeleteGame: 'Delete this game?',
    adminDeleteGuild: 'Delete this guild?',
    adminDeletePlayer: 'Remove this player from every ranking?',
    adminDeleted: 'Deleted.',
    adminDeleteFail: 'Could not delete.',
    adminScoreSaved: 'Score saved.',
    adminScoreFail: 'Score not saved.',
    adminGeneralScore: 'Overall score',
    adminNoGuild: 'Does not belong to any guild.'
  }
};

// Noms, descriptions et règles des cartes en anglais, indexés par le nom français.
const CARD_EN = {
  Espionne: { name: 'Spy', rule: 'No active effect. If you are the only player still in the round who played or discarded a Spy, you gain 1 Favor token.' },
  Garde: { name: 'Guard', rule: 'Choose another player and name a character other than the Guard. If they have that card in hand, they leave the round.' },
  Prêtre: { name: 'Priest', rule: 'Choose another player and look at their hand.' },
  Baron: { name: 'Baron', rule: 'Choose another player and secretly compare hands. The player with the lower value leaves the round. In case of a tie, nobody leaves.' },
  Servante: { name: 'Handmaid', rule: 'Until your next turn, other players cannot target you.' },
  Prince: { name: 'Prince', rule: 'Choose any player, including yourself. They discard their hand without resolving its effect and draw a new one. If the deck is empty, they take the set-aside card.' },
  Chancelier: { name: 'Chancellor', rule: 'Draw 2 cards, keep one, and put the other 2 under the deck in the order of your choice.' },
  Roi: { name: 'King', rule: 'Choose another player and trade hands.' },
  Comtesse: { name: 'Countess', rule: 'No effect when played. If the other card in your hand is the King or a Prince, you must play the Countess.' },
  Princesse: { name: 'Princess', rule: 'If you play or discard her, you leave the round.' },
  Impératrice: { name: 'Empress', rule: 'Target 2 players. Their next played card must have a different value from those already in front of them, otherwise they are eliminated.' },
  Cardinal: { name: 'Cardinal', rule: 'If this card is in your discard pile, add +1 to the value of your hand card at the final scoring.' },
  Intendante: { name: 'Steward', rule: 'Secretly look at one card of a player. Repeat the action for each Favor token you have.' },
  Régent: { name: 'Regent', rule: 'Each player must play a card higher than the previous player. If they cannot, they are eliminated and the effect stops. During this effect, the Regent is worth 0.' },
  Inquisiteur: { name: 'Inquisitor', rule: 'Choose a player. On their next turn, they must play their highest-value card.' },
  Courtisane: { name: 'Courtesan', rule: 'As long as no card higher than 4 is played or discarded, you are immune to the effects of other players\' cards.' },
  Chevalier: { name: 'Knight', rule: 'Until your next turn, any player who targets you must reveal their card to you.' },
  Duc: { name: 'Duke', rule: 'For each eliminated player, the value of the card increases by 1.' },
  Mousquetaire: { name: 'Musketeer', rule: 'Replay the power of a card already played by a player who played a Musketeer.' },
  Baronne: { name: 'Baroness', rule: 'If a Baron targets you and you have this card in hand, you automatically win the duel.' },
  Duelliste: { name: 'Duelist', rule: 'Choose a player. If one of your played cards has the same value as their hand card, they are eliminated. Otherwise, you are eliminated.' },
  Oracle: { name: 'Oracle', rule: 'Look at the top card of the deck and decide whether to put it back under the deck.' },
  Ménestrelle: { name: 'Minstrel', rule: 'Choose a player. They must reveal whether their card is a female or male character.' },
  Conspirateur: { name: 'Conspirator', rule: 'Choose another player. If the next played card targets a player, it must target the one you designated.' },
  Assassin: { name: 'Assassin', rule: 'If you have not played a Guard, eliminate players whose hand card equals the number of cards you have played. Otherwise, play this card as a Guard.' },
  Pénitent: { name: 'Penitent', rule: 'Plays as a Guard. Until your next turn, you are immune to card effects from players who have more Favor tokens than you.' },
  Corsaire: { name: 'Corsair', rule: 'Plays as a Guard. In addition, choose one of the cards played by your target, place it in the deck, then shuffle the deck.' },
  Capitaine: { name: 'Captain', rule: 'Plays as a Guard. If your first attempt fails, you may target another player and another role.' },
  Bouffon: { name: 'Jester', rule: 'Choose a player. If that player wins the round and you are not eliminated, you also gain a Favor token.' },
  Voleuse: { name: 'Thief', rule: 'If no Guard was played this turn, name a player and a role. If your choice is correct, take a Favor token from them. Remove yourself from the round.' },
  Trésorier: { name: 'Treasurer', rule: 'At the final scoring, if you have the highest number of occurrences of the same value among your played cards, gain 1 Favor token.' },
  'Décret Royal': { name: 'Royal Decree', desc: 'The sovereign imposes his authority.', rule: 'A round using the classic rules.' },
  'Carnaval des Masques': { name: 'Carnival of Masks', desc: 'At the carnival, appearances are deceiving. The most modest can sometimes become the great winners.', rule: 'At the end of the round, the player with the lowest-value card wins the token, instead of the player with the highest-value card.' },
  'Le Grand Tournoi': { name: 'The Grand Tournament', desc: 'The suitors compete to show their prestige and worth to the court.', rule: 'At the end of the round, each player still in play adds the values of their last three played cards. The player with the highest total wins the token.' },
  'La Chasse aux Nobles': { name: 'The Hunt for Nobles', desc: 'The king wants to bring down the most powerful in his kingdom. No one can claim the throne without taking risks.', rule: 'At the end of the round, the player with the highest-value card is eliminated from the race for victory. The player with the second-highest value wins the token.' },
  'Le Marché Noir': { name: 'The Black Market', desc: 'In the dark alleys, anyone can get rid of a bad draw and try their luck with mysterious merchants.', rule: 'At the start of the round, after receiving their first card, each player may discard it to draw a new one. This can be used only once per player.' },
  'Mariage Royal': { name: 'Royal Wedding', desc: 'Two nobles are united by an arranged marriage. From now on, their fates are linked: the fortune of one becomes the fortune of the other.', rule: 'At the start of the round, two players are randomly designated as married. If one of them wins the round, their partner also wins the token. If one of them is eliminated, the other suffers the same fate.' },
  'Foire des Voyageurs': { name: 'Travelers\' Fair', desc: 'Passing through the kingdom, travelers set up their stalls and offer trades no one could refuse.', rule: 'Each time a player is eliminated, they may choose a player and force them to trade their card with another player.' },
  'Faveur de la Princesse': { name: 'Princess\'s Favor', desc: 'Two letters were entrusted to the court. Whoever can win the princess\'s favors will receive an exceptional reward.', rule: 'The winner of the round wins 2 tokens instead of one.' },
  'La Guerre de Succession': { name: 'The War of Succession', desc: 'The kingdom sinks into chaos. To reach the throne, being powerful is no longer enough: rivals must be eliminated.', rule: 'At the end of the round, the player who eliminated the most opponents wins the token, regardless of the value of their hand card or even if they were eliminated. The usual card count does not apply.' },
  'La Protection Royale': { name: 'Royal Protection', desc: 'The king grants his protection to the noble who stands out by their power. For a time, no one will be able to reach them.', rule: 'At the end of the first turn, the player who played the highest-value card is immune to all effects of opposing cards until the end of the next turn.' },
  'Le Pacte des Ombres': { name: 'The Shadow Pact', desc: 'In the shadows, some nobles prefer to come to an agreement rather than fight.', rule: 'At the start of the round, each player secretly chooses another player. If two players choose each other, they are protected from each other\'s targeting effects during this round.' },
  'La Fortune du Destin': { name: 'Fortune of Fate', desc: 'Fortune sometimes smiles on the bold, but fate remains unpredictable.', rule: 'At the start of the round, a card value is drawn at random. The player who holds that value at the end of the round wins the token, independently of the other cards. The usual card count does not apply.' },
  'Disgrâce Royale': { name: 'Royal Disgrace', desc: 'At court, favors can be as fleeting as they are cruel. A victorious suitor may prefer to see a rival lose their privileges rather than increase their own.', rule: 'At the end of the round, the winner may choose to give up their favor token in order to discard all favor tokens of another player.' }
};

// Lit la langue enregistrée. Le français reste la langue par défaut.
function getLang() {
  const saved = localStorage.getItem(LANG_KEY);
  return saved === 'en' ? 'en' : 'fr';
}

// Lit la taille de texte enregistrée. Moyen reste la taille par défaut.
function getFontSize() {
  return localStorage.getItem(FONT_SIZE_KEY) === 'grand' ? 'grand' : 'medium';
}

// Applique la taille de texte à toute l'application.
function applyFontSize() {
  const size = getFontSize();
  document.documentElement.classList.toggle('font-grand', size === 'grand');
  const select = document.getElementById('fontSizeSelect');
  if (select) select.value = size;
}

// Enregistre la taille choisie et l'applique tout de suite.
function setFontSize(size) {
  localStorage.setItem(FONT_SIZE_KEY, size === 'grand' ? 'grand' : 'medium');
  applyFontSize();
}

// Retourne le texte traduit d'une clé d'interface.
function t(key) {
  const pack = UI[getLang()] || UI.fr;
  return pack[key] || UI.fr[key] || key;
}

// Retourne la carte en anglais si la langue active est l'anglais.
function locCard(card) {
  if (!card || getLang() !== 'en') return card;
  const en = CARD_EN[card.name];
  return en ? Object.assign({}, card, en) : card;
}

// Applique la langue active à tous les textes marqués dans la page.
function applyI18n() {
  const lang = getLang();
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach(el => {
    el.textContent = t(el.getAttribute('data-i18n'));
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    el.setAttribute('placeholder', t(el.getAttribute('data-i18n-placeholder')));
  });
  document.querySelectorAll('[data-i18n-aria]').forEach(el => {
    el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria')));
  });
  const titleKey = document.documentElement.getAttribute('data-i18n-title');
  if (titleKey) document.title = t(titleKey);
  const select = document.getElementById('langSelect');
  if (select) select.value = lang;
}

// Enregistre la langue choisie et rafraîchit les textes.
function setLanguage(lang) {
  localStorage.setItem(LANG_KEY, lang === 'en' ? 'en' : 'fr');
  applyI18n();
  window.dispatchEvent(new Event('loveletter-lang'));
}

// Relie les menus de langue et de taille de texte de la page Paramètres.
function bindLanguageSelect() {
  applyI18n();
  applyFontSize();
  const select = document.getElementById('langSelect');
  if (select) select.addEventListener('change', () => setLanguage(select.value));
  const fontSelect = document.getElementById('fontSizeSelect');
  if (fontSelect) fontSelect.addEventListener('change', () => setFontSize(fontSelect.value));
}

applyFontSize();
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindLanguageSelect);
else bindLanguageSelect();
