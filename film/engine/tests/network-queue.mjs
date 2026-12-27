import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../core/network_queue.js', import.meta.url), 'utf8');
const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(source, sandbox, { filename: 'network_queue.js' });
const createNetworkQueue = sandbox.window.createNetworkQueue;

function makeClock() {
  let time = 0;
  let nextId = 1;
  const timers = new Map();

  function nextDue(target) {
    let best = null;
    for (const timer of timers.values()) {
      if (timer.at > target) continue;
      if (
        best === null ||
        timer.at < best.at ||
        (timer.at === best.at && timer.id < best.id)
      ) {
        best = timer;
      }
    }
    return best;
  }

  return {
    now: () => time,
    setTimer(callback, delay) {
      if (typeof delay !== 'number' || !Number.isFinite(delay) || delay < 0) {
        throw new Error(`invalid timer delay: ${delay}`);
      }
      const id = nextId++;
      timers.set(id, { id, at: time + delay, callback });
      return id;
    },
    clearTimer(id) {
      timers.delete(id);
    },
    advance(ms) {
      const target = time + ms;
      let steps = 0;
      for (;;) {
        const timer = nextDue(target);
        if (timer === null) break;
        if (++steps > 1_000_000) throw new Error('timer loop did not settle');
        timers.delete(timer.id);
        time = timer.at;
        timer.callback();
      }
      time = target;
    },
    get timerCount() {
      return timers.size;
    }
  };
}

function setup(names, onDeliver) {
  const clock = makeClock();
  const delivered = [];
  const queue = createNetworkQueue({
    names,
    now: clock.now,
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer,
    deliver(from, to, msg) {
      delivered.push({ from, to, msg, at: clock.now() });
      if (onDeliver) onDeliver(from, to, msg, queue);
    }
  });
  return { queue, clock, delivered };
}

function plain(value) {
  return { ...value };
}

let passed = 0;
function test(name, run) {
  try {
    run();
    passed += 1;
  } catch (error) {
    console.error(`FAILED: ${name}`);
    throw error;
  }
}

test('defaults, snapshots and synchronous zero-delay delivery', () => {
  assert.equal(typeof createNetworkQueue, 'function');
  const { queue, clock, delivered } = setup(['a', 'b']);
  assert.deepEqual(plain(queue.state('a')), {
    online: true,
    latency: 0,
    kbps: 0,
    pending: 0
  });

  const snapshot = queue.state('a');
  snapshot.online = false;
  snapshot.pending = 99;
  assert.equal(queue.state('a').online, true);
  assert.equal(queue.state('a').pending, 0);

  const message = { text: 'hello' };
  queue.send('a', 'b', message);
  assert.equal(delivered.length, 1);
  assert.strictEqual(delivered[0].msg, message);
  assert.equal(delivered[0].from, 'a');
  assert.equal(delivered[0].to, 'b');
  assert.equal(delivered[0].at, 0);
  assert.equal(queue.state('a').pending, 0);
  assert.equal(queue.state('b').pending, 0);
  assert.equal(clock.timerCount, 0);
});

test('pending counts packets involving each endpoint', () => {
  const during = [];
  const { queue, clock, delivered } = setup(['a', 'b', 'c'], (from, to, msg, q) => {
    during.push({
      msg,
      a: q.state('a').pending,
      b: q.state('b').pending,
      c: q.state('c').pending
    });
  });
  for (const name of ['a', 'b', 'c']) queue.configure(name, { latency: 10 });

  queue.send('a', 'b', 'ab');
  queue.send('b', 'a', 'ba');
  queue.send('c', 'b', 'cb');
  assert.equal(queue.state('a').pending, 2);
  assert.equal(queue.state('b').pending, 3);
  assert.equal(queue.state('c').pending, 1);

  clock.advance(10);
  assert.deepEqual(delivered.map((item) => item.msg), ['ab', 'ba', 'cb']);
  assert.deepEqual(during[0], { msg: 'ab', a: 1, b: 2, c: 1 });
  assert.deepEqual(during[2], { msg: 'cb', a: 0, b: 0, c: 0 });
  for (const name of ['a', 'b', 'c']) {
    assert.equal(queue.state(name).pending, 0);
  }

  queue.send('a', 'a', 'self');
  assert.equal(queue.state('a').pending, 1);
  clock.advance(10);
  assert.equal(queue.state('a').pending, 0);
  assert.equal(delivered.at(-1).msg, 'self');
});

