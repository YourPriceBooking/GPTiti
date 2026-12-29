import type { AxiosAdapter } from "axios";

type Gate = {
  isMaintenancePaused(): boolean;
  maintenanceEpoch(): number;
  notifyMaintenance(body: unknown): boolean;
  trackMaintenanceWork(): () => void;
  makeMaintenanceError(): Error & { code: "MAINTENANCE" };
};

export const deferredRefresh = "MAINTENANCE";

export function wasMaintenance(error: unknown) {
  return error === deferredRefresh ||
    (error as { code?: unknown } | null)?.code === deferredRefresh;
}

// XHR may return an unparsed body or a Blob for downloads. Do not read large
// error pages or infer a deployment from an unrelated 503.
async function maintenanceResponse(error: unknown, gate: Gate) {
  const response = (error as { response?: { status?: number; data?: unknown } } | null)?.response;
  if (response?.status !== 503) return false;
  let data = response.data;
  try {
    if (typeof Blob !== "undefined" && data instanceof Blob) {
      if (data.size > 4096) return false;
      data = await data.text();
    }
    if (typeof data === "string") {
      if (data.length > 4096) return false;
      data = JSON.parse(data);
    }
  } catch {
    return false;
  }
  return gate.notifyMaintenance(data);
}

type Scoped = { _maintenanceEpoch?: number };

// Bind the original epoch through Axios' config merge on a token refresh.
// A 401 that crosses a release must never cause the write to be replayed.
export function makeMaintenanceHttp(gate: Gate, dispatch: AxiosAdapter) {
  function interrupted(config: Scoped) {
    return gate.isMaintenancePaused() ||
      (config._maintenanceEpoch !== undefined && config._maintenanceEpoch !== gate.maintenanceEpoch());
  }

  // Track at the adapter boundary so cancellation before dispatch cannot leak
  // a busy counter, even when the adapter rejects without an Axios config.
  const adapter: AxiosAdapter = async config => {
    const request = config as typeof config & Scoped;
    const paused = interrupted(request);
    request._maintenanceEpoch ??= paused ? -1 : gate.maintenanceEpoch();
    if (paused && !["get", "head"].includes(config.method?.toLowerCase() ?? "get")) {
      throw gate.makeMaintenanceError();
    }
    const release = gate.trackMaintenanceWork();
    try {
      return await dispatch(config);
    } catch (error) {
      if (await maintenanceResponse(error, gate)) throw gate.makeMaintenanceError();
      throw error;
    } finally {
      release();
    }
  };
  return { adapter, interrupted };
}
