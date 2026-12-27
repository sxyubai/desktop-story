import assert from "node:assert/strict";
import "../core/pointers.js";

const ev = (id, type, at, x = 10, y = 20) => ({ id, type, at, x, y });
const make = () => {
  const events = [];
  return { events, p: createVirtualPointers((e) => events.push(e)) };
};
const feed = (p, list) => list.forEach((a) => p.apply(a));
const kinds = (events, type) => events.filter((e) => e.type === type);

// createPointerPlan: sorts by at, groups ties stably, leaves input untouched.
const input = [
  ev("b", "down", 20, 11, 12), ev("a", "down", 10, 1, 2),
  ev("c", "down", 20, 21, 22), ev("a", "move", 10, 3, 4),
  ev("b", "up", 20, 11, 12), ev("c", "up", 20, 21, 22),
  ev("a", "up", 10, 3, 4),
];
const snapshot = structuredClone(input);
const grouped = createPointerPlan(input);
assert.deepEqual(input, snapshot);
assert.deepEqual(grouped.map((g) => g.at), [10, 20]);
assert.deepEqual(grouped.map((g) => g.actions.map((a) => `${a.id}:${a.type}`)), [
  ["a:down", "a:move", "a:up"],
  ["b:down", "c:down", "b:up", "c:up"],
]);

// createPointerPlan: rejects invalid fields and illegal sequences.
const move = () => ev("p", "move", 0, 5, 6);
for (const patch of [
  { id: "" }, { id: 3 }, { at: -1 }, { at: Infinity }, { at: NaN },
  { type: "tap" }, { x: -1 }, { x: NaN }, { y: Infinity }, { y: "2" },
]) assert.throws(() => createPointerPlan([{ ...move(), ...patch }]));
assert.throws(() => createPointerPlan([]));
assert.throws(() => createPointerPlan([{ id: "p", at: 0, type: "move", x: 1 }]));
assert.throws(() => createPointerPlan([ev("p", "down", 0), ev("p", "down", 1)]));
assert.throws(() => createPointerPlan([ev("p", "up", 0)]));
assert.throws(() => createPointerPlan([ev("p", "down", 0)]));
assert.equal(createPointerPlan([
  ev("p", "down", 0), ev("p", "cancel", 1), ev("p", "down", 2), ev("p", "up", 3),
]).length, 4);

// click expands to down, up, click with fields.
{
  const { p, events } = make();
  p.apply(ev("p1", "click", 0, 12, 34));
  const nonMove = events.filter((e) => e.type !== "move");
  assert.deepEqual(nonMove.map((e) => e.type), ["down", "up", "click"]);
  const click = kinds(nonMove, "click")[0];
  assert.deepEqual([click.id, click.x, click.y, click.detail], ["p1", 12, 34, 1]);
}
// Different ids at one point stay independent.
{
  const { p, events } = make();
  feed(p, [ev("alpha", "click", 0, 50, 60), ev("beta", "click", 100, 50, 60)]);
  assert.deepEqual(kinds(events, "click").map((e) => [e.id, e.detail]), [["alpha", 1], ["beta", 1]]);
  assert.equal(kinds(events, "dblclick").length, 0);
}
// Same id/point 100ms apart: detail 1 then 2, then dblclick.
{
  const { p, events } = make();
  feed(p, [ev("p", "click", 0, 30, 40), ev("p", "click", 100, 30, 40)]);
  assert.deepEqual(kinds(events, "click").map((e) => e.detail), [1, 2]);
  assert.equal(kinds(events, "dblclick").length, 1);
}
// One dblclick action yields two clicks and one dblclick.
{
  const { p, events } = make();
  p.apply(ev("p", "dblclick", 0, 7, 8));
  assert.equal(kinds(events, "click").length, 2);
  assert.equal(kinds(events, "dblclick").length, 1);
}
// Interleaved pointers: A moves 20px, so only B clicks.
{
  const { p, events } = make();
  feed(p, [
    ev("A", "down", 0, 10, 20), ev("B", "down", 10, 80, 90),
    ev("A", "move", 20, 30, 20), ev("B", "up", 30, 80, 90),
    ev("A", "up", 40, 30, 20),
  ]);
  assert.deepEqual(kinds(events, "click").map((e) => e.id), ["B"]);
}
// cancelAll cancels each held pointer, with no click.
{
  const { p, events } = make();
  feed(p, [ev("A", "down", 0), ev("B", "down", 10)]);
  const mark = events.length;
  p.cancelAll();
  const after = events.slice(mark);
  assert.deepEqual(kinds(after, "cancel").map((e) => e.id).sort(), ["A", "B"]);
  assert.equal(after.every((e) => e.type === "cancel" || e.type === "move"), true);
  assert.equal(kinds(events, "click").length, 0);
}
// Distinct instances keep separate state.
{
  const one = make();
  const two = make();
  one.p.apply(ev("same", "click", 0, 5, 5));
  one.p.apply(ev("held", "down", 100, 1, 1));
  feed(two.p, [ev("same", "click", 0, 5, 5), ev("held", "down", 100, 1, 1), ev("held", "up", 200, 1, 1)]);
  assert.equal(kinds(two.events, "click")[0].detail, 1);
}
