/**
 * Unified Request, Upload & Protected Attachment Download Client
 * - Keeps auth token strictly in JS/React memory (never localStorage/sessionStorage)
 * - Injects `channel` and `token` headers per NiuCloud & Chamber OpenAPI conventions
 * - Checks business `code` (1 = success, 0 = business error, 401 = unauthorized) instead of HTTP 200 alone
 */

const RAW_BASE_URL = (import.meta.env.VITE_APP_BASE_URL || '/api').trim();
const API_BASE_URL = RAW_BASE_URL.endsWith('/') ? RAW_BASE_URL : `${RAW_BASE_URL}/`;
const HEADER_CHANNEL_KEY = (
  import.meta.env.VITE_REQUEST_HEADER_CHANNEL_KEY || 'channel'
).trim();
const HEADER_TOKEN_KEY = (
  import.meta.env.VITE_REQUEST_HEADER_TOKEN_KEY || 'token'
).trim();

// In-memory session credentials (no persistent localStorage exposure)
let memoryToken = '';
let memoryChannel = 'weapp';

type UnauthorizedHandler = (message: string) => void;
const unauthorizedListeners = new Set<UnauthorizedHandler>();

export function getAppChannel(): string {
  return memoryChannel || 'weapp';
}

export function setAppChannel(channel: string): void {
  memoryChannel = channel.trim() || 'weapp';
}

export function getToken(): string {
  return memoryToken;
}

export function setToken(token: string): void {
  memoryToken = token.trim();
}

export function clearToken(): void {
  memoryToken = '';
}

export function onUnauthorized(listener: UnauthorizedHandler): () => void {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
}

function notifyUnauthorized(msg: string) {
  clearToken();
  unauthorizedListeners.forEach((fn) => {
    try {
      fn(msg);
    } catch {
      // ignore listener errors
    }
  });
}

export class ApiBusinessError extends Error {
  code: number;
  status: number;
  data?: unknown;

  constructor(message: string, code = 0, status = 200, data?: unknown) {
    super(message);
    this.name = 'ApiBusinessError';
    this.code = code;
    this.status = status;
    this.data = data;
  }
}

export interface ApiEnvelope<T = unknown> {
  code: number;
  msg: string;
  data: T;
}

function buildUrl(
  path: string,
  params?: Record<string, string | number | boolean | undefined | null>
): string {
  const cleanPath = path.replace(/^\/+/, '');
  const base = `${API_BASE_URL}${cleanPath}`;
  if (!params) return base;

  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') {
      qs.set(k, String(v));
    }
  });
  const query = qs.toString();
  return query ? `${base}?${query}` : base;
}

function buildHeaders(extra?: Record<string, string>, includeJsonContentType = false): Record<string, string> {
  const headers: Record<string, string> = {
    [HEADER_CHANNEL_KEY]: getAppChannel(),
    ...extra,
  };
  const token = getToken();
  if (token) {
    headers[HEADER_TOKEN_KEY] = token;
  }
  if (includeJsonContentType) {
    headers['Content-Type'] = 'application/json';
  }
  return headers;
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  params?: Record<string, string | number | boolean | undefined | null>;
  body?: unknown;
  silentUnauthorized?: boolean;
  signal?: AbortSignal;
}

export async function request<T>(
  path: string,
  options: RequestOptions = {}
): Promise<ApiEnvelope<T>> {
  const method = options.method || 'GET';
  const url = buildUrl(path, options.params);
  const hasJsonBody = method !== 'GET' && options.body !== undefined;

  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers: buildHeaders(undefined, hasJsonBody),
      body: hasJsonBody ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new ApiBusinessError('网络连接异常，请检查网络或稍后重试', 0, 0);
  }

  let payload: ApiEnvelope<T> | null = null;
  try {
    payload = (await res.json()) as ApiEnvelope<T>;
  } catch {
    throw new ApiBusinessError(`服务响应异常 (HTTP ${res.status})`, 0, res.status);
  }

  if (!payload || typeof payload.code !== 'number') {
    throw new ApiBusinessError('接口返回格式异常', 0, res.status);
  }

  if (payload.code === 401 || res.status === 401) {
    const msg = payload.msg || '请先登录会员账号';
    if (!options.silentUnauthorized) {
      notifyUnauthorized(msg);
    }
    throw new ApiBusinessError(msg, 401, res.status, payload.data);
  }

  if (payload.code !== 1) {
    throw new ApiBusinessError(
      payload.msg || '操作未能完成，请检查填写信息',
      payload.code,
      res.status,
      payload.data
    );
  }

  return payload;
}

/**
 * Multipart upload (field name is strictly "file").
 * Used for:
 * - NiuCloud public image upload (`file/image`)
 * - Private aid attachments (`chamber/aid/application/attachment`)
 * - Private feedback attachments (`chamber/feedback/application/attachment`)
 */
export async function uploadFile<T>(
  path: string,
  file: File,
  extraFields?: Record<string, string>
): Promise<ApiEnvelope<T>> {
  const url = buildUrl(path);
  const formData = new FormData();
  formData.append('file', file);
  if (extraFields) {
    Object.entries(extraFields).forEach(([k, v]) => {
      formData.append(k, v);
    });
  }

  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: buildHeaders(undefined, false), // Let browser set multipart boundary
      body: formData,
    });
  } catch {
    throw new ApiBusinessError('文件上传连接中断，请重试', 0, 0);
  }

  let payload: ApiEnvelope<T> | null = null;
  try {
    payload = (await res.json()) as ApiEnvelope<T>;
  } catch {
    throw new ApiBusinessError(`文件上传失败 (HTTP ${res.status})`, 0, res.status);
  }

  if (payload.code === 401 || res.status === 401) {
    const msg = payload.msg || '登录状态已失效，请重新登录';
    notifyUnauthorized(msg);
    throw new ApiBusinessError(msg, 401, res.status, payload.data);
  }

  if (payload.code !== 1) {
    throw new ApiBusinessError(
      payload.msg || '文件上传校验未通过',
      payload.code,
      res.status,
      payload.data
    );
  }

  return payload;
}

/**
 * Authenticated private attachment download.
 * Never constructs public static URLs; sends token + channel headers and handles JSON error responses gracefully.
 */
export async function downloadProtectedFile(
  path: string,
  suggestedFileName: string
): Promise<void> {
  const url = buildUrl(path);
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'GET',
      headers: buildHeaders(),
    });
  } catch {
    throw new ApiBusinessError('附件下载失败，请检查网络连接', 0, 0);
  }

  const contentType = (res.headers.get('content-type') || '').toLowerCase();

  // Backend returns HTTP 200 with JSON envelope on ownership/token errors
  if (contentType.includes('application/json')) {
    const payload = (await res.json()) as ApiEnvelope<unknown>;
    if (payload.code === 401 || res.status === 401) {
      const msg = payload.msg || '请先登录会员账号后再下载附件';
      notifyUnauthorized(msg);
      throw new ApiBusinessError(msg, 401, res.status);
    }
    throw new ApiBusinessError(payload.msg || '无权访问或下载该附件', payload.code ?? 0, res.status);
  }

  if (!res.ok) {
    if (res.status === 401) {
      notifyUnauthorized('请先登录会员账号');
      throw new ApiBusinessError('请先登录会员账号', 401, 401);
    }
    if (res.status === 403) {
      throw new ApiBusinessError('当前会员无权访问该附件', 403, 403);
    }
    throw new ApiBusinessError(`附件下载失败 (HTTP ${res.status})`, 0, res.status);
  }

  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = suggestedFileName || 'attachment';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 4000);
}
