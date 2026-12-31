// Administration : mot de passe, parties, guildes et joueurs.
const ADMIN_SESSION_KEY = 'loveletter-admin';
const ADMIN_PASSWORD = "J'adoreboiredel'eau";
const ADMIN_RECOVERY_EMAIL = 'richard.kohler1@gmail.com';
const ADMIN_MAIL_KEY = 'loveletter-admin-mail';
const ADMIN_MAIL_WAIT_MS = 120000;
const ADMIN_FACE_KEY = 'loveletter-admin-face';
let adminConfirmAction = null;
let adminHistoryEntries = [];
let adminGuilds = [];
let adminPlayers = [];
let adminConfigs = [];
let adminRenameIndex = -1;

// Indique si la session d'administration est ouverte.
function isAdminOpen() {
  return sessionStorage.getItem(ADMIN_SESSION_KEY) === '1';
}

// Convertit un buffer en texte base64url, pour mémoriser l'identifiant Face ID.
function bufferToBase64Url(buffer) {
  const bytes = new Uint8Array(buffer);
  let text = '';
  bytes.forEach(byte => { text += String.fromCharCode(byte); });
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

// Relit un identifiant Face ID mémorisé.
function base64UrlToBuffer(value) {
  const padded = String(value || '').replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((String(value || '').length + 3) % 4);
  const text = atob(padded);
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  return bytes.buffer;
}

// Face ID exige un nom de domaine, pas une adresse IP.
function adminFaceRpId() {
  const host = location.hostname;
  if (!host || /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.indexOf(':') !== -1) return '';
  return host;
}

// Lit l'identifiant Face ID enregistré sur cet appareil.
function getAdminFaceCredential() {
  try {
    const raw = localStorage.getItem(ADMIN_FACE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    return null;
  }
}

// Indique si Face ID peut être utilisé dans ce navigateur.
function canUseAdminFaceId() {
  return !!(window.PublicKeyCredential && navigator.credentials && window.isSecureContext && adminFaceRpId());
}

// Ouvre la session d'administration.
function openAdminSession() {
  sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
  location.href = 'admin.html';
}

// Affiche la fenêtre du mot de passe, avec Face ID s'il est déjà activé.
function showAdminGatePopup() {
  const popup = document.getElementById('adminGate');
  const input = document.getElementById('adminPassword');
  const faceBtn = document.getElementById('adminFaceBtn');
  if (!popup) return;
  popup.classList.remove('hidden');
  if (faceBtn) faceBtn.classList.toggle('hidden', !(canUseAdminFaceId() && getAdminFaceCredential()));
  if (input) {
    input.value = '';
    input.focus();
  }
}

// Ouvre la demande de mot de passe depuis le menu Paramètres.
function openAdminGate() {
  if (isAdminOpen()) {
    location.href = 'admin.html';
    return;
  }
  if (canUseAdminFaceId() && getAdminFaceCredential()) {
    unlockAdminWithFaceId();
    return;
  }
  showAdminGatePopup();
}

// Ferme la demande de mot de passe.
function closeAdminGate() {
  const popup = document.getElementById('adminGate');
  if (popup) popup.classList.add('hidden');
}

// Déverrouille l'administration avec Face ID.
function unlockAdminWithFaceId() {
  const stored = getAdminFaceCredential();
  if (!canUseAdminFaceId() || !stored || !stored.id) {
    showAdminGatePopup();
    showAdminToast(t('adminFaceIdFail'));
    return;
  }
  navigator.credentials.get({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rpId: adminFaceRpId(),
      allowCredentials: [{ type: 'public-key', id: base64UrlToBuffer(stored.id), transports: ['internal'] }],
      userVerification: 'required',
      timeout: 60000
    }
  }).then(cred => {
    if (!cred) throw new Error('face refuse');
    closeAdminGate();
    openAdminSession();
  }).catch(error => {
    showAdminGatePopup();
    if (!error || error.name !== 'NotAllowedError') showAdminToast(t('adminFaceIdFail'));
  });
}

// Propose d'activer Face ID après le mot de passe.
function offerAdminFaceId() {
  closeAdminGate();
  const enable = document.getElementById('adminFaceEnable');
  if (canUseAdminFaceId() && !getAdminFaceCredential() && enable) {
    sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
    enable.classList.remove('hidden');
    return;
  }
  openAdminSession();
}

// Enregistre Face ID sur cet appareil, puis ouvre l'administration.
function enableAdminFaceId() {
  if (!canUseAdminFaceId()) {
    openAdminSession();
    return;
  }
  navigator.credentials.create({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: 'Love Letter', id: adminFaceRpId() },
      user: {
        id: crypto.getRandomValues(new Uint8Array(16)),
        name: 'admin',
        displayName: 'Administration'
      },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 }
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
        residentKey: 'preferred'
      },
      timeout: 60000,
      attestation: 'none'
    }
  }).then(cred => {
    if (cred && cred.rawId) {
      localStorage.setItem(ADMIN_FACE_KEY, JSON.stringify({ id: bufferToBase64Url(cred.rawId) }));
    }
    openAdminSession();
  }).catch(() => {
    showAdminToast(t('adminFaceIdFail'));
    openAdminSession();
  });
}

