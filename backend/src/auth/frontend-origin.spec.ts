import { getFrontendOrigin } from './frontend-origin';

describe('FrontendOrigin', () => {
  const originalEnvironment = process.env;

  beforeEach(() => {
    process.env = {
      ...originalEnvironment,
      NODE_ENV: 'test',
    };

    delete process.env.FRONTEND_ORIGIN;
  });

  afterEach(() => {
    process.env = originalEnvironment;
  });

  it('BE-141: использует локальный адрес по умолчанию', () => {
    expect(getFrontendOrigin()).toBe(
      'http://localhost:5173',
    );
  });

  it('BE-142: использует явно настроенный адрес frontend', () => {
    process.env.FRONTEND_ORIGIN =
      'http://localhost:4173';

    expect(getFrontendOrigin()).toBe(
      'http://localhost:4173',
    );
  });

  it('BE-143: отклоняет некорректные значения Origin', () => {
    const invalidOrigins = [
      'not-a-url',
      'ftp://example.com',
      'http://localhost:5173/',
      'http://localhost:5173/schedule',
      'https://example.com?test=1',
      'https://user@example.com',
      '*',
    ];

    for (const origin of invalidOrigins) {
      process.env.FRONTEND_ORIGIN = origin;

      expect(() => getFrontendOrigin())
        .toThrow();
    }
  });

  it('BE-144: требует указания адреса в производственной среде', () => {
    process.env.NODE_ENV = 'production';

    expect(() => getFrontendOrigin()).toThrow(
      'Не настроена переменная FRONTEND_ORIGIN',
    );
  });

  it('BE-145: запрещает HTTP в производственной среде', () => {
    process.env.NODE_ENV = 'production';

    process.env.FRONTEND_ORIGIN =
      'http://example.com';

    expect(() => getFrontendOrigin()).toThrow(
      'Некорректное значение FRONTEND_ORIGIN',
    );
  });

  it('BE-146: разрешает корректный HTTPS-адрес', () => {
    process.env.NODE_ENV = 'production';

    process.env.FRONTEND_ORIGIN =
      'https://schedule.example.com';

    expect(getFrontendOrigin()).toBe(
      'https://schedule.example.com',
    );
  });
});
