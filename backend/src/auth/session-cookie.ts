import type {
  Request,
  CookieOptions,
} from 'express';

export const SESSION_COOKIE_NAME =
  'eds_session';

export function getSessionCookieOptions(): CookieOptions {
  return {
    httpOnly: true,

    secure:
      process.env.NODE_ENV === 'production',

    sameSite: 'strict',

    path: '/api',
  };
}

export function readSessionToken(
  request: Request,
): string {
  const cookieHeader =
    request.headers.cookie;

  if (!cookieHeader) {
    return '';
  }

  const tokens: string[] = [];

  for (const cookie of cookieHeader.split(';')) {
    const separator =
      cookie.indexOf('=');

    if (separator === -1) {
      continue;
    }

    const name = cookie
      .slice(0, separator)
      .trim();

    if (name !== SESSION_COOKIE_NAME) {
      continue;
    }

    const value = cookie
      .slice(separator + 1)
      .trim();

    tokens.push(value);
  }

  if (tokens.length !== 1) {
    return '';
  }

  const token = tokens[0];

  if (!/^[0-9a-f]{64}$/.test(token)) {
    return '';
  }

  return token;
}
