import type { Request } from 'express';

/**
 * The visitor's address, used only to count requests in memory. It is never stored or logged.
 * Render sits behind Cloudflare, which sets cf-connecting-ip itself, so a visitor cannot fake it.
 * The rest are fallbacks for local runs.
 */
export function clientIp(req: Request): string {
  const forwarded = req.get('x-forwarded-for')?.split(',')[0]?.trim();
  return req.get('cf-connecting-ip')?.trim() || forwarded || req.socket.remoteAddress || 'unknown';
}
