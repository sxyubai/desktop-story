// Regression tests for chat channel routing and attachment lifecycles.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path'; import { fileURLToPath } from 'node:url'; import vm from 'node:vm';

const studio = name => readFileSync(path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'studio'), name), 'utf8');
if (!Uint8Array.prototype.toBase64) Object.defineProperty(Uint8Array.prototype, 'toBase64', { value() { return Buffer.from(this).toString('base64'); }, configurable: true });
if (!Uint8Array.fromBase64) Uint8Array.fromBase64 = encoded => Uint8Array.from(Buffer.from(encoded, 'base64'));

let passed = 0;
const test = (name, fn) => { try { fn(); passed++; console.log('ok - ' + name); } catch (e) { console.error('not ok - ' + name); throw e; } };

const vms = ['vm1', 'vm2', 'vm3'];
const names = { u1: 'Ann', u2: 'Ben', u3: 'Cam' };
const team = { id: 'g1', name: 'Team', members: Object.entries(names).map(([id, name]) => ({ id, name })) };
const makeProfiles = () => Object.fromEntries(vms.map((os, i) => {
  const id = 'u' + (i + 1), contacts = Object.keys(names).filter(x => x !== id).map(x => ({ id: x, name: names[x] }));
  return [os, { id, name: names[id], groups: [structuredClone(team)], contacts }];
}));

function makeRouterEnv() {
  const deliveries = [], systems = new Map(), listeners = [], origins = {};
  for (const os of vms) {
    const src = `https://${os}.studio.invalid/desk`; origins[os] = new URL(src).origin;
    systems.set(os, { src, contentWindow: {
      postMessage(message, origin) { deliveries.push({ os, origin, message: structuredClone(message) }); }
    } });
  }
  const ctx = vm.createContext({ systems, URL, Uint8Array, structuredClone,
    addEventListener(type, fn) { assert.equal(type, 'message'); listeners.push(fn); } });
  const factory = vm.runInContext(`(${studio('qq_router.js')})`, ctx);
  for (const channel of ['qq', 'wechat']) factory({ profiles: makeProfiles(), channel, machines: vms });
  return { origins, deliveries,
    send(channel, os, packet, origin = origins[os]) {
      for (const fn of listeners) fn({ data: { [channel + 'Send']: packet }, origin, source: systems.get(os).contentWindow });
    },
    spoof(data, origin, source) { for (const fn of listeners) fn({ data, origin, source }); },
    take() { return deliveries.splice(0); } };
}

test('router isolates qq/wechat private and group channels across VMs with same IDs', () => {
  const env = makeRouterEnv();
  const send = (channel, packet) => { env.send(channel, 'vm1', packet); return env.take(); };
  const bytesA = new Uint8Array([0, 1, 2, 255, 128]), bytesB = new Uint8Array([255, 0, 7, 42]);
  const att = (id, bytes) => ({ id, name: id + '.bin', size: bytes.length, type: 'file' });
  const base = { from: 'u1', to: 'u2', text: '私聊', uid: 'u1-1' };
  let got = send('qq', { ...base, attachment: att('a1', bytesA), body: bytesA });
  assert.deepEqual(got.map(d => [d.os, d.origin, Object.keys(d.message), d.message.qqReceive.attachment.id, [...d.message.qqReceive.body]]),
    [['vm2', env.origins.vm2, ['qqReceive'], 'a1', [...bytesA]]]);
  got = send('wechat', { ...base, uid: 'u1-2', attachment: att('a2', bytesB), body: bytesB });
  assert.deepEqual(got.map(d => [d.os, d.origin, Object.keys(d.message), [...d.message.wechatReceive.body]]),
    [['vm2', env.origins.vm2, ['wechatReceive'], [...bytesB]]]);
  const groupBase = { from: 'u1', to: 'g1', groupId: 'g1', text: '群聊', uid: 'u1-3' };
  got = send('qq', { ...groupBase, attachment: att('a3', bytesA), body: bytesA });
  assert.deepEqual(got.map(d => [d.os, Object.keys(d.message), d.message.qqReceive.groupId, [...d.message.qqReceive.body]]).sort(),
    [['vm2', ['qqReceive'], 'g1', [...bytesA]], ['vm3', ['qqReceive'], 'g1', [...bytesA]]]);
  got = send('wechat', { ...groupBase, text: '微信群聊', uid: 'u1-4' });
  assert.deepEqual(got.map(d => [d.os, Object.keys(d.message), d.message.wechatReceive.text]).sort(),
    [['vm2', ['wechatReceive'], '微信群聊'], ['vm3', ['wechatReceive'], '微信群聊']]);
});

