import { PasswordService } from './password.service';

describe('PasswordService', () => {
  let service: PasswordService;

  const password = 'Test-Password-2026!';

  let storedHash: string;

  beforeAll(async () => {
    service = new PasswordService();

    storedHash = await service.hash(
      password,
    );
  }, 15000);

  it('BE-100: создаёт экземпляр сервиса', () => {
    expect(service).toBeDefined();
  });

  it('BE-101: формирует хеш в установленном формате', () => {
    const parts = storedHash.split('$');

    expect(parts).toHaveLength(6);

    expect(parts[0]).toBe('scrypt');
    expect(parts[1]).toBe('131072');
    expect(parts[2]).toBe('8');
    expect(parts[3]).toBe('1');

    expect(parts[4]).toMatch(
      /^[0-9a-f]{32}$/,
    );

    expect(parts[5]).toMatch(
      /^[0-9a-f]{128}$/,
    );

    expect(storedHash).not.toContain(
      password,
    );
  });

  it('BE-102: использует случайную соль при каждом хешировании', async () => {
    const secondHash = await service.hash(
      password,
    );

    expect(secondHash).not.toBe(
      storedHash,
    );

    expect(secondHash.split('$')[4])
      .not.toBe(storedHash.split('$')[4]);

    expect(
      await service.verify(
        password,
        secondHash,
      ),
    ).toBe(true);
  }, 15000);

  it('BE-103: подтверждает правильный пароль', async () => {
    const result = await service.verify(
      password,
      storedHash,
    );

    expect(result).toBe(true);
  }, 15000);

  it('BE-104: отклоняет неправильный пароль', async () => {
    const result = await service.verify(
      'Wrong-Password-2026!',
      storedHash,
    );

    expect(result).toBe(false);
  }, 15000);

  it('BE-105: поддерживает пароли с символами Unicode', async () => {
    const unicodePassword =
      'УчебноеРасписание-2026!';

    const hash = await service.hash(
      unicodePassword,
    );

    expect(
      await service.verify(
        unicodePassword,
        hash,
      ),
    ).toBe(true);

    expect(
      await service.verify(
        'ДругойПароль-2026!',
        hash,
      ),
    ).toBe(false);
  }, 15000);

  it('BE-106: отклоняет хеширование пустого пароля', async () => {
    await expect(
      service.hash(''),
    ).rejects.toThrow(
      'Недопустимая длина пароля',
    );
  });

  it('BE-107: отклоняет слишком длинный пароль', async () => {
    const longPassword = 'a'.repeat(
      1025,
    );

    await expect(
      service.hash(longPassword),
    ).rejects.toThrow(
      'Недопустимая длина пароля',
    );
  });

  it('BE-108: отклоняет проверку пароля недопустимой длины', async () => {
    expect(
      await service.verify(
        '',
        storedHash,
      ),
    ).toBe(false);

    expect(
      await service.verify(
        'a'.repeat(1025),
        storedHash,
      ),
    ).toBe(false);
  });

  it('BE-109: отклоняет повреждённые хеши', async () => {
    const invalidHashes = [
      '',
      'invalid-hash',

      storedHash.replace(
        'scrypt',
        'unknown',
      ),

      storedHash.replace(
        '$131072$',
        '$1$',
      ),

      storedHash.replace(
        '$8$',
        '$4$',
      ),

      storedHash.slice(0, -1),

      `${storedHash.slice(0, -1)}z`,
    ];

    for (const invalidHash of invalidHashes) {
      expect(
        await service.verify(
          password,
          invalidHash,
        ),
      ).toBe(false);
    }
  });

  it('BE-110: отклоняет изменённый производный ключ', async () => {
    const lastCharacter =
      storedHash.slice(-1);

    const replacement =
      lastCharacter === '0' ? '1' : '0';

    const modifiedHash =
      storedHash.slice(0, -1) +
      replacement;

    expect(
      await service.verify(
        password,
        modifiedHash,
      ),
    ).toBe(false);
  }, 15000);
});
