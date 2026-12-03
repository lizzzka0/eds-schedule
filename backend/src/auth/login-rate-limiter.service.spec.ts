import { HttpStatus } from '@nestjs/common';

import {
  LoginRateLimiterService,
} from './login-rate-limiter.service';

describe('LoginRateLimiterService', () => {
  let service: LoginRateLimiterService;

  const ip = '192.0.2.1';
  const username = 'methodist';

  const operation = jest.fn(
    () => Promise.resolve('success'),
  );

  beforeEach(() => {
    jest.clearAllMocks();

    jest.useFakeTimers();

    jest.setSystemTime(
      new Date('2026-12-03T10:00:00Z'),
    );

    service = new LoginRateLimiterService();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('BE-157: выполняет разрешённую операцию входа', async () => {
    const result = await service.execute(
      ip,
      username,
      operation,
    );

    expect(result).toBe('success');
    expect(operation).toHaveBeenCalledTimes(1);
  });

  it('BE-158: ограничивает количество попыток с одного IP', async () => {
    for (let i = 0; i < 5; i += 1) {
      await service.execute(
        ip,
        username,
        operation,
      );
    }

    await expect(
      service.execute(
        ip,
        'another-user',
        operation,
      ),
    ).rejects.toMatchObject({
      status: HttpStatus.TOO_MANY_REQUESTS,
    });

    expect(operation).toHaveBeenCalledTimes(5);
  });

  it('BE-159: ограничивает попытки для одного логина с разных IP', async () => {
    for (let i = 0; i < 10; i += 1) {
      await service.execute(
        `192.0.2.${i + 1}`,
        username,
        operation,
      );
    }

    await expect(
      service.execute(
        '192.0.2.100',
        username,
        operation,
      ),
    ).rejects.toMatchObject({
      status: HttpStatus.TOO_MANY_REQUESTS,
    });

    expect(operation).toHaveBeenCalledTimes(10);
  });

  it('BE-160: нормализует IP-адреса и логины', async () => {
    for (let i = 0; i < 5; i += 1) {
      await service.execute(
        ` ${ip} `,
        `user-${i}`,
        operation,
      );
    }

    await expect(
      service.execute(
        ip,
        'another-user',
        operation,
      ),
    ).rejects.toMatchObject({
      status: HttpStatus.TOO_MANY_REQUESTS,
    });

    for (let i = 0; i < 10; i += 1) {
      await service.execute(
        `198.51.100.${i + 1}`,
        i % 2 === 0
          ? ' METHODIST '
          : 'methodist',
        operation,
      );
    }

    await expect(
      service.execute(
        '198.51.100.100',
        'Methodist',
        operation,
      ),
    ).rejects.toMatchObject({
      status: HttpStatus.TOO_MANY_REQUESTS,
    });
  });

  it('BE-161: восстанавливает доступ после окончания интервала', async () => {
    for (let i = 0; i < 5; i += 1) {
      await service.execute(
        ip,
        username,
        operation,
      );
    }

    jest.advanceTimersByTime(59_999);

    await expect(
      service.execute(
        ip,
        username,
        operation,
      ),
    ).rejects.toMatchObject({
      status: HttpStatus.TOO_MANY_REQUESTS,
    });

    jest.advanceTimersByTime(1);

    await expect(
      service.execute(
        ip,
        username,
        operation,
      ),
    ).resolves.toBe('success');
  });

  it('BE-162: ограничивает количество одновременных операций', async () => {
    let release!: () => void;

    const pendingOperation =
      new Promise<string>((resolve) => {
        release = () => resolve('completed');
      });

    const first = service.execute(
      '192.0.2.1',
      'user-one',
      () => pendingOperation,
    );

    const second = service.execute(
      '192.0.2.2',
      'user-two',
      () => pendingOperation,
    );

    try {
      await expect(
        service.execute(
          '192.0.2.3',
          'user-three',
          operation,
        ),
      ).rejects.toMatchObject({
        status: HttpStatus.TOO_MANY_REQUESTS,
      });

      expect(operation).not.toHaveBeenCalled();
    } finally {
      release();

      await Promise.all([
        first,
        second,
      ]);
    }

    await expect(
      service.execute(
        '192.0.2.3',
        'user-three',
        operation,
      ),
    ).resolves.toBe('success');
  });

  it('BE-163: освобождает ресурсы после ошибки операции', async () => {
    const failedOperation = () =>
      Promise.reject(
        new Error('Ошибка входа'),
      );

    for (let i = 0; i < 2; i += 1) {
      await expect(
        service.execute(
          ip,
          username,
          failedOperation,
        ),
      ).rejects.toThrow('Ошибка входа');
    }

    await expect(
      service.execute(
        ip,
        username,
        operation,
      ),
    ).resolves.toBe('success');
  });

  it('BE-164: ограничивает размер коллекций и очищает устаревшие записи', async () => {
    for (let i = 0; i < 2048; i += 1) {
      await service.execute(
        `2001:db8::${i.toString(16)}`,
        `test-user-${i}`,
        operation,
      );
    }

    await expect(
      service.execute(
        '2001:db8::ffff',
        'new-user',
        operation,
      ),
    ).rejects.toMatchObject({
      status: HttpStatus.TOO_MANY_REQUESTS,
    });

    expect(operation).toHaveBeenCalledTimes(
      2048,
    );

    jest.advanceTimersByTime(60_000);

    await expect(
      service.execute(
        '2001:db8::ffff',
        'new-user',
        operation,
      ),
    ).resolves.toBe('success');
  });
});
