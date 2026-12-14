// Partitioned storage keeps the embedded preview session isolated by top-level site.
// Cross-site request protection remains enforced by the Start CSRF middleware.
export const sessionCookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: 'none',
  partitioned: true,
  path: '/',
} as const;