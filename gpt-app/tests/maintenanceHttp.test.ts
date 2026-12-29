import { test } from "node:test";
import assert from "node:assert/strict";
import axios, { type AxiosAdapter } from "axios";
import { configureStore } from "@reduxjs/toolkit";
import { makeMaintenanceHttp, wasMaintenance } from "../lib/release/http.js";
import { createAuthBoundaryMiddleware } from "../redux/authBoundaryMiddleware.js";

function setup(reply?: AxiosAdapter) {
  const counts = { busy: 0, started: 0, finished: 0, calls: 0, paused: false, epoch: 0 };
  const gate = {
    isMaintenancePaused: () => counts.paused,
    maintenanceEpoch: () => counts.epoch,
    notifyMaintenance(body: unknown) {
      if ((body as { code?: unknown } | null)?.code !== "MAINTENANCE") return false;
      counts.paused = true;
      counts.epoch += 1;
      return true;
    },
    trackMaintenanceWork() {
      counts.busy++; counts.started++;
      return () => { counts.busy--; counts.finished++; };
    },
    makeMaintenanceError: () => Object.assign(new Error("Maintenance"), { code: "MAINTENANCE" as const }),
  };
  const http = makeMaintenanceHttp(gate, async config => {
    counts.calls++;
    if (reply) return reply(config);
    return { config, status: 200, headers: {}, statusText: "OK", data: {} };
  });
  const api = axios.create({ adapter: http.adapter });
  return { counts, http, api, pause: () => gate.notifyMaintenance({ code: "MAINTENANCE" }) };
}

test("HTTP maintenance gate blocks writes, including auth refresh, while allowing reads", async () => {
  const { api, counts, pause } = setup();
  pause();
  for (const method of ["post", "put", "delete", "patch", "POST"]) {
    await assert.rejects(api.request({ method, url: "/files" }), wasMaintenance);
  }
  await assert.rejects(api.post("/users/refresh"), wasMaintenance);
  assert.equal(counts.started, 0);
  await api.get("/users/get-chat-models");
  await api.head("/health");
  assert.equal(counts.calls, 2);
  assert.equal(counts.finished, 2);
  assert.equal(counts.busy, 0);
});

test("a pending upload finishes once and is never resent after a pause", async () => {
  let release!: () => void;
  const upload = new Promise<void>(resolve => { release = resolve; });
  const { counts, api, pause } = setup(async config => {
    await upload;
    return { config, status: 201, headers: {}, statusText: "OK", data: "saved" };
  });
  const pending = api.post("/files", "draft");
  assert.equal(counts.busy, 1);
  pause();
  release();
  assert.equal((await pending).data, "saved");
  assert.equal(counts.calls, 1);
  assert.equal(counts.finished, 1);
  assert.equal(counts.busy, 0);
});

test("raw 503 payloads and download blobs pause without starting another request", async () => {
  const body = { code: "MAINTENANCE", retryAfterMs: 5000 };
  for (const data of [body, JSON.stringify(body), new Blob([JSON.stringify(body)])]) {
    const { counts, api } = setup(async config => {
      throw { config, response: { status: 503, data } };
    });
    await assert.rejects(api.get("/files/1"), wasMaintenance);
    assert.equal(counts.paused, true);
    assert.equal(counts.calls, 1);
    assert.equal(counts.finished, 1);
  }
});

test("unrelated failures neither pause the client nor leak the busy count", async () => {
  for (const failure of [new Error("offline"), { response: { status: 503, data: "unavailable" } },
    { response: { status: 401, data: { code: "MAINTENANCE" } } },
    { response: { status: 503, data: new Blob([" ".repeat(5000)]) } }]) {
    const { counts, api } = setup(async () => { throw failure; });
    await assert.rejects(api.post("/files"), e => e === failure);
    assert.equal(counts.paused, false);
    assert.equal(counts.busy, 0);
    assert.equal(counts.finished, 1);
  }
});

test("a request cancelled before dispatch never marks the transport busy", async () => {
  const { counts, api } = setup();
  await assert.rejects(api.get("/users/balance", { signal: AbortSignal.abort() }), axios.isCancel);
  assert.equal(counts.started, 0);
  assert.equal(counts.finished, 0);
});

test("a write crossing maintenance is not replayed from an Axios retry config", async () => {
  const { counts, api, pause } = setup();
  const { config } = await api.post("/conversations");
  pause();
  counts.paused = false;
  await assert.rejects(api.request(config), wasMaintenance);
  assert.equal(counts.calls, 1);
  await api.post("/conversations");
  assert.equal(counts.calls, 2);
});

test("a deferred refresh preserves account reducers, genuine expiry still reaches them", () => {
  const store = configureStore({
    reducer: (state = "logged in", action) => action.type === "auth/refresh/rejected" ? "expired" : state,
    middleware: getDefault => getDefault().concat(createAuthBoundaryMiddleware()),
  });
  const meta = { requestId: "one", requestStatus: "rejected" };
  store.dispatch({ type: "auth/refresh/rejected", meta: { ...meta, maintenanceDeferred: true } });
  assert.equal(store.getState(), "logged in");
  store.dispatch({ type: "auth/refresh/rejected", meta });
  assert.equal(store.getState(), "expired");
});
