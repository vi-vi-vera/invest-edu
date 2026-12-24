import { clearCachedUser } from '../userInfoCache';

export interface ApiRequestOptions extends RequestInit {
  skipAuthRedirect?: boolean;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly detail?: string,
  ) {
    super(detail ?? `请求失败（${status}）`);
    this.name = 'ApiError';
  }
}

export async function apiFetch<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { skipAuthRedirect = false, headers, ...rest } = options;
  const requestHeaders = new Headers(headers);
  if (rest.body !== undefined && !requestHeaders.has('Content-Type')) {
    requestHeaders.set('Content-Type', 'application/json');
  }

  const response = await fetch(path, {
    ...rest,
    headers: requestHeaders,
    credentials: 'include',
  });

  if (response.status === 401 && !skipAuthRedirect) {
    clearCachedUser();
    if (window.location.pathname !== '/login') {
      window.location.assign('/login');
    }
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const detail =
      payload && typeof payload.detail === 'string' ? (payload.detail as string) : undefined;
    throw new ApiError(response.status, detail);
  }
  return payload as T;
}