// Ignore Face ID pour cette fois et ouvre l'administration.
function skipAdminFaceId() {
  openAdminSession();
}

// Envoie le mot de passe actuel uniquement à l'adresse Gmail de récupération.
function forgotAdminPassword() {
  const lastSent = Number(localStorage.getItem(ADMIN_MAIL_KEY) || 0);
  if (Date.now() - lastSent < ADMIN_MAIL_WAIT_MS) {
    showAdminToast(t('adminForgotWait'));
    return;
  }
  showAdminToast(t('adminForgotSending'));
  fetch('https://gforms.org/ajax/' + ADMIN_RECOVERY_EMAIL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      _subject: 'Love Letter : mot de passe administration',
      _url: location.href,
      message: 'Mot de passe administration Love Letter : ' + ADMIN_PASSWORD
    })
  }).then(response => response.json()).then(data => {
    if (!data || (!data.success && !data.activation)) throw new Error('envoi refuse');
    localStorage.setItem(ADMIN_MAIL_KEY, String(Date.now()));
    showAdminToast(data.activation ? t('adminForgotActivate') : t('adminForgotSent'));
  }).catch(() => showAdminToast(t('adminForgotFail')));
}

// Vérifie le mot de passe puis ouvre l'administration.
function submitAdminPassword() {
  const input = document.getElementById('adminPassword');
  const value = input ? input.value : '';
  if (value !== ADMIN_PASSWORD) {
    showAdminToast(t('adminWrongPassword'));
    return;
  }
  offerAdminFaceId();
}

// Ferme la session d'administration.
function leaveAdmin() {
  sessionStorage.removeItem(ADMIN_SESSION_KEY);
  location.href = 'patch-menu.html';
}

// Renvoie vers le menu Paramètres si l'administration n'est pas ouverte.
function requireAdmin() {
  if (isAdminOpen()) return true;
  location.href = 'patch-menu.html';
  return false;
}

// Affiche un message court sur les pages d'administration.
function showAdminToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(showAdminToast.timer);
  showAdminToast.timer = setTimeout(() => el.classList.add('hidden'), 4000);
}

// Ouvre la confirmation avant une suppression.
function askAdminConfirm(message, action) {
  const popup = document.getElementById('adminConfirm');
  const text = document.getElementById('adminConfirmText');
  if (!popup || !text) return;
  adminConfirmAction = action;
  text.textContent = message;
  popup.classList.remove('hidden');
}

// Ferme la confirmation sans rien supprimer.
function closeAdminConfirm() {
  const popup = document.getElementById('adminConfirm');
  if (popup) popup.classList.add('hidden');
  adminConfirmAction = null;
}

// Lance l'action confirmée.
function runAdminConfirm() {
  const action = adminConfirmAction;
  closeAdminConfirm();
  if (action) action();
}

