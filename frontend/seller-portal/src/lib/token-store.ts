const ACCESS_KEY = "shopsphere_access";
const REFRESH_KEY = "shopsphere_refresh";

export const tokenStore = {
  getAccess(): string | null {
    return window.localStorage.getItem(ACCESS_KEY);
  },
  getRefresh(): string | null {
    return window.localStorage.getItem(REFRESH_KEY);
  },
  set(access: string, refresh: string): void {
    window.localStorage.setItem(ACCESS_KEY, access);
    window.localStorage.setItem(REFRESH_KEY, refresh);
  },
  clear(): void {
    window.localStorage.removeItem(ACCESS_KEY);
    window.localStorage.removeItem(REFRESH_KEY);
  },
};
