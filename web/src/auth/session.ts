export interface LocalSession {
  accountLabel: string;
  createdAt: string;
}

const SESSION_KEY = 'invest-edu.session';

export function getSession(): LocalSession | null {
  const raw = window.localStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  const parsed = JSON.parse(raw) as LocalSession;
  return parsed.accountLabel ? parsed : null;
}

export function setSession(accountLabel: string): LocalSession {
  const session: LocalSession = {
    accountLabel,
    createdAt: new Date().toISOString(),
  };
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

export function clearSession(): void {
  window.localStorage.removeItem(SESSION_KEY);
}