// Dessine les parties enregistrées, avec un bouton de suppression.
function paintAdminHistory(entries) {
  const list = document.getElementById('adminHistoryList');
  if (!list) return;
  adminHistoryEntries = entries.slice().sort((a, b) => historyDateValue(b.date) - historyDateValue(a.date));
  const count = document.getElementById('adminHistoryCount');
  if (count) {
    count.textContent = adminHistoryEntries.length + ' ' + t(adminHistoryEntries.length === 1 ? 'historyPlayedOne' : 'historyPlayed');
  }
  if (!adminHistoryEntries.length) {
    list.innerHTML = '<p class="history-empty">' + t('historyEmpty') + '</p>';
    return;
  }
  list.innerHTML = adminHistoryEntries.map((entry, index) => {
    return '<article class="history-card admin-card">' +
      '<div class="admin-card-body">' +
      '<p><b>' + t('historyDate') + '</b> ' + escapeHtml(formatHistoryDate(entry.date)) + '</p>' +
      '<p><b>' + t('historyWinner') + '</b> ' + escapeHtml(entry.gagnant || '') + '</p>' +
      (entry.guilde ? '<p><b>' + t('guild') + '</b> ' + escapeHtml((entry.emoji ? entry.emoji + ' ' : '') + entry.guilde) + '</p>' : '') +
      historyTropheeHtml(entry.trophees) +
      '</div>' +
      '<button class="admin-minus" type="button" onclick="deleteAdminGame(' + index + ')" aria-label="' + t('adminDeleteGame') + '">−</button>' +
      '</article>';
  }).join('');
}

// Écoute les parties enregistrées.
function listenAdminHistory() {
  if (!document.getElementById('adminHistoryList')) return;
  if (!db) {
    paintAdminHistory([]);
    return;
  }
  authReady.then(() => {
    historyRef().orderBy('date', 'desc').onSnapshot(snapshot => {
      const entries = [];
      snapshot.forEach(doc => {
        const data = doc.data() || {};
        data.id = doc.id;
        entries.push(data);
      });
      paintAdminHistory(entries);
    }, () => {
      const list = document.getElementById('adminHistoryList');
      if (list) list.innerHTML = '<p class="history-empty">' + t('historyLoadFail') + '</p>';
    });
  }).catch(() => {
    const list = document.getElementById('adminHistoryList');
    if (list) list.innerHTML = '<p class="history-empty">' + t('historyLoadFail') + '</p>';
  });
}

// Demande confirmation puis supprime une partie.
function deleteAdminGame(index) {
  const entry = adminHistoryEntries[index];
  if (!entry || !entry.id) return;
  askAdminConfirm(t('adminDeleteGame'), () => {
    authReady.then(() => historyRef().doc(entry.id).delete()).then(() => {
      showAdminToast(t('adminDeleted'));
    }).catch(() => showAdminToast(t('adminDeleteFail')));
  });
}

// Dessine les guildes, avec un bouton de suppression.
function paintAdminGuilds(guilds) {
  const list = document.getElementById('adminGuildList');
  if (!list) return;
  adminGuilds = guilds.slice();
  if (!adminGuilds.length) {
    list.innerHTML = '<p class="history-empty">' + t('guildEmpty') + '</p>';
    return;
  }
  list.innerHTML = adminGuilds.map((guild, index) => {
    const members = guild.membres.length
      ? guild.membres.map(member => escapeHtml(member.nom) + ' (' + member.score + ')').join(', ')
      : t('guildNoPlayers');
    return '<article class="history-card admin-card">' +
      '<div class="admin-card-body">' +
      '<p><b>' + escapeHtml(guild.emoji + ' ' + guild.nom + ' ' + guild.emoji) + '</b></p>' +
      '<p class="admin-guild-members">' + members + '</p>' +
      '</div>' +
      '<button class="admin-minus" type="button" onclick="deleteAdminGuild(' + index + ')" aria-label="' + t('adminDeleteGuild') + '">−</button>' +
      '</article>';
  }).join('');
}

