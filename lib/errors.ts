import { NextResponse } from 'next/server';
import { ZodError } from 'zod';

export function apiError(status: number, error: string, message: string): NextResponse {
  return NextResponse.json({ error, message }, { status });
}

export function actionError(error: string, message: string) {
  return { success: false as const, error, message };
}

export function formatZodError(err: ZodError): string {
  return err.issues.map((i) => i.message).join(', ');
}