test('delay is max endpoint latency plus serialization at slowest positive rate', () => {
  const { queue, clock, delivered } = setup(['a', 'b']);
  queue.configure('a', { latency: 30 });
  queue.configure('b', { latency: 20, kbps: 80 });
  queue.send('a', 'b', 'first', 1000);
  clock.advance(129);
  assert.equal(delivered.length, 0);
  assert.equal(queue.state('a').pending, 1);
  clock.advance(1);
  assert.equal(delivered.length, 1);
  assert.equal(delivered[0].at, 130);

  queue.configure('a', { latency: 5, kbps: 0 });
  queue.configure('b', { latency: 5, kbps: 200 });
  queue.send('a', 'b', 'one-limited', 1000);
  clock.advance(45);
  assert.equal(delivered.at(-1).msg, 'one-limited');
  assert.equal(delivered.at(-1).at, 175);

  queue.configure('a', { kbps: 100 });
  queue.send('a', 'b', 'two-limited', 1000);
  clock.advance(85);
  assert.equal(delivered.at(-1).msg, 'two-limited');
  assert.equal(delivered.at(-1).at, 260);

  queue.configure('a', { kbps: 0 });
  queue.configure('b', { kbps: 0 });
  queue.send('a', 'b', 'unlimited', 100000);
  clock.advance(5);
  assert.equal(delivered.at(-1).msg, 'unlimited');
  assert.equal(delivered.at(-1).at, 265);
});

test('same-direction FIFO and opposite directions are independent', () => {
  const { queue, clock, delivered } = setup(['a', 'b']);
  queue.configure('a', { kbps: 8 });
  queue.configure('b', { kbps: 8 });
  queue.send('a', 'b', 'a1', 1000);
  queue.send('a', 'b', 'a2', 100);
  queue.send('b', 'a', 'b1', 100);
  queue.send('b', 'a', 'b2', 1000);

  clock.advance(100);
  assert.deepEqual(delivered.map((item) => [item.msg, item.at]), [['b1', 100]]);
  clock.advance(900);
  assert.deepEqual(delivered.map((item) => [item.msg, item.at]), [
    ['b1', 100],
    ['a1', 1000]
  ]);
  clock.advance(100);
  assert.deepEqual(delivered.map((item) => [item.msg, item.at]), [
    ['b1', 100],
    ['a1', 1000],
    ['b2', 1100],
    ['a2', 1100]
  ]);
});

test('offline pauses timing and recovery continues the remainder', () => {
  const { queue, clock, delivered } = setup(['a', 'b', 'c']);
  queue.configure('a', { latency: 100 });
  queue.configure('c', { latency: 20 });
  queue.send('a', 'b', 'ab');
  queue.send('c', 'b', 'cb');

  clock.advance(20);
  assert.deepEqual(delivered.map((item) => item.msg), ['cb']);
  queue.configure('a', { online: false });
  queue.configure('b', { online: false });
  queue.configure('b', { online: true });
  clock.advance(100);
  assert.equal(delivered.length, 1);
  assert.equal(queue.state('a').pending, 1);
  assert.equal(queue.state('b').pending, 1);

  queue.configure('a', { online: true });
  clock.advance(79);
  assert.equal(delivered.length, 1);
  clock.advance(1);
  assert.equal(delivered.length, 2);
  assert.equal(delivered[1].msg, 'ab');
  assert.equal(delivered[1].at, 200);
});

