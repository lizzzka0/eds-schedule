import {
  BadRequestException,
} from '@nestjs/common';

export class LoginDto {
  constructor(
    public readonly username: string,
    public readonly password: string,
  ) {}

  public static from(
    input: unknown,
  ): LoginDto {
    if (
      typeof input !== 'object' ||
      input === null ||
      Array.isArray(input)
    ) {
      throw new BadRequestException(
        'Некорректные данные для входа',
      );
    }

    if (
      !('username' in input) ||
      !('password' in input) ||
      typeof input.username !== 'string' ||
      typeof input.password !== 'string'
    ) {
      throw new BadRequestException(
        'Необходимо указать логин и пароль',
      );
    }

    if (
      input.username.length > 100 ||
      Buffer.byteLength(
        input.password,
        'utf8',
      ) > 1024
    ) {
      throw new BadRequestException(
        'Превышена допустимая длина данных',
      );
    }

    return new LoginDto(
      input.username,
      input.password,
    );
  }
}
