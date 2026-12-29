// After building packages/dev, run node --test test/static-proxy.test.js
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { mkdtempSync, rmSync, writeFileSync } = require('node:fs');
const http = require('node:http');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const test = require('node:test');
const { StaticServerPlugin } = require('../dist/static');

async function listen(t, handler) {
  const server = http.createServer(handler).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => {
    server.close();
    server.closeAllConnections();
  });
  return `http://127.0.0.1:${server.address().port}`;
}

function fixture(t, proxies) {
  const dir = mkdtempSync(join(tmpdir(), 'dev-static-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const config = join(dir, 'dev.json');
  writeFileSync(config, JSON.stringify({ proxies }));
  writeFileSync(join(dir, 'api.txt'), 'local');
  return { dir, config };
}

test('static proxies preserve the request stream and forward the upstream response', async t => {
  const backend = await listen(t, async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    res.writeHead(201, { 'X-Backend': 'test' });
    res.end(JSON.stringify({ method: req.method, url: req.url, host: req.headers.host, body }));
  });
  const options = fixture(t, [
    { prefix: '/api/v2/*', to: backend + '/new/*' },
    { prefix: '/api/*', to: backend + '/*' },
  ]);
  const app = new StaticServerPlugin(null, { ...options, verbose: true }).createApp();
  const site = await listen(t, app.callback());
  const body = '{ "name": "hello" }';
  const response = await fetch(site + '/api/v2/a%20b?x=1&x=2', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body,
  });
  assert.equal(response.status, 201);
  assert.equal(response.headers.get('x-backend'), 'test');
  assert.deepEqual(await response.json(), {
    method: 'POST', url: '/new/a%20b?x=1&x=2', host: new URL(backend).host, body,
  });
  assert.equal((await (await fetch(site + '/api/item')).json()).url, '/item');
  assert.equal(await (await fetch(site + '/api.txt')).text(), 'local');
});

test('a failed upstream returns 502 and the next static request still works', async t => {
  const backend = await listen(t, req => req.socket.destroy());
  const options = fixture(t, [{ prefix: '/api/*', to: backend + '/*' }]);
  const app = new StaticServerPlugin(null, options).createApp();
  const site = await listen(t, app.callback());
  assert.equal((await fetch(site + '/api/item')).status, 502);
  assert.equal(await (await fetch(site + '/api.txt')).text(), 'local');
});

test('invalid proxy rules are rejected before listening', t => {
  const options = fixture(t, [{ prefix: '/api/*', to: 'file:///tmp/*' }]);
  assert.throws(() => new StaticServerPlugin(null, options).createApp(), /proxies\[0\]/);
});

test('without --config an existing config file is ignored', async t => {
  const { dir } = fixture(t, [{ prefix: '/*', to: 'http://127.0.0.1:1/*' }]);
  const app = new StaticServerPlugin(null, { dir }).createApp();
  const site = await listen(t, app.callback());
  assert.equal(await (await fetch(site + '/api.txt')).text(), 'local');
});
