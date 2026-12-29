"use client";

import { useSyncExternalStore } from "react";
import { isMaintenancePaused, subscribeMaintenance } from "./maintenance";

export function useMaintenance() {
  return useSyncExternalStore(subscribeMaintenance, isMaintenancePaused, () => false);
}
