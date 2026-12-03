import type { Request } from 'express';

import {
  SESSION_COOKIE_NAME,
  getSessionCookieOptions,
  readSessionToken,
} from './session-cookie';

describe('SessionCookie', () => {
  const token = 'a'.repeat(64);

  const originalEnvironment = process.env;

  function createRequest(
    cookie?: string,
  ): Request {
    return {
      headers: {
        cookie,
      },
    } as Request;
  }

  beforeEach(() => {
    process.env = {
      ...originalEnvironment,
      NODE_ENV: 'test',
    };
  });

  afterEach(() => {
    process.env = originalEnvironment;
  });

  it('BE-133: формирует безопасные настройки cookie для локальной разработки', () => {
    expect(SESSION_COOKIE_NAME).toBe(
      'eds_session',
    );

    expect(getSessionCookieOptions()).toEqual({
      httpOnly: true,
      secure: false,
      sameSite: 'strict',
      path: '/api',
    });
  });

  it('BE-134: включает обязательное HTTPS в производственной среде', () => {
    process.env.NODE_ENV = 'production';

    expect(getSessionCookieOptions()).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/api',
    });
  });

  it('BE-135: извлекает корректный токен среди нескольких cookie', () => {
    const request = createRequest(
      `theme=dark; eds_session=${token}; language=ru`,
    );

    expect(readSessionToken(request)).toBe(
      token,
    );
  });

  it('BE-136: обрабатывает отсутствие заголовка Cookie', () => {
    expect(
      readSessionToken(createRequest()),
    ).toBe('');
  });

  it('BE-137: игнорирует некорректные части заголовка', () => {
    const request = createRequest(
      `invalid; ; theme=light; eds_session=${token}`,
    );

    expect(readSessionToken(request)).toBe(
      token,
    );
  });

  it('BE-138: отклоняет несколько одноимённых cookie', () => {
    const request = createRequest(
      `eds_session=${token}; eds_session=${token}`,
    );

    expect(readSessionToken(request)).toBe('');
  });

  it('BE-139: отклоняет токены недопустимого формата', () => {
    const invalidTokens = [
      '',
      'invalid',
      'a'.repeat(63),
      'a'.repeat(65),
      'z'.repeat(64),
      'A'.repeat(64),
    ];

    for (const invalidToken of invalidTokens) {
      expect(
        readSessionToken(
          createRequest(
            `eds_session=${invalidToken}`,
          ),
        ),
      ).toBe('');
    }
  });

  it('BE-140: не принимает другие cookie за токен авторизации', () => {
    const request = createRequest(
      `other_eds_session=${token}; EDS_SESSION=${token}`,
    );

    expect(readSessionToken(request)).toBe('');
  });
});
