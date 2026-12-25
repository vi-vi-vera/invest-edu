import { clearCachedUser } from '../userInfoCache';

export const DEFAULT_API_PREFIX = '/api';

export interface ApiRequestOptions extends RequestInit {
  skipAuthRedirect?: boolean;
  prefix?: string;
}

export type ApiPath = `/${string}`;

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly detail?: string,
    public readonly payload?: unknown,
  ) {
    super(detail ?? `请求失败（${status}）`);
    this.name = 'ApiError';
  }
}

function withPrefix(prefix: string, path: string): string {
  const cleanPrefix = prefix.replace(/^\/+|\/+$/g, '');
  const cleanPath = path.replace(/^\/+/, '');
  return cleanPrefix ? `/${cleanPrefix}/${cleanPath}` : `/${cleanPath}`;
}

export async function apiFetch<T>(path: ApiPath, options: ApiRequestOptions = {}): Promise<T> {
  const { skipAuthRedirect = false, prefix = DEFAULT_API_PREFIX, headers, signal, ...rest } = options;
  const requestHeaders = new Headers(headers);
  if (rest.body !== undefined && !requestHeaders.has('Content-Type')) {
    requestHeaders.set('Content-Type', 'application/json');
  }

  const response = await fetch(withPrefix(prefix, path), {
    ...rest,
    headers: requestHeaders,
    credentials: 'include',
    signal: signal ?? AbortSignal.timeout(10000),
  });

  if (response.status === 401 && !skipAuthRedirect) {
    clearCachedUser();
    if (window.location.pathname !== '/login') {
      window.location.assign('/login');
    }
  }

  if (response.status === 204) return undefined as T;

  const contentType = response.headers.get('Content-Type') ?? '';
  const payload = await response.json().catch(() => null);
  if (!response.ok || !contentType.includes('application/json')) {
    const detail = payload && typeof payload.detail === 'string' ? (payload.detail as string) : undefined;
    throw new ApiError(
      response.status,
      detail ?? (response.ok ? `响应不是 JSON（${contentType || '无 Content-Type'}）` : undefined),
      payload,
    );
  }
  return payload as T;
}
