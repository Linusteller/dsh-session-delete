import assert from 'node:assert/strict';
import { test } from 'node:test';
import { trustedOrigin } from '../lib/index.js';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

test('trustedOrigin accepts same-origin direct and forwarded requests', () => {
  assert.equal(trustedOrigin({ headers: {
    origin: 'https://chat.example.test',
    host: 'chat.example.test',
  } }), true);

  assert.equal(trustedOrigin({ headers: {
    origin: 'https://chat.example.test',
    host: '127.0.0.1:3080',
    'x-forwarded-host': 'chat.example.test, proxy.internal',
  } }), true);

  assert.equal(trustedOrigin({ headers: {
    origin: 'https://CHAT.EXAMPLE.TEST:443',
    host: 'chat.example.test',
  } }), true);
});

test('trustedOrigin rejects cross-origin and malformed origins', () => {
  assert.equal(trustedOrigin({ headers: {
    origin: 'https://evil.example.test',
    host: 'chat.example.test',
  } }), false);

  assert.equal(trustedOrigin({ headers: {
    origin: 'not an origin',
    host: 'chat.example.test',
  } }), false);

  assert.equal(trustedOrigin({ headers: {
    origin: 'https://chat.example.test:8443',
    host: 'chat.example.test',
  } }), false);
});

test('trustedOrigin preserves loopback and no-Origin compatibility', () => {
  assert.equal(trustedOrigin({ headers: {
    origin: 'http://localhost:3080',
    host: '127.0.0.1:3080',
  } }), true);

  assert.equal(trustedOrigin({ headers: { host: 'chat.example.test' } }), true);
});

test('hostRouteUrl keeps reverse-proxy directory prefixes', async () => {
  const source = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  let registration;
  const context = {
    URL,
    console,
    document: { baseURI: 'https://host.example/app/dsh-fnos/workspace/' },
    window: {
      __ModuleLoader__: {
        load(value) { registration = value; },
      },
    },
  };
  vm.runInNewContext(source, context, { filename: 'lib/client.js' });
  const exports = registration.factory(() => ({}));

  assert.equal(
    String(exports.hostRouteUrl('/plugins/dsh-delete-sessions/delete')),
    'https://host.example/app/dsh-fnos/workspace/plugins/dsh-delete-sessions/delete',
  );

  context.document.baseURI = 'http://127.0.0.1:34531/';
  assert.equal(
    String(exports.hostRouteUrl('/plugins/dsh-delete-sessions/delete')),
    'http://127.0.0.1:34531/plugins/dsh-delete-sessions/delete',
  );

  context.document.baseURI = 'dsh-app://app/';
  assert.equal(
    String(exports.hostRouteUrl('/plugins/dsh-delete-sessions/delete')),
    'dsh-app://app/plugins/dsh-delete-sessions/delete',
  );
});
