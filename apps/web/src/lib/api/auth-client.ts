export interface AuthenticatedUser {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  roles: string[];
  permissions: string[];
  createdAt?: string;
}

export interface AuthenticationResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  user: AuthenticatedUser;
}

export class AuthApiError extends Error {
  readonly status: number | null;

  constructor(message: string, status: number | null) {
    super(message);
    this.name = 'AuthApiError';
    this.status = status;
  }
}

const apiBaseUrl = (process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3001/api/v1').replace(
  /\/$/,
  '',
);

let accessToken: string | null = null;
let refreshInFlight: Promise<AuthenticationResponse | null> | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function hasAccessToken(): boolean {
  return accessToken !== null;
}

async function errorMessage(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (body && typeof body === 'object' && 'message' in body) {
      const message = (body as { message?: unknown }).message;
      if (typeof message === 'string') return message;
      if (Array.isArray(message) && message.every((item) => typeof item === 'string')) {
        return message.join(' ');
      }
    }
  } catch {
    // Keep a useful Persian fallback for non-JSON API errors.
  }
  return 'در ارتباط با سرویس مشکلی پیش آمد. دوباره تلاش کنید.';
}

async function postJson<T>(path: string, value: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      method: 'POST',
      credentials: 'include',
      headers: { accept: 'application/json', 'content-type': 'application/json' },
      body: JSON.stringify(value),
    });
  } catch {
    throw new AuthApiError('ارتباط با سرویس برقرار نشد. کمی بعد دوباره تلاش کنید.', null);
  }
  if (!response.ok) throw new AuthApiError(await errorMessage(response), response.status);
  return (await response.json()) as T;
}

export async function registerCustomer(input: {
  fullName: string;
  email?: string;
  phone?: string;
  password: string;
}): Promise<AuthenticationResponse> {
  const result = await postJson<AuthenticationResponse>('/auth/register', input);
  setAccessToken(result.accessToken);
  return result;
}

export async function loginCustomer(input: {
  identifier: string;
  password: string;
}): Promise<AuthenticationResponse> {
  const result = await postJson<AuthenticationResponse>('/auth/login', input);
  setAccessToken(result.accessToken);
  return result;
}

async function refreshRequest(): Promise<AuthenticationResponse | null> {
  try {
    const result = await postJson<AuthenticationResponse>('/auth/refresh', {});
    setAccessToken(result.accessToken);
    return result;
  } catch {
    setAccessToken(null);
    return null;
  }
}

export function refreshCustomerSession(): Promise<AuthenticationResponse | null> {
  if (!refreshInFlight) {
    const request = async () => {
      const refresh = () => refreshRequest();
      if (typeof navigator !== 'undefined' && 'locks' in navigator) {
        return navigator.locks.request('travel-platform-refresh-rotation', refresh);
      }
      return refresh();
    };
    refreshInFlight = request().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

export async function authenticatedFetch(path: string, init: RequestInit = {}): Promise<Response> {
  if (!accessToken) {
    const refreshed = await refreshCustomerSession();
    if (!refreshed) {
      if (typeof window !== 'undefined')
        window.dispatchEvent(new Event('customer-session-expired'));
      throw new AuthApiError('نشست شما پایان یافته است. دوباره وارد شوید.', 401);
    }
  }

  const send = () =>
    fetch(`${apiBaseUrl}${path}`, {
      ...init,
      credentials: 'include',
      headers: {
        accept: 'application/json',
        ...(init.body ? { 'content-type': 'application/json' } : {}),
        ...init.headers,
        authorization: `Bearer ${accessToken}`,
      },
    });

  let response: Response;
  try {
    response = await send();
  } catch {
    throw new AuthApiError('ارتباط با سرویس برقرار نشد. کمی بعد دوباره تلاش کنید.', null);
  }
  if (response.status !== 401) return response;

  const refreshed = await refreshCustomerSession();
  if (!refreshed) {
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('customer-session-expired'));
    throw new AuthApiError('نشست شما پایان یافته است. دوباره وارد شوید.', 401);
  }
  try {
    return await send();
  } catch {
    throw new AuthApiError('ارتباط با سرویس برقرار نشد. کمی بعد دوباره تلاش کنید.', null);
  }
}

export async function getCurrentCustomer(): Promise<AuthenticatedUser> {
  const response = await authenticatedFetch('/auth/me');
  if (!response.ok) throw new AuthApiError(await errorMessage(response), response.status);
  return (await response.json()) as AuthenticatedUser;
}

export async function updateCustomerProfile(input: {
  fullName: string;
  email: string | null;
  phone: string | null;
}): Promise<AuthenticatedUser> {
  const response = await authenticatedFetch('/auth/me', {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  if (!response.ok) throw new AuthApiError(await errorMessage(response), response.status);
  return (await response.json()) as AuthenticatedUser;
}

export async function changeCustomerPassword(input: {
  currentPassword: string;
  newPassword: string;
}): Promise<void> {
  const response = await authenticatedFetch('/auth/password', {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  if (!response.ok) throw new AuthApiError(await errorMessage(response), response.status);
}

export async function logoutCustomer(): Promise<void> {
  try {
    const response = await fetch(`${apiBaseUrl}/auth/logout`, {
      method: 'POST',
      credentials: 'include',
      headers: { accept: 'application/json' },
    });
    if (!response.ok) throw new AuthApiError(await errorMessage(response), response.status);
  } finally {
    setAccessToken(null);
  }
}

export async function logoutCustomerEverywhere(): Promise<void> {
  const response = await authenticatedFetch('/auth/logout-all', { method: 'POST' });
  if (!response.ok) throw new AuthApiError(await errorMessage(response), response.status);
  setAccessToken(null);
}
