import { NextResponse } from "next/server";

export function apiOk<T extends Record<string, unknown>>(
  data: T,
  status = 200
) {
  return NextResponse.json(
    { ok: true, ...data },
    {
      status,
      headers: { "Cache-Control": "no-store" },
    }
  );
}

export function apiError(
  message: string,
  status = 400,
  code = "BAD_REQUEST",
  extra?: Record<string, unknown>
) {
  return NextResponse.json(
    {
      ok: false,
      error: message,
      code,
      ...(extra ?? {}),
    },
    {
      status,
      headers: { "Cache-Control": "no-store" },
    }
  );
}
