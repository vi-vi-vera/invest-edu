export interface UserInfo {
  account_id: number;
  username: string;
}

const USER_KEY = 'invest-edu.user';

export function getCachedUser(): UserInfo | null {
  const raw = window.localStorage.getItem(USER_KEY);
  if (!raw) return null;
  const parsed = JSON.parse(raw) as UserInfo;
  return parsed.username ? parsed : null;
}

export function setCachedUser(user: UserInfo): void {
  window.localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearCachedUser(): void {
  window.localStorage.removeItem(USER_KEY);
}

export async function fetchMe(): Promise<UserInfo | null> {
  const response = await fetch('/api/auth/me', { credentials: 'include' });
  if (!response.ok) {
    clearCachedUser();
    return null;
  }
  const user = (await response.json()) as UserInfo;
  setCachedUser(user);
  return user;
}

export async function logout(): Promise<void> {
  await fetch('/api/logout', { method: 'POST', credentials: 'include' });
  clearCachedUser();
}
