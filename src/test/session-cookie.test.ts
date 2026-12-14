import { describe, expect, it } from 'vitest';
import { sessionCookieOptions } from '@/lib/session-cookie';

describe('Embedded preview session', () => {
  it('permits the HTTPS embedded preview without exposing the token to scripts', () => {
    expect(sessionCookieOptions).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      partitioned: true,
      path: '/',
    });
  });
});