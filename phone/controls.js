import { createRoom, DEFAULT_RELAY, trackPlayers, NEUTRAL } from './sdk/src/relay-host.mjs';
import { surface, column, keys, lcd } from './sdk/src/surface.mjs';

export function openRoom(signal) {
  return createRoom({
    signal,
    game: { id: 'courier-city', name: 'Courier City' },
    maxPlayers: 1, localControllers: false, peer: false, relay: DEFAULT_RELAY,
    inputFilter: ({ input }) =>
      Array.isArray(input?.axes) && input.axes.length === 4 &&
      input.axes.every(value => Number.isFinite(value) && Math.abs(value) <= 1) &&
      Array.isArray(input.buttons) && input.buttons.length === 16 &&
      input.buttons.every(value => Number.isFinite(value) && value >= 0 && value <= 1),
    fetchImpl: (url, options) => fetch(url, {
      ...options, signal: AbortSignal.any([signal, options.signal]),
      credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error'
    })
  });
}

const seat = { playerLabel: 'P1 PHONE', playerColor: '#f7b32b' };
const find = selector => document.querySelector(selector);

function phase() {
  const home = find('#home');
  if (!home.hidden) return home.classList.contains('loading') ? 'loading' : 'cities';
  if (!window.__ready) return 'loading';
  if (find('#card:not(.gone)')) return 'start';
  if (!find('#pause').hidden) return 'pause';
  const { player, vehicles } = window.__ctx;
  if (player.orbit.target) return 'planet';
  if (vehicles?.ride?.riding) return 'drive';
  return player.mode === 'walk' ? 'walk' : 'transit';
}

// Bind only the visible game's actions. Never treat phone data as selectors or key codes.
function menu(mode, event, actions) {
  const parts = [];
  function key(id, label, run, color) {
    actions.set(id, run);
    return { id, label, color, event, payload: { id } };
  }
  const tiles = (list, columns, options) => keys(list, { shape: 'tile', columns, ...options });
  const headline = text => lcd({ title: 'Courier City · P1 PHONE', text, size: 100 });
  if (mode === 'cities') {
    parts.push(headline('Choose a city'), tiles([...document.querySelectorAll('.city')].map(city =>
      key(city.dataset.city, city.querySelector('.latin').textContent, () => city.click(),
        city.style.getPropertyValue('--accent'))), 5));
  } else if (mode === 'loading') {
    parts.push(lcd({ title: 'Courier City · P1 PHONE', text: 'Building the city…' }));
  } else if (mode === 'recover') {
    parts.push(headline('Phone reconnected'), tiles([
      key('continue', 'Take control', () => {}, seat.playerColor)
    ], 1));
  } else {
    const start = mode === 'start';
    const places = [...document.querySelectorAll('.card-place-btn')];
    const canSpawn = start || window.__ctx.player.mode === 'walk';
    parts.push(headline(start ? 'Choose a landmark' : 'Paused'));
    if (canSpawn && places.length) {
      parts.push(tiles(places.map((place, i) => ({
        ...key('place-' + i, place.textContent.trim().replace(/^\d+\s*/, ''), () => {
          const target = start ? place : document.querySelectorAll('.pause-place-btn')[i];
          target.click();
        }),
        selected: start && place.classList.contains('active')
      })), 4));
    }
    const buttons = start ? [
      key('go', 'Walk in', () => find('#go').click(), seat.playerColor),
      key('wander', 'Wander', () => find('#wander').click())
    ] : [key('resume', 'Resume', () => find('#resume').click(), seat.playerColor)];
    parts.push(tiles(buttons, buttons.length, canSpawn && places.length ? { size: 104 } : {}));
  }
  return { ...seat, ...surface({ id: event, root: column(parts) }) };
}

