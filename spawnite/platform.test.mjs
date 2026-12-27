import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ChannelHandshake, AppMessageType, PageMessageType as Page,
  appChannelVersion, channelHello, pageMessage,
} from '@spawnite/schema/internal';
import { connectGame } from './src/platform.js';

test('solo game waits for its renderer and acknowledges leave', t => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const sent = [];
  const host = 'https://spawnite.com';
  const parent = { postMessage(msg, target) {
    assert.equal(target, host);
    assert.equal(channelHello.parse(msg).type, ChannelHandshake.Hello);
  }};
  const port = {
    postMessage(msg) { sent.push(pageMessage.parse(msg)); },
    close() { this.closed = true; },
  };
  globalThis.window = Object.assign(new EventTarget(), { parent });
  t.after(() => { delete globalThis.window; });
  let playable = false;
  connectGame(() => playable);
  const connect = origin => window.dispatchEvent(Object.assign(new Event('message'), {
    origin, ports: [port], source: parent,
    data: { type: ChannelHandshake.Connect, version: appChannelVersion },
  }));
  connect('https://example.org');
  assert.equal(port.onmessage, undefined);
  connect(host);
  const command = type => port.onmessage({ data: { type } });
  command(AppMessageType.Init);
  command(AppMessageType.Init);
  t.mock.timers.tick(300);
  assert.deepEqual(sent, [{ type: Page.Mounted }]);
  playable = true;
  t.mock.timers.tick(600);
  assert.deepEqual(sent.slice(1), [{ type: Page.Ready }, { type: Page.WorldInView, isInView: true }]);
  command(AppMessageType.Leave);
  assert.equal(port.closed, true);
  assert.deepEqual(sent.at(-1), { type: Page.Left, released: false });
  t.mock.timers.tick(10000);
  assert.equal(sent.length, 4);
});
