import test from "node:test";
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import { createCoordinator } from "../lib/release/coordinator";
import { createMaintenance, readReleaseWindow, rememberPause } from "../lib/release/maintenance";

const origin = "https://test.gptiti.com";
const start = "2030-03-14T10:00:00Z", end = "2030-03-14T10:05:00Z";
const slot = { origin, start, end };
const plan = { window: slot };

function fixture() {
  let t = Date.parse(start);
  const now = () => t;
  const gate = createMaintenance(origin, now, () => 0);
  const runtime = createCoordinator(gate, now);
  return { gate, runtime, jump(ms: number) { t += ms; } };
}

test("no production or test window by default, no subdomain or HTTP fallback", () => {
  const { gate } = fixture();
  assert.equal(gate.paused(), false);
  for (const site of ["http://test.gptiti.com", "https://test.gptiti.com:8443", "https://test.gptiti.com.invalid", "https://gptiti.com"]) {
    assert.ok(!readReleaseWindow(plan, site));
  }
  assert.deepEqual(readReleaseWindow(plan, origin), { start: Date.parse(start), end: Date.parse(end) });
  assert.ok(!readReleaseWindow({ window: { ...slot, origin: "https://gptiti.com" } }, origin));
});

test("invalid, reversed, malformed, excessive and expired windows do not start a pause", () => {
  for (const bad of [null, {}, false, "2030-02-31T10:05:00Z", "2030-03-14T10:10:01Z", start, "2030-03-14T10:04:01", "2030-03-14T09:05:00Z"]) {
    assert.equal(readReleaseWindow({window: { ...slot, end: bad }}, origin), undefined);
  }
  const { gate, jump } = fixture();
  jump(300000);
  gate.setWindow(plan);
  assert.equal(gate.paused(), false);
});

test("the write gate sees the start synchronously even in a suspended tab", () => {
  const { gate, jump } = fixture();
  jump(-10);
  gate.setWindow(plan);
  assert.equal(gate.paused(), false);
  jump(10);
  assert.equal(gate.paused(), true);
  const { revision } = gate.inspect();
  assert.equal(gate.epoch(), 1);
  assert.equal(gate.complete(revision), false);
  jump(300000);
  assert.equal(gate.complete(revision), false);
  assert.equal(gate.paused(), true);
});

test("maintenance notices require a supported protocol or explicit code", () => {
  const { gate } = fixture();
  gate.signal("release:drain", {v:2});
  for (const x of [null, {}, "MAINTENANCE", {status:503}, {message:"MAINTENANCE"}]) {
    assert.equal(gate.notify(x), false);
  }
  assert.equal(gate.paused(), false);
  assert.equal(gate.notify({code:"MAINTENANCE",retryAfterMs:0}), true);
  assert.equal(gate.inspect().retryAt, Date.parse(start) + 5000);
});

test("a stale readiness check cannot override a second drain, early ready or local pause", () => {
  const { gate, jump } = fixture();
  gate.notify({error:"MAINTENANCE"});
  const first = gate.inspect().revision;
  gate.signal("release:drain", {v:1});
  jump(6000);
  assert.equal(gate.complete(first), false);
  gate.setWindow(plan);
  gate.signal("release:ready",{v:1});
  assert.equal(gate.complete(gate.inspect().revision), false);
  gate.setWindow({window:null});
  assert.equal(gate.complete(gate.inspect().revision), true);
  assert.equal(gate.paused(), false);
});

test("one tab can retire while another waits for active work and an unresolved turn", async t => {
  const a = fixture(), b = fixture();
  let aClosed=0, bClosed=0, pending=true;
  const finish=b.gate.track(), release=b.gate.track();
  for (const x of [a,b]) {
    x.runtime.attach({
      holdReconnect() {}, reconnect: async () => true,
      closeIfIdle() { if (x===a) aClosed++; else if (!pending) bClosed++; },
    });
    x.gate.setWindow(plan);
  }
  const left=a.runtime.start(async()=>true), right=b.runtime.start(async()=>true);
  t.after(left.stop); t.after(right.stop);
  assert.equal(aClosed,1);
  finish();finish();
  assert.equal(b.gate.inspect().busy,true);
  release();
  await wait(10);
  assert.equal(bClosed,0);
  pending=false;
  right.refresh();
  await wait(10);
  assert.equal(bClosed,1);
});

test("a server drain controls closure, reconnects even without ready after a read, and never sends", async t => {
  const { gate, runtime, jump } = fixture();
  const actions: string[] = [];
  runtime.attach({
    holdReconnect() {}, closeIfIdle(){ actions.push("close"); },
    async reconnect(){ actions.push("connect"); return true; },
  });
  gate.signal("release:drain", {v:1, retryAfterMs:5000});
  const scheduler=runtime.start(async () => { actions.push("read"); return true; });
  t.after(scheduler.stop);
  assert.deepEqual(actions,[]);
  jump(5000);
  scheduler.refresh();
  await wait(15);
  assert.deepEqual(actions,["read","connect"]);
  assert.equal(gate.paused(),false);
});

test("a failed backend check leaves writes paused, including during F5 without a socket", async t => {
  const { gate, runtime, jump } = fixture();
  gate.notify({code:"MAINTENANCE"});
  jump(6000);
  let ready=false;
  const scheduler=runtime.start(async()=>ready);
  t.after(scheduler.stop);
  await wait(10);
  assert.equal(gate.paused(),true);
  ready=true;
  jump(6500);
  scheduler.refresh();
  await wait(15);
  assert.equal(gate.paused(),false);
});

test("a replacement socket cannot be reopened by the previous handshake", async t => {
  const { gate, runtime, jump } = fixture();
  let resolve!: (ok: boolean) => void;
  const read = new Promise<boolean>(r=>{resolve=r;});
  const detach=runtime.attach({holdReconnect(){}, closeIfIdle(){}, reconnect:async()=>true});
  gate.notify({code:"MAINTENANCE"});
  jump(6000);
  const scheduler=runtime.start(()=>read);
  t.after(scheduler.stop);
  detach();
  resolve(true);
  await wait(15);
  assert.equal(gate.paused(),true);
});

test("a paused tab reload defers authentication until a successful readiness read", () => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  };
  const a = fixture();
  const stop = rememberPause(a.gate, storage, () => 1000);
  a.gate.signal("release:drain", {v:1});
  stop();
  assert.deepEqual([...values.values()], ["1000"]);
  const b = fixture();
  const cleanup = rememberPause(b.gate, storage, () => 2000);
  assert.equal(b.gate.paused(), true);
  b.jump(5000);
  assert.equal(b.gate.complete(b.gate.inspect().revision), true);
  assert.equal(values.size, 0);
  cleanup();
});

test("stale or blocked storage cannot start an indefinite pause", () => {
  for (const getItem of [() => "1", () => "invalid", () => {throw Error("disabled");}]) {
    const {gate} = fixture();
    const cleanup = rememberPause(gate, {getItem, setItem() {}, removeItem() {}}, () => 601_000);
    assert.equal(gate.paused(), false);
    cleanup();
  }
});