test('router rejects unknown accounts, spoofed sources and origin mismatches', () => {
  const env = makeRouterEnv();
  const base = { from: 'u1', to: 'u2', text: 'hi', uid: 'u1-r' };
  env.send('qq', 'vm1', { ...base, to: 'ghost' }); env.send('qq', 'vm1', { ...base, from: 'u2' });
  env.send('qq', 'vm1', base, 'https://evil.invalid'); env.send('qq', 'vm1', { ...base, to: 'g1', groupId: 'missing' });
  env.spoof({ qqSend: base }, env.origins.vm1, { postMessage() { throw Error('must not deliver'); } });
  assert.equal(env.take().length, 0);
  env.send('wechat', 'vm1', { ...base, uid: 'u1-ok' });
  assert.equal(env.take().length, 1);
});

function makeHost() {
  const diskFiles = new Map(), diskDirs = new Set(), sourceFiles = new Map();
  const disk = {
    desktop: 'C:/Users/demo/Desktop',
    read: p => { const b = diskFiles.get(p); assert.ok(b, 'missing ' + p); return new Uint8Array(b); },
    exists: p => diskFiles.has(p) || diskDirs.has(p), mkdir: p => diskDirs.add(p),
    write: (p, bytes, opts) => {
      assert.ok(!diskFiles.has(p), 'mock write must not overwrite'); diskFiles.set(p, new Uint8Array(bytes));
      return { name: p.split('/').pop(), path: p, modified: opts?.modified };
    },
    pathOf: id => id
  };
  const host = {
    files: disk, clips: { state: () => ({}) },
    apps: { lookup: data => { const f = sourceFiles.get(data.ref.id); assert.ok(f, 'unknown ' + data.ref.id); return f; },
      reference: file => ({ id: file.path, name: file.name }), open() {}, send() {} }
  };
  const addFile = (p, bytes, modified = 1700000000000) => {
    const name = p.split('/').pop(); sourceFiles.set(p, { path: p, name, modified });
    diskFiles.set(p, new Uint8Array(bytes));
    return host.apps.reference({ path: p, name });
  };
  return { host, diskFiles, addFile };
}
function makeMailbox() {
  const sent = [], received = [], mailbox = {
    send(text, attachment) { const uid = 'msg-' + (sent.length + 1); sent.push({ text, attachment, uid }); return uid; },
    receive(packet, visible) { received.push({ packet, visible }); return true; },
    snapshot: () => ({ selected: 'peer' }) };
  return { sent, received, mailbox };
}
const filesSandbox = { window: {}, Uint8Array, crypto: { randomUUID }, clearTimeout };
vm.runInContext(studio('chat_files.js'), vm.createContext(filesSandbox));
const createChatFiles = filesSandbox.window.createChatFiles;
function chatFixture() {
  const env = makeHost(), box = makeMailbox();
  return { env, box, chat: createChatFiles(env.host, () => box.mailbox, false, 'qq') };
}
function receive(chat, box, { id, name, bytes, type = 'file', modified = 303 }, visible = false) {
  const packet = { from: 'peer', to: 'me', text: '[文件] ' + name, uid: 'in-' + id, attachment: { id, name, size: bytes.length, modified, type } };
  chat.receive(packet, bytes, visible);
  return packet;
}

test('createChatFiles snapshots sent bytes and classifies image vs file', () => {
  const { env, box, chat } = chatFixture();
  const imageBytes = new Uint8Array([137, 80, 78, 71, 0, 255]), fileBytes = new Uint8Array([0, 1, 2, 255, 128]);
  const image = chat.send({ ref: env.addFile('C:/work/pic.png', imageBytes, 101) });
  const file = chat.send({ ref: env.addFile('C:/work/blob.bin', fileBytes, 202) });
  assert.deepEqual(box.sent.map(s => [s.text, s.attachment.type, s.attachment.size, s.attachment.modified]),
    [['[图片] pic.png', 'image', imageBytes.length, 101], ['[文件] blob.bin', 'file', fileBytes.length, 202]]);
  assert.deepEqual([image.uid, image.id, file.uid, file.id], [box.sent[0].uid, box.sent[0].attachment.id, box.sent[1].uid, box.sent[1].attachment.id]);
  for (const [p, bytes] of [['C:/work/pic.png', [9]], ['C:/work/blob.bin', [9, 9, 9]]]) env.diskFiles.set(p, new Uint8Array(bytes));
  for (const [i, bytes] of [imageBytes, fileBytes].entries())
    assert.deepEqual([...chat.outgoing({ attachment: box.sent[i].attachment })], [...bytes]);
});

