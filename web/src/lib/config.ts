import { readStore, updateStore } from "./store";

const CONFIG_FILE = "config";

export interface AppConfig {
  alertsEnabled: boolean;
}

const DEFAULT_CONFIG: AppConfig = { alertsEnabled: true };

export function getConfig(): AppConfig {
  return readStore<AppConfig>(CONFIG_FILE, DEFAULT_CONFIG);
}

export async function setAlertsEnabled(enabled: boolean): Promise<AppConfig> {
  return updateStore<AppConfig>(CONFIG_FILE, DEFAULT_CONFIG, (cur) => ({ ...cur, alertsEnabled: enabled }));
}