test('offline sends wait for both endpoints and then deliver immediately at zero delay', () => {
  const { queue, clock, delivered } = setup(['a', 'b']);
  queue.configure('a', { online: false });
  queue.send('a', 'b', 'from-offline');
  assert.equal(delivered.length, 0);
  assert.equal(queue.state('a').pending, 1);
  clock.advance(50);
  assert.equal(delivered.length, 0);
  const state = queue.configure('a', { online: true });
  assert.equal(delivered.length, 1);
  assert.equal(delivered[0].at, 50);
  assert.equal(state.pending, 0);

  queue.configure('b', { online: false });
  queue.send('a', 'b', 'to-offline');
  clock.advance(50);
  assert.equal(delivered.length, 1);
  queue.configure('b', { online: true });
  assert.equal(delivered.length, 2);
  assert.equal(delivered[1].msg, 'to-offline');
  assert.equal(queue.state('a').pending, 0);
});

test('latency changes affect only packets that start afterwards', () => {
  const { queue, clock, delivered } = setup(['a', 'b']);
  queue.configure('a', { latency: 100 });
  queue.send('a', 'b', 'first');
  queue.send('a', 'b', 'second');
  clock.advance(20);
  queue.configure('a', { latency: 10 });

  clock.advance(80);
  assert.deepEqual(delivered.map((item) => [item.msg, item.at]), [['first', 100]]);
  clock.advance(9);
  assert.equal(delivered.length, 1);
  clock.advance(1);
  assert.deepEqual(delivered.map((item) => [item.msg, item.at]), [
    ['first', 100],
    ['second', 110]
  ]);
});

test('rate changes apply when a queued packet starts, not to the active one', () => {
  const { queue, clock, delivered } = setup(['a', 'b']);
  queue.configure('a', { kbps: 8 });
  queue.configure('b', { kbps: 8 });
  queue.send('a', 'b', 'first', 1000);
  queue.send('a', 'b', 'second', 1000);
  clock.advance(100);
  queue.configure('a', { kbps: 8000 });
  queue.configure('b', { kbps: 8000 });

  clock.advance(900);
  assert.deepEqual(delivered.map((item) => [item.msg, item.at]), [['first', 1000]]);
  clock.advance(1);
  assert.deepEqual(delivered.map((item) => [item.msg, item.at]), [
    ['first', 1000],
    ['second', 1001]
  ]);
});

test('strict validation and atomic configure', () => {
  assert.throws(() => createNetworkQueue({ names: 'a', deliver() {} }));
  assert.throws(() => createNetworkQueue({ names: [1], deliver() {} }));
  assert.throws(() => createNetworkQueue({ names: ['a', 'a'], deliver() {} }));
  assert.throws(() => createNetworkQueue({ names: ['a'] }));
  assert.throws(() => createNetworkQueue({ names: ['a'], deliver() {}, now: 1 }));
  assert.throws(() => createNetworkQueue({ names: ['a'], deliver() {}, setTimer: 1 }));

  const { queue, clock } = setup(['a', 'b']);
  queue.configure('a', { latency: 10, kbps: 20 });
  const before = plain(queue.state('a'));

  assert.throws(() => queue.configure('missing', { online: false }));
  assert.throws(() => queue.configure('a', { pending: 0 }));
  assert.throws(() => queue.configure('a', { latency: 5, extra: true }));
  assert.throws(() => queue.configure('a', { online: false, latency: -1 }));
  assert.throws(() => queue.configure('a', { online: false, latency: NaN }));
  assert.throws(() => queue.configure('a', { latency: Infinity }));
  assert.throws(() => queue.configure('a', { online: 'yes' }));
  assert.throws(() => queue.configure('a', { kbps: -5 }));
  assert.throws(() => queue.configure('a', { kbps: '10' }));
  assert.throws(() => queue.configure('a', null));
  assert.throws(() => queue.configure('a', []));
  assert.throws(() => queue.state('missing'));
  assert.deepEqual(plain(queue.state('a')), before);

  assert.throws(() => queue.send('a', 'missing', 'x'));
  assert.throws(() => queue.send('missing', 'b', 'x'));
  assert.throws(() => queue.send('a', 'b', 'x', -1));
  assert.throws(() => queue.send('a', 'b', 'x', NaN));
  assert.throws(() => queue.send('a', 'b', 'x', '0'));
  assert.equal(queue.state('a').pending, 0);
  assert.equal(queue.state('b').pending, 0);
  assert.equal(clock.timerCount, 0);
  assert.deepEqual(plain(queue.configure('a', {})), before);
});

