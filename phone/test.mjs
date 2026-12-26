// Run from the project root after build:phone. No hosted room or phone is needed.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { preview } from 'vite';

const sdk = path => pathToFileURL(resolve(process.argv[2], path));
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