// Charge puis affiche les guildes.
function renderAdminGuilds() {
  if (!document.getElementById('adminGuildList')) return;
  loadGuilds().then(paintAdminGuilds).catch(() => {
    const list = document.getElementById('adminGuildList');
    if (list) list.innerHTML = '<p class="history-empty">' + t('historyLoadFail') + '</p>';
  });
}

// Demande confirmation puis supprime une guilde.
function deleteAdminGuild(index) {
  const guild = adminGuilds[index];
  if (!guild) return;
  askAdminConfirm(t('adminDeleteGuild'), () => {
    loadGuilds().then(guilds => {
      const next = guilds.filter(item => item.id !== guild.id);
      return saveGuilds(next);
    }).then(() => {
      showAdminToast(t('adminDeleted'));
      renderAdminGuilds();
    }).catch(() => showAdminToast(t('adminDeleteFail')));
  });
}

// Construit les boutons moins / plus d'un score.
function adminScoreCtrl(kind, playerIndex, guildIndex, score) {
  return '<div class="ctrl">' +
    '<button type="button" onclick="changeAdminScore(\'' + kind + '\',' + playerIndex + ',' + guildIndex + ',-1)">−</button>' +
    '<span>' + score + '</span>' +
    '<button type="button" onclick="changeAdminScore(\'' + kind + '\',' + playerIndex + ',' + guildIndex + ',1)">+</button>' +
    '</div>';
}

// Construit les boutons moins / plus des jetons.
function adminTokenCtrl(kind, playerIndex, guildIndex, jetons) {
  return '<div class="ctrl">' +
    '<button type="button" onclick="changeAdminTokens(\'' + kind + '\',' + playerIndex + ',' + guildIndex + ',-1)">−</button>' +
    '<span>' + jetons + '</span>' +
    '<button type="button" onclick="changeAdminTokens(\'' + kind + '\',' + playerIndex + ',' + guildIndex + ',1)">+</button>' +
    '</div>';
}

// Dessine les joueurs, leurs scores de guilde et la suppression.
function paintAdminPlayers(players, guilds) {
  const list = document.getElementById('adminPlayerList');
  if (!list) return;
  adminPlayers = players.slice();
  adminGuilds = guilds.slice();
  if (!adminPlayers.length) {
    list.innerHTML = '<p class="history-empty">' + t('guildNoPlayers') + '</p>';
    return;
  }
  list.innerHTML = adminPlayers.map((player, playerIndex) => {
    const guildRows = adminGuilds.map((guild, guildIndex) => {
      const member = guild.membres.find(item => item.nom.toLowerCase() === player.nom.toLowerCase());
      if (!member) return '';
      return '<div class="admin-score-row"><span>' + escapeHtml(guild.emoji + ' ' + guild.nom) + '</span>' +
        adminScoreCtrl('guild', playerIndex, guildIndex, member.score) + '</div>' +
        '<div class="admin-score-row"><span>' + escapeHtml(guild.emoji + ' ' + guild.nom) + ' · ' + t('adminGuildTokens') + '</span>' +
        adminTokenCtrl('guild', playerIndex, guildIndex, tokenCount(member)) + '</div>';
    }).join('');
    return '<article class="admin-player">' +
      '<div class="admin-player-head"><b>' + escapeHtml(player.nom) + '</b>' +
      '<div class="admin-player-actions">' +
      '<button class="admin-rename" type="button" onclick="askAdminRename(' + playerIndex + ')">' + t('adminRenameShort') + '</button>' +
      '<button class="admin-minus" type="button" onclick="deleteAdminPlayer(' + playerIndex + ')" aria-label="' + t('adminDeletePlayer') + '">−</button>' +
      '</div></div>' +
      '<div class="admin-score-row"><span>' + t('adminGeneralScore') + '</span>' + adminScoreCtrl('general', playerIndex, -1, player.score) + '</div>' +
      '<div class="admin-score-row"><span>' + t('adminGeneralTokens') + '</span>' + adminTokenCtrl('general', playerIndex, -1, tokenCount(player)) + '</div>' +
      (guildRows || '<p class="admin-guild-members">' + t('adminNoGuild') + '</p>') +
      '</article>';
  }).join('');
}

