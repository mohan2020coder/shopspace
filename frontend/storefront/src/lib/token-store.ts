const ACCESS_KEY = "shopsphere_access";
const REFRESH_KEY = "shopsphere_refresh";

function storage(): Storage | null {
  if (typeof window === "undefined") return null;
  return window.localStorage;
}

export const tokenStore = {
  getAccess(): string | null {
    return storage()?.getItem(ACCESS_KEY) ?? null;
  },
  getRefresh(): string | null {
    return storage()?.getItem(REFRESH_KEY) ?? null;
  },
  set(access: string, refresh: string): void {
    const s = storage();
    if (!s) return;
    s.setItem(ACCESS_KEY, access);
    s.setItem(REFRESH_KEY, refresh);
  },
  clear(): void {
    const s = storage();
    if (!s) return;
    s.removeItem(ACCESS_KEY);
    s.removeItem(REFRESH_KEY);
  },
};
