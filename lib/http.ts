import 'server-only';
import { NextResponse } from 'next/server';
import type { ApiErrorCode } from './parking';

/**
 * Every failure answers with the same envelope: a machine-readable `code` the
 * UI maps to Thai copy, and an English `message` for logs. The message is never
 * rendered to a user.
 */
export function jsonError(code: ApiErrorCode, message: string, status: number) {
  return NextResponse.json({ error: { code, message } }, { status });
}

const STATUS_BY_CODE: Record<ApiErrorCode, number> = {
  VALIDATION_ERROR: 400,
  SLOT_IN_PAST: 400,
  DATE_TOO_FAR: 400,
  SPOT_UNAVAILABLE: 409,
  SLOT_TAKEN: 409,
  DAILY_LIMIT_REACHED: 409,
  NOT_FOUND: 404,
  CANNOT_CANCEL_PAST: 409,
  TOO_MANY_ATTEMPTS: 429,
  INTERNAL_ERROR: 500
};

export function statusForCode(code: ApiErrorCode): number {
  return STATUS_BY_CODE[code] ?? 500;
}
