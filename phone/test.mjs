// Run from the project root after build:phone. No hosted room or phone is needed.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { EventEmitter, once } from 'node:events';
import { createRequire } from 'node:module';

const sdk = path => pathToFileURL(resolve(process.argv[2], path));
await checkCancellation();
if (process.argv.includes('--adapter-only')) process.exit();

const { preview } = await import('vite');
const { networkRelay } = await import(sdk('tests/network-relay-fixture.mjs'));
const { withControllerTest, waitFor } = await import(sdk('testing/index.mjs'));
const timeoutMs = 180000;
const relay = await networkRelay();
let server;
try {
  server = await preview({
    configFile: false,
    preview: {
      host: '127.0.0.1', port: 0, open: false,
      headers: { 'Content-Security-Policy': "connect-src 'self' " + new URL(relay.created.endpoint).origin }
    }
  });
  await withControllerTest({ timeoutMs }, async driver => {
    const page = await driver.openPage(server.resolvedUrls.local[0] + '?low&scale=0.5');
    const click = id => page.evaluate(`document.getElementById('${id}').click()`);
    const until = expression => page.waitFor(expression, { message: expression });
    await until("!!document.querySelector('#home.shown .city')");
    await click('phone-play');
    assert.equal(await page.evaluate("performance.getEntriesByType('resource').some(r => r.name.includes('/sdk/'))"), false);

    // Refuse once. Only substitute room creation. Both SDK clients use the real local socket.
    await page.evaluate(`(() => {
      const original = window.fetch;
      let refused = false;
      window.fetch = (url, options) => {
        if (url !== 'https://controller.plus/relay/api/rooms') return original(url, options);
        if (JSON.parse(options.body).maxPlayers !== 1) throw Error('Unexpected seat count');
        if (!refused) {
          refused = true;
          return Promise.resolve(Response.json({}, { status: 503 }));
        }
        return Promise.resolve(Response.json(${JSON.stringify({ ...relay.created, joinCode: 'SAMPLE' })}));
      };
    })()`);
    await click('phone-action');
    await until("document.querySelector('#phone-action').textContent === 'Retry'");
    await click('phone-action');
    await until("document.querySelector('#phone-panel figcaption').textContent.includes('SAMPLE')");

    const phone = await driver.openPhone(relay.created.joinURL, { orientation: 'landscape' });
    const seat = await phone.ready();
    const control = id => waitFor(async () => (await phone.controls()).some(c => c.id === id),
      { timeoutMs, message: 'Missing ' + id });
    await control('delhi');
    await phone.tap('delhi');
    await control('go');
    await phone.tap('place-1');
    await until("document.querySelector('.card-place-btn.active').dataset.idx === '1'");
    await waitFor(async () => (await phone.snapshot()).view.surface.root.children[1].keys[1].selected);
    await phone.tap('go');
    await control('stick.right');
    await until('!window.__ctx.player.inOrbit');
    await phone.tap('face.east');
    await until('window.__ctx.vehicles.ride.shown');
    await phone.stick(0, -0.7);
    await until('document.querySelector("#prompt.show")?.textContent.includes("Get in")');
    await phone.release();
    await phone.tap('face.south');
    await control('wheel');
    await phone.slide('trigger.right', 1);
    await phone.stick(0.6, 0, 'wheel');
    await until('window.__ctx.vehicles.ride.v > 0.4 && window.__ctx.vehicles.ride.steer > 0');
    await phone.press('face.south');
    await until('window.__ctx.vehicles.ride.hornHeld');
    await phone.disconnect();
    await until("document.querySelector('#phone-play').textContent.includes('Reconnecting')");
    await until('window.__ctx.vehicles.ride.v === 0 && !window.__ctx.vehicles.ride.hornHeld');
    const trip = await page.evaluate('window.__ctx.vehicles.ride.tripKm');
    await phone.release();
    assert.equal((await phone.reconnect()).playerId, seat.playerId);
    await control('continue');
    assert.equal(await page.evaluate('window.__ctx.vehicles.ride.tripKm'), trip);
    await phone.tap('continue');
    await control('wheel');
    await phone.tap('face.east');
    await control('stick.right');
    await until('window.__ctx.player.mode === "walk"');
    await phone.tap('menu.start');
    await control('resume');
    await phone.tap('resume');
    await control('stick.right');
    await click('phone-play');
    await click('phone-action');
    await until("document.querySelector('#phone-play').textContent === 'Play by phone'");
    assert.deepEqual(page.errors(), []);
    assert.deepEqual(phone.errors(), []);
    console.log('Solo phone trip passed');
  });
} finally {
  await server?.close();
  await relay.close();
}