// Charge puis affiche les joueurs.
function renderAdminPlayers() {
  if (!document.getElementById('adminPlayerList')) return;
  Promise.all([loadPlayers(), loadGuilds()]).then(([players, guilds]) => {
    paintAdminPlayers(players, guilds);
  }).catch(() => {
    const list = document.getElementById('adminPlayerList');
    if (list) list.innerHTML = '<p class="history-empty">' + t('historyLoadFail') + '</p>';
  });
}

// Modifie le score général ou le score d'une guilde.
function changeAdminScore(kind, playerIndex, guildIndex, delta) {
  const current = adminPlayers[playerIndex];
  if (!current) return;
  if (kind === 'general') {
    loadPlayers().then(players => {
      const player = players.find(item => item.nom.toLowerCase() === current.nom.toLowerCase());
      if (!player) return;
      player.score = Math.max(0, player.score + delta);
      return savePlayers(players).then(() => {
        showAdminToast(t('adminScoreSaved'));
        renderAdminPlayers();
      });
    }).catch(() => showAdminToast(t('adminScoreFail')));
    return;
  }
  const currentGuild = adminGuilds[guildIndex];
  if (!currentGuild) return;
  loadGuilds().then(guilds => {
    const guild = guilds.find(item => item.id === currentGuild.id);
    if (!guild) return;
    const member = guild.membres.find(item => item.nom.toLowerCase() === current.nom.toLowerCase());
    if (!member) return;
    member.score = Math.max(0, member.score + delta);
    return saveGuilds(guilds).then(() => {
      showAdminToast(t('adminScoreSaved'));
      renderAdminPlayers();
    });
  }).catch(() => showAdminToast(t('adminScoreFail')));
}

// Modifie les jetons généraux ou les jetons d'une guilde.
function changeAdminTokens(kind, playerIndex, guildIndex, delta) {
  const current = adminPlayers[playerIndex];
  if (!current) return;
  if (kind === 'general') {
    loadPlayers().then(players => {
      const player = players.find(item => item.nom.toLowerCase() === current.nom.toLowerCase());
      if (!player) return;
      player.jetons = Math.max(0, tokenCount(player) + delta);
      return savePlayers(players).then(() => {
        showAdminToast(t('adminTokensSaved'));
        renderAdminPlayers();
      });
    }).catch(() => showAdminToast(t('adminTokensFail')));
    return;
  }
  const currentGuild = adminGuilds[guildIndex];
  if (!currentGuild) return;
  loadGuilds().then(guilds => {
    const guild = guilds.find(item => item.id === currentGuild.id);
    if (!guild) return;
    const member = guild.membres.find(item => item.nom.toLowerCase() === current.nom.toLowerCase());
    if (!member) return;
    member.jetons = Math.max(0, tokenCount(member) + delta);
    return saveGuilds(guilds).then(() => {
      showAdminToast(t('adminTokensSaved'));
      renderAdminPlayers();
    });
  }).catch(() => showAdminToast(t('adminTokensFail')));
}

// Remplace un nom de joueur s'il correspond à l'ancien nom.
function renamedPlayerName(value, oldName, newName) {
  return String(value || '').toLowerCase() === oldName.toLowerCase() ? newName : value;
}

// Ouvre la fenêtre de renommage d'un joueur.
function askAdminRename(playerIndex) {
  const current = adminPlayers[playerIndex];
  const popup = document.getElementById('adminRenamePopup');
  const input = document.getElementById('adminRenameName');
  if (!current || !popup || !input) return;
  adminRenameIndex = playerIndex;
  input.value = current.nom;
  popup.classList.remove('hidden');
  input.focus();
  input.select();
}

// Ferme la fenêtre de renommage sans rien changer.
function closeAdminRename() {
  const popup = document.getElementById('adminRenamePopup');
  if (popup) popup.classList.add('hidden');
  adminRenameIndex = -1;
}