function autoAction() {
  const { player, vehicles } = window.__ctx;
  const ride = vehicles?.ride;
  if (!ride?.shown || Math.hypot(ride.x - player.x, ride.z - player.z) >= 12) return 'CALL';
  return find('#prompt.show')?.textContent.includes('Get in the auto') ? 'BOARD' : 'APPROACH';
}

function pad(mode, auto) {
  const common = { ...seat, kind: 'gamepad', title: 'Courier City', modes: ['gamepad'], completeControls: true };
  if (mode === 'drive') return {
    ...common, modes: ['wheel'],
    faceLabels: { 'face.south': 'HORN', 'face.east': 'GET OUT', 'face.west': 'ROAM', 'face.north': 'PAUSE' },
    instruments: { lcd: ['P1 PHONE  /  AUTO', 'BRAKE THEN REVERSE', 'L / R LOOK'] }
  };
  if (mode === 'planet' || mode === 'transit') return {
    ...common, layout: 'compact', move: 'stick', start: true,
    buttons: [{ id: 'face.south', label: mode === 'planet' ? 'Return' : 'Use' }],
    hint: 'Look with the stick'
  };
  return {
    ...common, parts: { left: 'stick', right: 'stick-buttons', shoulders: 'none' },
    faceLabels: { 'face.south': auto === 'BOARD' ? 'BOARD' : 'USE', 'face.east': auto === 'CALL' ? 'AUTO' : 'SEND OFF', 'face.west': 'JUMP', 'face.north': 'PLANET' },
    captions: { 'stick.left': 'MOVE', 'stick.right': 'LOOK', 'menu.start': 'PAUSE', 'menu.select': 'WANDER' },
    instruments: { lcd: [seat.playerLabel, 'ON FOOT', {
      CALL: 'AUTO CALLS A RIDE', APPROACH: 'WALK UP TO AUTO', BOARD: 'TAP BOARD TO RIDE'
    }[auto]] }
  };
}

// E uses the game's nearest interaction. Space jumps only when grounded.
function tap(code) {
  if (window.__ctx.player.keys.has(code)) return;
  dispatchEvent(new KeyboardEvent('keydown', { code }));
  dispatchEvent(new KeyboardEvent('keyup', { code }));
}

function gameplay(mode) {
  const { player, B } = window.__ctx;
  const stick = { x: 0, y: 0 };
  const added = [];
  let input = NEUTRAL(), horn = false, turn = 0;
  function press(code) {
    if (!player.keys.has(code)) {
      player.keys.add(code);
      added.push(code);
    }
  }
  function release() {
    for (const code of added) player.keys.delete(code);
    added.length = 0;
  }
  function update(dt) {
    if (phase() !== mode) return;
    const [x, y, rx, ry] = input.axes;
    const buttons = input.buttons;
    if (mode === 'drive') {
      // Spread partial wheel deflection over digital steering steps.
      if (Math.abs(x) < 0.1 || turn * x < 0) turn = 0;
      if (Math.abs(x) >= 0.1) turn += x;
      if (Math.abs(turn) >= 1) {
        press(turn > 0 ? 'KeyD' : 'KeyA');
        turn -= Math.sign(turn);
      }
      if (buttons[6] > 0.1) press('KeyS');
      else if (buttons[7] > 0.1) press('KeyW');
      if (horn || buttons[0]) press('Space');
      horn = false;
      player.yaw += (buttons[4] - buttons[5]) * dt * 2;
    } else if (mode === 'planet') {
      player.orbit.yaw -= x * dt * 2;
      player.orbit.pitch = Math.max(-1.3, Math.min(1.3, player.orbit.pitch + y * dt * 2));
    } else {
      player.yaw -= (mode === 'walk' ? rx : x) * dt * 2.4;
      player.pitch = Math.max(-1.45, Math.min(1.45, player.pitch - (mode === 'walk' ? ry : y) * dt * 1.8));
    }
  }
  // Scope phone keys to the synchronous vehicle update. A held keyboard key
  // never belongs to the phone and is never released by it.
  B.updaters.unshift(update);
  B.onUpdate(release);
  return {
    read(next, recovered) {
      const previous = input.buttons;
      input = next;
      // Restore held controls without pressing Board or Get out a second time.
      const down = index => !recovered && next.buttons[index] > 0.5 && previous[index] <= 0.5;
      if (down(9) || (mode === 'drive' && down(3))) {
        if (document.pointerLockElement) document.exitPointerLock();
        return window.__ctx.pause.open();
      }
      if (mode === 'drive') {
        horn ||= down(0); // Keep even a short tap until the vehicle has polled Space.
        if (down(1)) tap('KeyE');
        else if (down(2)) tap('KeyL');
        return;
      }
      if (down(0)) tap(mode === 'planet' ? 'KeyP' : 'KeyE');
      if (mode !== 'walk') return;
      if (!down(0) && down(1)) tap('KeyV');
      if (down(2)) tap('Space');
      if (down(3)) tap('KeyP');
      if (down(8)) tap('KeyL');
      if (!player.stick || player.stick === stick) {
        stick.x = next.axes[0];
        stick.y = -next.axes[1];
        player.stick = Math.hypot(stick.x, stick.y) > 0.15 ? stick : null;
      }
    },
    close() {
      release();
      if (player.stick === stick) player.stick = null;
      for (const fn of [update, release]) {
        const index = B.updaters.indexOf(fn);
        if (index >= 0) B.updaters.splice(index, 1);
      }
    }
  };
}

