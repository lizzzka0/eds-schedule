import { BadRequestException } from '@nestjs/common';

import { LoginDto } from './login.dto';

describe('LoginDto', () => {
  it('BE-127: создаёт объект с корректными учётными данными', () => {
    const result = LoginDto.from({
      username: 'methodist',
      password: 'Test-Password-2026!',
    });

    expect(result).toBeInstanceOf(LoginDto);
    expect(result.username).toBe('methodist');
    expect(result.password).toBe(
      'Test-Password-2026!',
    );
  });

  it('BE-128: сохраняет исходные значения без изменения пароля', () => {
    const result = LoginDto.from({
      username: ' methodist ',
      password: ' password with spaces ',
    });

    expect(result.username).toBe(' methodist ');
    expect(result.password).toBe(
      ' password with spaces ',
    );
  });

  it('BE-129: отклоняет некорректную структуру запроса', () => {
    const invalidInputs = [
      null,
      undefined,
      [],
      'methodist',
      123,
      true,
    ];

    for (const input of invalidInputs) {
      expect(() => LoginDto.from(input))
        .toThrow(BadRequestException);
    }
  });

  it('BE-130: отклоняет отсутствующие и некорректные поля', () => {
    const invalidInputs = [
      {},
      { username: 'methodist' },
      { password: 'password' },
      { username: 123, password: 'password' },
      { username: 'methodist', password: null },
      { username: 'methodist', password: 123 },
    ];

    for (const input of invalidInputs) {
      expect(() => LoginDto.from(input))
        .toThrow(BadRequestException);
    }
  });

  it('BE-131: ограничивает длину логина', () => {
    expect(() =>
      LoginDto.from({
        username: 'a'.repeat(101),
        password: 'password',
      }),
    ).toThrow(BadRequestException);

    expect(
      LoginDto.from({
        username: 'a'.repeat(100),
        password: 'password',
      }).username,
    ).toHaveLength(100);
  });

  it('BE-132: проверяет длину пароля в байтах UTF-8', () => {
    for (const password of [
      'a'.repeat(1025),
      'я'.repeat(513),
    ]) {
      expect(() =>
        LoginDto.from({
          username: 'methodist',
          password,
        }),
      ).toThrow(BadRequestException);
    }

    const validPassword = 'я'.repeat(512);

    expect(
      LoginDto.from({
        username: 'methodist',
        password: validPassword,
      }).password,
    ).toBe(validPassword);
  });
});
