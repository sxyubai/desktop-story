(function (root) {
  'use strict';

  const SETTING_KEYS = new Set(['online', 'latency', 'kbps']);

  function defaultNow() {
    if (root && root.performance && typeof root.performance.now === 'function') {
      return root.performance.now();
    }
    if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
      return performance.now();
    }
    return Date.now();
  }

  function defaultSetTimer(callback, delay) {
    if (root && typeof root.setTimeout === 'function') {
      return root.setTimeout(callback, delay);
    }
    return setTimeout(callback, delay);
  }

  function defaultClearTimer(id) {
    if (root && typeof root.clearTimeout === 'function') {
      return root.clearTimeout(id);
    }
    return clearTimeout(id);
  }

  function requireFunction(value, name) {
    if (typeof value !== 'function') {
      throw new TypeError(`${name} must be a function`);
    }
    return value;
  }

  function createNetworkQueue(options) {
    if (options === null || typeof options !== 'object' || Array.isArray(options)) {
      throw new TypeError('options must be an object');
    }

    const { names, deliver } = options;
    if (!Array.isArray(names) || names.some((name) => typeof name !== 'string')) {
      throw new TypeError('names must be an array of strings');
    }
    if (new Set(names).size !== names.length) {
      throw new Error('names must be unique');
    }
    if (typeof deliver !== 'function') {
      throw new TypeError('deliver must be a function');
    }

    const now = options.now === undefined ? defaultNow : requireFunction(options.now, 'now');
    const setTimer = options.setTimer === undefined
      ? defaultSetTimer
      : requireFunction(options.setTimer, 'setTimer');
    const clearTimer = options.clearTimer === undefined
      ? defaultClearTimer
      : requireFunction(options.clearTimer, 'clearTimer');

    const machines = new Map();
    const pending = new Map();
    const flows = new Map();
    for (const name of names) {
      machines.set(name, { online: true, latency: 0, kbps: 0 });
      pending.set(name, 0);
      flows.set(name, new Map());
    }

    const ready = [];
    let draining = false;
    let suspended = false;

    function requireMachine(name) {
      if (typeof name !== 'string' || !machines.has(name)) {
        throw new Error(`unknown machine: ${String(name)}`);
      }
      return machines.get(name);
    }

    function snapshot(name) {
      const cfg = machines.get(name);
      return {
        online: cfg.online,
        latency: cfg.latency,
        kbps: cfg.kbps,
        pending: pending.get(name)
      };
    }

    function getFlow(from, to) {
      const byTarget = flows.get(from);
      let flow = byTarget.get(to);
      if (flow === undefined) {
        flow = {
          from,
          to,
          items: [],
          head: 0,
          active: false,
          remaining: 0,
          timer: null,
          timerSeq: 0,
          startedAt: 0,
          ready: false
        };
        byTarget.set(to, flow);
      }
      return flow;
    }

    function hasQueued(flow) {
      return flow.head < flow.items.length;
    }

    function linkOnline(flow) {
      return machines.get(flow.from).online && machines.get(flow.to).online;
    }

    function packetDelay(packet) {
      const from = machines.get(packet.from);
      const to = machines.get(packet.to);
      const latency = Math.max(from.latency, to.latency);

      let rate = 0;
      if (from.kbps > 0) rate = from.kbps;
      if (to.kbps > 0 && (rate === 0 || to.kbps < rate)) rate = to.kbps;

      const serialization = rate === 0 ? 0 : (packet.bytes * 8) / rate;
      return latency + serialization;
    }

    function enqueueReady(flow) {
      if (!flow.ready) {
        flow.ready = true;
        ready.push(flow);
      }
    }

    function cancelTimer(flow) {
      if (flow.timer !== null) {
        clearTimer(flow.timer);
        flow.timer = null;
        flow.timerSeq += 1;
      }
    }

    function scheduleTimer(flow) {
      const seq = flow.timerSeq + 1;
      flow.timerSeq = seq;
      flow.startedAt = now();
      const delay = Math.min(flow.remaining, 2147483647);
      const id = setTimer(() => {
        if (flow.timerSeq !== seq) return;
        flow.timer = null;
        flow.timerSeq += 1;
        flow.startedAt = 0;
        flow.remaining -= delay;
        if (flow.remaining > 0) return scheduleTimer(flow);
        enqueueReady(flow);
        drain();
      }, delay);
      if (flow.timerSeq === seq) flow.timer = id;
    }

    function pauseFlow(flow) {
      if (flow.timer === null) return;
      const elapsed = Math.max(0, now() - flow.startedAt);
      flow.remaining = Math.max(0, flow.remaining - elapsed);
      clearTimer(flow.timer);
      flow.timer = null;
      flow.timerSeq += 1;
      flow.startedAt = 0;
    }

    function advanceFlow(flow) {
      if (suspended || !hasQueued(flow) || !linkOnline(flow)) return;

      if (!flow.active) {
        flow.active = true;
        const head = flow.items[flow.head];
        flow.remaining = head.remaining ?? packetDelay(head);
        flow.startedAt = 0;
        if (flow.remaining <= 0) {
          flow.remaining = 0;
          enqueueReady(flow);
        } else {
          scheduleTimer(flow);
        }
        return;
      }

      if (flow.timer !== null) return;
      if (flow.remaining <= 0) {
        flow.remaining = 0;
        enqueueReady(flow);
      } else {
        scheduleTimer(flow);
      }
    }

    function popHead(flow) {
      const packet = flow.items[flow.head];
      flow.items[flow.head] = undefined; // Release large attachments immediately.
      flow.head += 1;
      if (flow.head === flow.items.length) {
        flow.items = [];
        flow.head = 0;
      } else if (flow.head > 256 && flow.head * 2 >= flow.items.length) {
        flow.items = flow.items.slice(flow.head);
        flow.head = 0;
      }
      return packet;
    }

    function uncount(packet) {
      pending.set(packet.from, pending.get(packet.from) - 1);
      if (packet.to !== packet.from) {
        pending.set(packet.to, pending.get(packet.to) - 1);
      }
    }

    function deliverHead(flow) {
      const packet = popHead(flow);
      flow.active = false;
      flow.remaining = 0;
      flow.startedAt = 0;

      uncount(packet);

      try {
        deliver(packet.from, packet.to, packet.msg);
      } finally {
        if (!flow.active) advanceFlow(flow);
      }
    }

    function drain() {
      if (draining) return;
      draining = true;
      try {
        while (ready.length > 0) {
          const flow = ready.shift();
          flow.ready = false;
          if (!flow.active || flow.remaining > 0) continue;
          if (!hasQueued(flow)) {
            flow.active = false;
            continue;
          }
          if (suspended || !linkOnline(flow)) continue;
          deliverHead(flow);
        }
      } finally {
        draining = false;
      }
    }

    function incidentFlows(name) {
      const result = new Set(flows.get(name).values());
      for (const byTarget of flows.values()) {
        const flow = byTarget.get(name);
        if (flow !== undefined) result.add(flow);
      }
      return result;
    }

    function validatePatch(patch) {
      if (patch === null || typeof patch !== 'object' || Array.isArray(patch)) {
        throw new TypeError('patch must be an object');
      }

      const updates = {};
      for (const key of Reflect.ownKeys(patch)) {
        if (typeof key !== 'string' || !SETTING_KEYS.has(key)) {
          throw new TypeError(`unsupported setting: ${String(key)}`);
        }
        const value = patch[key];
        if (key === 'online') {
          if (typeof value !== 'boolean') {
            throw new TypeError('online must be a boolean');
          }
          updates.online = value;
        } else {
          if (typeof value !== 'number' || !Number.isFinite(value)) {
            throw new TypeError(`${key} must be a finite number`);
          }
          if (value < 0) {
            throw new RangeError(`${key} must be >= 0`);
          }
          updates[key] = value === 0 ? 0 : value;
        }
      }
      return updates;
    }

    function configure(name, patch) {
      requireMachine(name);
      const updates = validatePatch(patch);
      Object.assign(machines.get(name), updates);

      if (updates.online !== undefined) {
        for (const flow of incidentFlows(name)) {
          if (updates.online) {
            advanceFlow(flow);
          } else {
            pauseFlow(flow);
          }
        }
      }
      if (updates.online === true) drain();
      return snapshot(name);
    }

    function state(name) {
      requireMachine(name);
      return snapshot(name);
    }

    function send(from, to, msg, bytes = 0, remaining = null) {
      requireMachine(from);
      requireMachine(to);
      if (typeof bytes !== 'number' || !Number.isFinite(bytes)) {
        throw new TypeError('bytes must be a finite number');
      }
      if (bytes < 0) {
        throw new RangeError('bytes must be >= 0');
      }

      if (remaining !== null && (!Number.isFinite(remaining) || remaining < 0))
        throw new RangeError('invalid remaining delay');
      const flow = getFlow(from, to);
      flow.items.push({ from, to, msg, bytes: bytes === 0 ? 0 : bytes, remaining });
      pending.set(from, pending.get(from) + 1);
      if (to !== from) {
        pending.set(to, pending.get(to) + 1);
      }

      advanceFlow(flow);
      drain();
    }

    // Hold timers without toggling the network icon while a whole cast is saved.
    function suspend(value) {
      if (suspended === value) return;
      suspended = value;
      for (const targets of flows.values()) {
        for (const flow of targets.values()) {
          if (suspended) pauseFlow(flow);
          else advanceFlow(flow);
        }
      }
      if (!suspended) drain();
    }

    function waiting() {
      const result = [];
      for (const targets of flows.values()) {
        for (const flow of targets.values()) {
          for (let i = flow.head; i < flow.items.length; i++) {
            const packet = flow.items[i];
            let remaining = packet.remaining;
            if (i === flow.head && flow.active) {
              const elapsed = flow.timer === null ? 0 : Math.max(0, now() - flow.startedAt);
              remaining = Math.max(0, flow.remaining - elapsed);
            }
            result.push({ ...packet, remaining });
          }
        }
      }
      return result;
    }

    // Drop invalidated transfers without restarting unrelated head timers.
    function cancel(matches) {
      let count = 0;
      for (const targets of flows.values()) {
        for (const flow of targets.values()) {
          if (!hasQueued(flow)) continue;
          const first = flow.items[flow.head];
          const keep = [];
          for (let i = flow.head; i < flow.items.length; i++) {
            const packet = flow.items[i];
            if (matches(packet.msg)) {
              uncount(packet);
              count++;
            } else {
              keep.push(packet);
            }
          }
          flow.items = keep;
          flow.head = 0;
          if (keep[0] === first) continue;
          cancelTimer(flow);
          flow.active = false;
          flow.remaining = 0;
          advanceFlow(flow);
        }
      }
      drain();
      return count;
    }

    function reset() {
      ready.length = 0;
      for (const name of names) pending.set(name, 0);
      for (const byTarget of flows.values()) {
        for (const flow of byTarget.values()) {
          cancelTimer(flow);
          flow.timerSeq += 1;
          flow.items = [];
          flow.head = 0;
          flow.active = false;
          flow.remaining = 0;
          flow.startedAt = 0;
          flow.ready = false;
        }
      }
    }

    return { configure, state, send, reset, suspend, waiting, cancel };
  }

  root.createNetworkQueue = createNetworkQueue;
})(typeof window !== 'undefined' && window !== null ? window : globalThis);