export function attach(room, status) {
  let owner, active, mode, game, frame, event, auto, selection;
  let sequence = 0, recovering = false;
  const actions = new Map();
  function clear() {
    game?.close();
    game = mode = null;
    actions.clear();
  }
  function refresh() {
    const next = recovering ? 'recover' : phase();
    const label = next === 'walk' ? autoAction() : null;
    const place = next === 'start' ? find('.card-place-btn.active') : null;
    if (mode === next) {
      if (selection !== place) room.view(owner, menu(mode, event, actions));
      selection = place;
      if (label !== auto) room.view(owner, pad(mode, label));
      auto = label;
      return;
    }
    auto = label;
    selection = place;
    clear();
    mode = next;
    if (['walk', 'drive', 'planet', 'transit'].includes(mode)) {
      game = gameplay(mode);
      room.view(owner, pad(mode, auto));
    } else {
      event = 'city.' + ++sequence;
      room.view(owner, menu(mode, event, actions));
    }
  }
  function watch() {
    refresh();
    frame = requestAnimationFrame(watch);
  }
  const players = trackPlayers(room, { changed(all) {
    const player = owner ? all.get(owner) : all.values().next().value;
    if (owner && !player) return status('left');
    owner = player?.id;
    const connected = all.online && player?.connected;
    if (connected && !active) {
      active = true;
      status('paired');
      watch();
    } else if (!connected) {
      if (active) recovering = true;
      active = false;
      cancelAnimationFrame(frame);
      clear();
      status(player || !all.online ? 'away' : 'empty');
    }
  } });
  const off = [
    room.on('input', ({ playerId, input, recovered }) => {
      if (!active || playerId !== owner) return;
      if (game && mode === phase()) game.read(input, recovered);
      refresh();
    }),
    room.on('event', ({ playerId, event: name, payload }) => {
      if (!active || playerId !== owner) return;
      if (name === 'controller-leave') return room.remove(owner);
      if (name !== event || (!recovering && mode !== phase())) return;
      const run = actions.get(payload?.id);
      if (!run) return;
      recovering = false;
      run();
      refresh();
    }),
    room.on('error', ({ code }) => {
      if (!room.session.reconnect || code === 'invalid_view') status('error');
    }),
    room.session.on('disconnected', () => {
      if (!room.session.reconnect) status('error');
    })
  ];
  return () => {
    for (const unsubscribe of off) unsubscribe();
    players.close();
    cancelAnimationFrame(frame);
    clear();
  };
}