// Met à jour le nom d'un joueur dans le classement, les guildes et l'historique.
function confirmAdminRename() {
  const current = adminPlayers[adminRenameIndex];
  const input = document.getElementById('adminRenameName');
  const nextName = input ? input.value.trim() : '';
  if (!current) return;
  if (!nextName) {
    showAdminToast(t('adminRenameNeedName'));
    return;
  }
  if (nextName.toLowerCase() === current.nom.toLowerCase() && nextName === current.nom) {
    closeAdminRename();
    return;
  }
  if (adminPlayers.some(player => player.nom.toLowerCase() === nextName.toLowerCase() && player.nom.toLowerCase() !== current.nom.toLowerCase())) {
    showAdminToast(t('adminRenameTaken'));
    return;
  }
  const oldName = current.nom;
  closeAdminRename();
  Promise.all([loadPlayers(), loadGuilds()]).then(([players, guilds]) => {
    players.forEach(player => { player.nom = renamedPlayerName(player.nom, oldName, nextName); });
    guilds.forEach(guild => {
      guild.membres.forEach(member => { member.nom = renamedPlayerName(member.nom, oldName, nextName); });
      guild.trophees = normalizeTrophees(guild.trophees);
      ['clown', 'second', 'killer', 'tank', 'mastermind', 'princess'].forEach(key => {
        guild.trophees[key] = renamedPlayerName(guild.trophees[key], oldName, nextName);
      });
    });
    return savePlayers(players).then(() => saveGuilds(guilds));
  }).then(() => {
    if (!db) return;
    return authReady.then(() => historyRef().get()).then(snapshot => {
      const writes = [];
      snapshot.forEach(doc => {
        const data = doc.data() || {};
        const trophees = normalizeTrophees(data.trophees);
        let changed = false;
        const next = {};
        if (String(data.gagnant || '').toLowerCase() === oldName.toLowerCase()) {
          next.gagnant = nextName;
          changed = true;
        }
        ['clown', 'second', 'killer', 'tank', 'mastermind', 'princess'].forEach(key => {
          if (String(trophees[key] || '').toLowerCase() === oldName.toLowerCase()) {
            trophees[key] = nextName;
            changed = true;
          }
        });
        if (!changed) return;
        next.trophees = trophees;
        writes.push(historyRef().doc(doc.id).set(next, { merge: true }));
      });
      return Promise.all(writes);
    });
  }).then(() => {
    showAdminToast(t('adminRenameSaved'));
    renderAdminPlayers();
  }).catch(() => showAdminToast(t('adminRenameFail')));
}

// Dessine les préconfigurations, avec remise à zéro des notes et suppression.
function paintAdminConfigs(list) {
  const box = document.getElementById('adminConfigList');
  if (!box) return;
  adminConfigs = list.slice();
  if (!adminConfigs.length) {
    box.innerHTML = '<p class="history-empty">' + t('presetEmpty') + '</p>';
    return;
  }
  box.innerHTML = adminConfigs.map((cfg, index) => {
    const notes = Array.isArray(cfg.notes) ? cfg.notes.length : 0;
    return '<article class="history-card admin-card">' +
      '<div class="admin-card-body">' +
      '<p><b>' + escapeHtml(cfg.symbole + ' ' + cfg.nom) + '</b></p>' +
      '<p>' + configSummaryLine(cfg) + '</p>' +
      '<p>' + t('adminConfigNotes') + ' ' + notes + '</p>' +
      '</div>' +
      '<div class="admin-config-actions">' +
      '<button class="admin-rename" type="button" onclick="resetAdminConfigNotes(' + index + ')">' + t('adminResetNotes') + '</button>' +
      '<button class="admin-minus" type="button" onclick="deleteAdminConfig(' + index + ')" aria-label="' + t('presetDelete') + '">−</button>' +
      '</div></article>';
  }).join('');
}

