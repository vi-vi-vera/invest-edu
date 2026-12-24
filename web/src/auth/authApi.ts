import { apiFetch } from '../api/request';
import { clearCachedUser, setCachedUser, type UserInfo } from '../userInfoCache';

export async function fetchMe(): Promise<UserInfo | null> {
  try {
    const user = await apiFetch<UserInfo>('/api/auth/me', { skipAuthRedirect: true });
    setCachedUser(user);
    return user;
  } catch {
    clearCachedUser();
    return null;
  }
}

export async function logout(): Promise<void> {
  await apiFetch<{ status: string }>('/api/logout', {
    method: 'POST',
    skipAuthRedirect: true,
  }).catch(() => undefined);
  clearCachedUser();
}