test('createChatFiles deduplicates receives, rejects overwrite, saves as, and rejects', () => {
  const { env, box, chat } = chatFixture();
  const incoming = new Uint8Array([0, 255, 1, 128]);
  const packet = receive(chat, box, { id: 'att-1', name: 'doc.bin', bytes: incoming });
  assert.deepEqual([box.received.length, box.received[0].packet.attachment.id, box.received[0].visible,
    chat.record('att-1').status, [...chat.outgoing(packet)]], [1, 'att-1', false, 'pending', [...incoming]]);
  receive(chat, box, { id: 'att-1', name: 'doc.bin', bytes: new Uint8Array([9, 9]) });
  assert.deepEqual([box.received.length, chat.record('att-1').status, [...chat.outgoing(packet)]], [1, 'pending', [...incoming]]);
  const existing = new Uint8Array([6, 6, 6]); env.diskFiles.set('C:/Users/demo/Downloads/doc.bin', new Uint8Array(existing));
  assert.throws(() => chat.accept({ id: 'att-1' }), /同名文件已存在/);
  assert.deepEqual([...env.diskFiles.get('C:/Users/demo/Downloads/doc.bin')], [...existing]);
  assert.deepEqual([chat.record('att-1').status, [...chat.outgoing(packet)]], ['pending', [...incoming]]);
  const target = 'D:/saved/doc-copy.bin';
  assert.equal(chat.accept({ id: 'att-1', path: target }), target);
  const media = chat.actions.media({ id: 'att-1' });
  assert.deepEqual([[...env.diskFiles.get(target)], media.status, media.path, chat.record('att-1').status], [[...incoming], 'saved', target, 'saved']);
  assert.throws(() => chat.accept({ id: 'att-1', path: 'D:/saved/again.bin' }), /此文件已处理/);
  const rejectPacket = receive(chat, box, { id: 'att-2', name: 'drop.bin', bytes: new Uint8Array([7, 0, 8]) }); chat.reject({ id: 'att-2' });
  const rejected = chat.actions.media({ id: 'att-2' });
  assert.deepEqual([rejected.status, rejected.path, chat.record('att-2').status, chat.outgoing(rejectPacket)], ['rejected', null, 'rejected', null]);
  assert.throws(() => chat.accept({ id: 'att-2', path: 'D:/saved/drop.bin' }), /此文件已处理/);
});

test('createChatFiles save/load restores bytes and statuses', () => {
  const { env, box, chat } = chatFixture();
  const outBytes = new Uint8Array([11, 0, 255, 22]);
  const sentResult = chat.send({ ref: env.addFile('C:/work/out.bin', outBytes, 404) }); const outAttachment = box.sent[0].attachment;
  env.diskFiles.set('C:/work/out.bin', new Uint8Array([99]));
  const savedBytes = new Uint8Array([1, 2, 255]);
  receive(chat, box, { id: 'att-saved', name: 'saved.bin', bytes: savedBytes, modified: 505 }); chat.accept({ id: 'att-saved', path: 'D:/saved/kept.bin' });
  const pendingBytes = new Uint8Array([0, 128, 255, 3]);
  const pendingPacket = receive(chat, box, { id: 'att-pending', name: 'pending.bin', bytes: pendingBytes, modified: 606 });
  receive(chat, box, { id: 'att-rejected', name: 'rejected.bin', bytes: new Uint8Array([4, 5]) }); chat.reject({ id: 'att-rejected' });
  const snapshot = JSON.parse(JSON.stringify(chat.save()));
  const restored = createChatFiles(env.host, () => makeMailbox().mailbox, false, 'qq');
  restored.load(snapshot);
  assert.deepEqual([restored.record(sentResult.id).status, [...restored.outgoing({ attachment: outAttachment })]], ['sent', [...outBytes]]);
  const savedMedia = restored.actions.media({ id: 'att-saved' });
  assert.deepEqual([restored.record('att-saved').status, [...restored.outgoing({ attachment: { id: 'att-saved' } })], savedMedia.status, savedMedia.path],
    ['saved', [...savedBytes], 'saved', 'D:/saved/kept.bin']);
  assert.deepEqual([restored.record('att-pending').status, [...restored.outgoing(pendingPacket)]], ['pending', [...pendingBytes]]);
  assert.equal(restored.accept({ id: 'att-pending', path: 'D:/saved/pending-after-load.bin' }), 'D:/saved/pending-after-load.bin');
  assert.deepEqual([...env.diskFiles.get('D:/saved/pending-after-load.bin')], [...pendingBytes]);
  const rejectedMedia = restored.actions.media({ id: 'att-rejected' });
  assert.deepEqual([restored.record('att-pending').status, restored.record('att-rejected').status, restored.outgoing({ attachment: { id: 'att-rejected' } }), rejectedMedia.status, rejectedMedia.path],
    ['saved', 'rejected', null, 'rejected', null]);
  assert.throws(() => restored.accept({ id: 'att-rejected', path: 'D:/saved/never.bin' }), /此文件已处理/);
});

console.log(`${passed} tests passed`);
