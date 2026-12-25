export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
  ) {
    super(code);
    this.name = 'ApiError';
  }
}

let currentInitData = '';

export function setInitData(initData: string): void {
  currentInitData = initData;
}

function getLiveInitData(): string {
  const tg = (window as unknown as { Telegram?: { WebApp?: { initData?: string } } }).Telegram
    ?.WebApp?.initData;
  return tg && tg.length > 0 ? tg : currentInitData;
}

export function isPreviewMode(): boolean {
  return import.meta.env.DEV && !getLiveInitData();
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  const activeInitData = getLiveInitData();
  headers.set('X-Telegram-Init-Data', activeInitData);
  if (init?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(path, {
    ...init,
    cache: 'no-store',
    headers,
  });
  if (!response.ok) {
    let code = `HTTP_${String(response.status)}`;
    try {
      const data = (await response.json()) as { error?: string };
      if (data.error) code = data.error;
    } catch {
      // Ignore invalid JSON error bodies
    }
    throw new ApiError(response.status, code);
  }
  return (await response.json()) as T;
}

export function getRawInitData(): string {
  return getLiveInitData();
}