// Delay the relay welcome after hello, when aborting fetch alone no longer helps.
async function checkCancellation() {
  const { openRoom } = await import('../dist/phone/controls.js');
  const { WebSocketServer } = createRequire(sdk('package.json'))('ws');
  const server = new WebSocketServer({ host: '127.0.0.1', port: 0 });
  const original = globalThis.fetch;
  const deadline = { signal: AbortSignal.timeout(4000) };
  let attempts = 0;
  async function hello() {
    const [socket] = await once(server, 'connection', deadline);
    const [raw] = await once(socket, 'message', deadline);
    const frame = JSON.parse(raw);
    assert.equal(frame.type, 'hello');
    assert.equal(frame.role, 'host');
    return socket;
  }
  try {
    await once(server, 'listening', deadline);
    const endpoint = 'ws://127.0.0.1:' + server.address().port;
    globalThis.fetch = async (url, options) => {
      assert.equal(url, 'https://controller.plus/relay/api/rooms');
      assert.equal(options.credentials, 'omit');
      assert.equal(options.referrerPolicy, 'no-referrer');
      assert.equal(options.redirect, 'error');
      return Response.json({ endpoint, room: 'LOCAL1', joinCode: ++attempts === 1 ? 'STALE' : 'SAMPLE' });
    };
    const cancel = new AbortController();
    const first = hello();
    const result = openRoom(cancel.signal).then(room => room.close(), error => error);
    const pending = await first;
    cancel.abort();
    const second = hello();
    const retry = openRoom(new AbortController().signal);
    const fresh = await second;
    const overlap = pending.readyState === pending.OPEN;
    const welcome = JSON.stringify({ v: 1, type: 'welcome', role: 'host', room: 'LOCAL1', wire: 1 });
    if (overlap) pending.send(welcome);
    fresh.send(welcome);
    const room = await retry;
    const closed = once(fresh, 'close', { signal: AbortSignal.timeout(9000) });
    try {
      assert.equal(overlap, false, 'Cancelled socket still open at the next hello');
      assert.equal(await result, cancel.signal.reason);
      assert.equal(attempts, 2);
      assert.equal(room.joinCode, 'SAMPLE');
      await checkHeldActions(room, fresh);
    } finally {
      room.close();
    }
    await closed;
    assert.equal(server.clients.size, 0);
    console.log('Pending room cancellation and held actions passed');
  } finally {
    globalThis.fetch = original;
    for (const socket of server.clients) socket.terminate();
    await new Promise(resolve => server.close(resolve));
  }
}

// Use the real SDK stale-input timer and the adapter's KeyE path, without loading a city.
async function checkHeldActions(room, socket) {
  const { attach } = await import('../dist/phone/controls.js');
  const { NEUTRAL } = await import('../dist/phone/sdk/src/controls.mjs');
  const { encodeInput, encodeRelayed } = await import('../dist/phone/sdk/src/wire.mjs');
  const inputs = new EventEmitter();
  const off = room.on('input', event => inputs.emit('sample', event));
  const player = { mode: 'walk', orbit: {}, keys: new Set(['KeyA']), x: 0, z: 0 };
  const ride = { shown: true, x: 1, z: 0 };
  const B = { updaters: [], onUpdate(fn) { this.updaters.push(fn); } };
  const presses = [];
  const fixture = {
    window: { __ready: true, __ctx: { player, vehicles: { ride }, B } },
    document: { querySelector: id => ({
      '#home': { hidden: true }, '#pause': { hidden: true }, '#prompt.show': { textContent: 'Get in the auto' }
    })[id] },
    requestAnimationFrame: () => 0, cancelAnimationFrame() {},
    KeyboardEvent: class extends Event { constructor(type, { code }) { super(type); this.code = code; } },
    dispatchEvent(event) { if (event.type === 'keydown') presses.push(event.code); }
  };
  let seq = 0;
  async function sample(button) {
    const received = once(inputs, 'sample', { signal: AbortSignal.timeout(3000) });
    if (button !== undefined) {
      const input = NEUTRAL();
      if (button >= 0) input.buttons[button] = 1;
      socket.send(encodeRelayed('p1', encodeInput(input, ++seq)));
    }
    return (await received)[0];
  }
  for (const key of Object.keys(fixture)) assert(!(key in globalThis));
  Object.assign(globalThis, fixture);
  try {
    socket.send(JSON.stringify({ v: 1, type: 'state', room: {
      players: [{ id: 'p1', name: 'Player', connected: true, link: 1 }]
    } }));
    for (const button of [0, 1]) {
      ride.riding = button === 1;
      player.mode = ride.riding ? 'ride' : 'walk';
      await sample(button); // Already held when control returns.
      const detach = attach(room, () => {});
      try {
        const released = await sample(); // No refresh until the SDK releases the hold.
        assert.equal(released.input.buttons[button], 0);
        assert.equal((await sample(button)).recovered, true);
        assert.deepEqual(presses, [], 'Recovered input repeated ' + (button ? 'Get out' : 'Board'));
        await sample(-1);
        await sample(button);
        assert.deepEqual(presses.splice(0), ['KeyE']);
        assert(player.keys.has('KeyA'));
      } finally {
        detach();
      }
      await sample(-1);
    }
  } finally {
    off();
    for (const key of Object.keys(fixture)) delete globalThis[key];
  }
}