// Charge puis affiche les préconfigurations.
function renderAdminConfigs() {
  if (!document.getElementById('adminConfigList')) return;
  if (typeof loadDeckConfigs !== 'function') {
    paintAdminConfigs([]);
    return;
  }
  loadDeckConfigs().then(paintAdminConfigs).catch(() => {
    const box = document.getElementById('adminConfigList');
    if (box) box.innerHTML = '<p class="history-empty">' + t('historyLoadFail') + '</p>';
  });
}

// Demande confirmation puis remet les notes d'une préconfiguration à zéro.
function resetAdminConfigNotes(index) {
  const cfg = adminConfigs[index];
  if (!cfg) return;
  askAdminConfirm(t('adminResetNotesAsk'), () => {
    loadDeckConfigs().then(list => {
      const current = list.find(item => item.id === cfg.id);
      if (!current) return list;
      current.notes = [];
      return saveDeckConfigs(list);
    }).then(() => {
      showAdminToast(t('adminNotesReset'));
      renderAdminConfigs();
    }).catch(() => showAdminToast(t('presetSaveFail')));
  });
}

// Demande confirmation puis supprime une préconfiguration.
function deleteAdminConfig(index) {
  const cfg = adminConfigs[index];
  if (!cfg) return;
  askAdminConfirm(t('deleteConfigAsk'), () => {
    loadDeckConfigs().then(list => saveDeckConfigs(list.filter(item => item.id !== cfg.id))).then(() => {
      showAdminToast(t('adminDeleted'));
      renderAdminConfigs();
    }).catch(() => showAdminToast(t('adminDeleteFail')));
  });
}

// Demande confirmation puis retire le joueur de tous les classements.
function deleteAdminPlayer(playerIndex) {
  const current = adminPlayers[playerIndex];
  if (!current) return;
  askAdminConfirm(t('adminDeletePlayer'), () => {
    Promise.all([loadPlayers(), loadGuilds()]).then(([players, guilds]) => {
      const nextPlayers = players.filter(player => player.nom.toLowerCase() !== current.nom.toLowerCase());
      const nextGuilds = guilds.map(guild => {
        guild.membres = guild.membres.filter(member => member.nom.toLowerCase() !== current.nom.toLowerCase());
        guild.trophees = guild.trophees || {};
        ['clown', 'second', 'killer', 'tank', 'mastermind', 'princess'].forEach(key => {
          if (String(guild.trophees[key] || '').toLowerCase() === current.nom.toLowerCase()) guild.trophees[key] = '';
        });
        return guild;
      });
      return savePlayers(nextPlayers).then(() => saveGuilds(nextGuilds));
    }).then(() => {
      showAdminToast(t('adminDeleted'));
      renderAdminPlayers();
    }).catch(() => showAdminToast(t('adminDeleteFail')));
  });
}

// Prépare la page d'administration ouverte.
function initAdminPage() {
  const gate = document.getElementById('adminGate');
  const password = document.getElementById('adminPassword');
  if (password) {
    password.addEventListener('keydown', event => {
      if (event.key === 'Enter') submitAdminPassword();
    });
  }
  const faceBtn = document.getElementById('adminFaceBtn');
  if (faceBtn) faceBtn.classList.toggle('hidden', !(canUseAdminFaceId() && getAdminFaceCredential()));
  if (gate) return;
  if (!document.body.classList.contains('admin-page')) return;
  if (!requireAdmin()) return;
  listenAdminHistory();
  renderAdminGuilds();
  renderAdminPlayers();
  renderAdminConfigs();
  const renameInput = document.getElementById('adminRenameName');
  if (renameInput) {
    renameInput.addEventListener('keydown', event => {
      if (event.key === 'Enter') confirmAdminRename();
    });
  }
}

window.addEventListener('loveletter-lang', () => {
  if (document.getElementById('adminHistoryList')) paintAdminHistory(adminHistoryEntries);
  if (document.getElementById('adminGuildList')) paintAdminGuilds(adminGuilds);
  if (document.getElementById('adminPlayerList')) renderAdminPlayers();
  if (document.getElementById('adminConfigList')) renderAdminConfigs();
});

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initAdminPage);
else initAdminPage();