test('reset clears queues, timers and pending while keeping configuration', () => {
  const { queue, clock, delivered } = setup(['a', 'b']);
  queue.configure('a', { latency: 50 });
  queue.configure('b', { kbps: 16 });
  queue.send('a', 'b', 'one', 100);
  queue.send('a', 'b', 'two', 100);
  clock.advance(30);
  assert.equal(queue.state('a').pending, 2);
  assert.ok(clock.timerCount > 0);

  queue.reset();
  assert.deepEqual(plain(queue.state('a')), {
    online: true,
    latency: 50,
    kbps: 0,
    pending: 0
  });
  assert.deepEqual(plain(queue.state('b')), {
    online: true,
    latency: 0,
    kbps: 16,
    pending: 0
  });
  assert.equal(clock.timerCount, 0);
  clock.advance(1000);
  assert.equal(delivered.length, 0);

  queue.send('a', 'b', 'three', 100);
  clock.advance(99);
  assert.equal(delivered.length, 0);
  clock.advance(1);
  assert.equal(delivered.length, 1);
  assert.equal(delivered[0].msg, 'three');
  assert.equal(delivered[0].at, 1130);
});

test('zero-delay callback chains do not overflow the stack', () => {
  const total = 20000;
  let seen = 0;
  const queue = createNetworkQueue({
    names: ['a', 'b'],
    now: () => 0,
    setTimer() {
      throw new Error('zero-delay chain should not need a timer');
    },
    clearTimer() {},
    deliver(from, to, msg) {
      seen += 1;
      if (msg + 1 < total) queue.send(from, to, msg + 1);
    }
  });
  queue.send('a', 'b', 0);
  assert.equal(seen, total);
  assert.equal(queue.state('a').pending, 0);
  assert.equal(queue.state('b').pending, 0);
});

test('save and resume preserves partial delays, FIFO and an offline link', () => {
  const { queue, clock, delivered } = setup(['a','b']);
  queue.configure('a',{latency:90,kbps:8});
  queue.send('a','b','file',10);
  queue.send('a','b','text');
  clock.advance(35);
  queue.suspend(true);
  clock.advance(150);
  const packets = queue.waiting();
  assert.equal(packets[0].remaining,65);
  assert.equal(packets[1].remaining,null);
  assert.equal(queue.state('a').online,true);
  assert.equal(delivered.length,0);
  queue.reset();
  queue.configure('b',{online:false});
  for(const p of packets)queue.send(p.from,p.to,p.msg,p.bytes,p.remaining);
  queue.suspend(false);
  clock.advance(120);
  queue.configure('b',{online:true});
  clock.advance(64);
  assert.equal(delivered.length,0);
  clock.advance(1);
  assert.equal(delivered[0].msg,'file');
  clock.advance(90);
  assert.equal(delivered[1].msg,'text');
  assert.equal(queue.waiting().length,0);
});

test('disconnect cancels remote copies without resetting chat timers or dropping replies', () => {
  const { queue, clock, delivered } = setup(['a','b']);
  queue.configure('a',{latency:100});
  queue.send('a','b','copy');
  queue.send('a','b','chat');
  queue.send('b','a','reply');
  queue.send('b','a','copy');
  clock.advance(60);
  assert.equal(queue.cancel(msg=>msg==='copy'),2);
  assert.equal(queue.state('a').pending,2);
  clock.advance(40);
  assert.deepEqual(delivered.map(p=>p.msg),['reply']);
  clock.advance(60);
  assert.deepEqual(delivered.map(p=>p.msg),['reply','chat']);
  assert.equal(queue.state('b').pending,0);
  queue.configure('b',{online:false});
  queue.send('b','a','copy');
  assert.equal(queue.cancel(msg=>msg==='copy'),1);
  assert.equal(queue.waiting().length,0);
  assert.equal(queue.state('a').pending,0);
});

console.log(`network-queue: ${passed} tests passed`);
