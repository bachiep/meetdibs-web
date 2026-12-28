import { z } from 'zod';
import type { components } from './api-types';

// Zod otherwise tries to compile schemas with `new Function`, which our security policy blocks.
z.config({ jitless: true });

type ApiError = components['schemas']['ApiError'];
export type ErrorCode = ApiError['code'];

const TIMEOUT_MS = 15_000;

const ErrorBody = z.object({
  code: z.string(),
  message: z.string(),
  details: z.record(z.string(), z.unknown()),
  requestId: z.string(),
});

export class ApiFailure extends Error {
  override readonly name = 'ApiFailure';

  constructor(
    readonly code: ErrorCode | 'NETWORK',
    message: string,
    readonly details: Record<string, unknown> = {},
    readonly requestId?: string,
  ) {
    super(message);
  }
}

interface CallOptions {
  method?: 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
}

/** The only way the web app talks to the API. Data that does not match the schema never gets out. */
export async function callApi<T>(
  path: string,
  schema: z.ZodType<T>,
  { method, body }: CallOptions = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, {
      method: method ?? 'GET',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      ...(body === undefined
        ? {}
        : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    });
  } catch {
    throw new ApiFailure('NETWORK', 'Không kết nối được. Kiểm tra mạng rồi thử lại.');
  }

  const content: unknown =
    response.status === 204 ? undefined : await response.json().catch(() => null);
  if (!response.ok) throw toFailure(content);

  const result = schema.safeParse(content);
  if (!result.success) throw unexpected();
  return result.data;
}

function toFailure(content: unknown): ApiFailure {
  const result = ErrorBody.safeParse(content);
  if (!result.success) return unexpected();
  const { code, message, details, requestId } = result.data;
  return new ApiFailure(code as ErrorCode, message, details, requestId);
}

const unexpected = () => new ApiFailure('INTERNAL_ERROR', 'Hệ thống gặp lỗi. Thử lại sau ít phút.');
