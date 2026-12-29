// Infobulles des cartes et des événements, affichées après un appui long.
let eventTipTimer = null;
let eventTipHold = null;
let eventTipShown = false;
let eventTipSuppressClick = false;

// Indique si la page de jeu est ouverte.
function tipsOnGamePage() {
  return typeof current !== 'undefined';
}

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
  if (!tip || !anchor) return;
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
  if (!tip) return;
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
  if (!tip) return;
  tip.classList.add('role-tip');
  tip.innerHTML = '<b>' + role.v + ' · ' + role.name + '</b><p class="event-tip-desc">' + role.rule + '</p>';
  eventTipShown = true;
  placeEventTip(anchor);
}

// Descriptions des trophées spéciaux, affichées après un appui long.
const TROPHY_TIPS = {
  clown: { name: 'trophyClown', desc: 'trophyClownDesc' },
  second: { name: 'trophySecond', desc: 'trophySecondDesc' },
  killer: { name: 'trophyKiller', desc: 'trophyKillerDesc' },
  tank: { name: 'trophyTank', desc: 'trophyTankDesc' },
  mastermind: { name: 'trophyMastermind', desc: 'trophyMastermindDesc' },
  princess: { name: 'trophyPrincess', desc: 'trophyPrincessDesc' }
};

// Affiche la description d'un trophée spécial.
function showTrophyTip(key, anchor) {
  const info = TROPHY_TIPS[key];
  if (!info) return;
  const tip = document.getElementById('eventTip');
  if (!tip) return;
  tip.classList.add('role-tip');
  tip.innerHTML = '<b>' + t(info.name) + '</b><p class="event-tip-desc">' + t(info.desc) + '</p>';
  eventTipShown = true;
  placeEventTip(anchor);
}

// Retrouve la ligne d'événement sous le doigt.
function eventHoldRow(target) {
  return target && target.closest ? target.closest('#eventsSetup .role, #configEventsSetup .role') : null;
}

// Retrouve la ligne de personnage sous le doigt.
function roleHoldRow(target) {
  if (!target || !target.closest) return null;
  if (tipsOnGamePage() && current !== 'setup' && current !== 'game') return null;
  const row = target.closest('#setupList .role, #gameList .role, #configSetupList .role');
  if (!row || row.closest('#eventsSetup') || row.closest('#configEventsSetup')) return null;
  return row;
}

// Retrouve le nom d'un trophée sous le doigt, hors liste de joueurs.
function trophyHoldRow(target) {
  if (!target || !target.closest) return null;
  const popup = document.getElementById('winnerPopup');
  if (!popup || popup.classList.contains('hidden')) return null;
  if (target.closest('select')) return null;
  return target.closest('#advancedResults .trophy-row');
}

// Choisit la ligne concernée par l'appui long.
function tipHoldRow(target) {
  return trophyHoldRow(target) || eventHoldRow(target) || roleHoldRow(target);
}

// Lit l'index de la carte d'une ligne de personnage.
function roleHoldIndex(roleRow) {
  if (roleRow.dataset.role != null) return Number(roleRow.dataset.role);
  if (roleRow.dataset.setup != null) return Number(roleRow.dataset.setup);
  return Number(roleRow.dataset.configSetup);
}

// Démarre le délai d'appui long.
function beginEventHold(id, x, y, target) {
  const trophyRow = trophyHoldRow(target);
  if (trophyRow) {
    cancelEventTipHold();
    eventTipHold = { id, x, y, kind: 'trophy', key: trophyRow.dataset.trophy, row: trophyRow.querySelector('.trophy-name') || trophyRow };
    eventTipTimer = setTimeout(() => {
      if (!eventTipHold) return;
      showTrophyTip(eventTipHold.key, eventTipHold.row);
      eventTipTimer = null;
    }, 250);
    return;
  }
  const eventRow = eventHoldRow(target);
  const eventsAllowed = !tipsOnGamePage() || current === 'setup';
  if (eventRow && eventsAllowed) {
    const box = eventRow.querySelector('[data-event], [data-config-event]');
    if (!box) return;
    const index = box.hasAttribute('data-event') ? Number(box.dataset.event) : Number(box.dataset.configEvent);
    cancelEventTipHold();
    eventTipHold = { id, x, y, kind: 'event', index, row: eventRow };
  } else {
    const roleRow = roleHoldRow(target);
    if (!roleRow) return;
    const index = roleHoldIndex(roleRow);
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
