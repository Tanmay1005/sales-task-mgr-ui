import { NextRequest } from 'next/server';
import { apiError } from './errors';

export function corsCheck(request: NextRequest) {
  const origin = request.headers.get('origin');
  if (origin) {
    const requestHost = request.headers.get('host');
    const originUrl = new URL(origin);
    if (originUrl.host !== requestHost) {
      return apiError(403, 'cors_rejected', 'Cross-origin requests not allowed');
    }
  }
  return null;
}

export function securityHeaders() {
  return {
    'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'",
    'X-Content-Type-Options': 'nosniff',
  };
}

export function enforceBodySize(request: NextRequest, maxBytes: number) {
  const contentLength = request.headers.get('content-length');
  if (contentLength && parseInt(contentLength, 10) > maxBytes) {
    return apiError(413, 'file_too_large', `File must be under ${Math.round(maxBytes / 1024 / 1024)}MB`);
  }
  return null;
}
