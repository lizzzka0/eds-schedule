import { Injectable } from '@nestjs/common';

import {
  randomBytes,
  scrypt,
  timingSafeEqual,
} from 'node:crypto';

@Injectable()
export class PasswordService {
  private readonly saltLength = 16;

  private readonly keyLength = 64;

  private readonly cost = 131072;

  private readonly blockSize = 8;

  private readonly parallelization = 1;

  private readonly maxMemory =
    256 * 1024 * 1024;

  private readonly maxPasswordBytes = 1024;

  private readonly hashPrefix =
    'scrypt$131072$8$1';

  public async hash(
    password: string,
  ): Promise<string> {
    if (!this.isValidPassword(password)) {
      throw new Error(
        'Недопустимая длина пароля',
      );
    }

    const salt = randomBytes(
      this.saltLength,
    );

    const derivedKey = await this.deriveKey(
      password,
      salt,
    );

    return [
      this.hashPrefix,
      salt.toString('hex'),
      derivedKey.toString('hex'),
    ].join('$');
  }

  public async verify(
    password: string,
    storedHash: string,
  ): Promise<boolean> {
    if (!this.isValidPassword(password)) {
      return false;
    }

    const parts = storedHash.split('$');

    if (parts.length !== 6) {
      return false;
    }

    const [
      algorithm,
      cost,
      blockSize,
      parallelization,
      saltHex,
      keyHex,
    ] = parts;

    const prefix = [
      algorithm,
      cost,
      blockSize,
      parallelization,
    ].join('$');

    if (prefix !== this.hashPrefix) {
      return false;
    }

    if (
      !this.isValidHex(
        saltHex,
        this.saltLength,
      ) ||
      !this.isValidHex(
        keyHex,
        this.keyLength,
      )
    ) {
      return false;
    }

    const salt = Buffer.from(
      saltHex,
      'hex',
    );

    const storedKey = Buffer.from(
      keyHex,
      'hex',
    );

    const derivedKey = await this.deriveKey(
      password,
      salt,
    );

    return timingSafeEqual(
      storedKey,
      derivedKey,
    );
  }

  private isValidPassword(
    password: string,
  ): boolean {
    const passwordBytes = Buffer.byteLength(
      password,
      'utf8',
    );

    return (
      passwordBytes > 0 &&
      passwordBytes <= this.maxPasswordBytes
    );
  }

  private isValidHex(
    value: string,
    expectedBytes: number,
  ): boolean {
    return (
      value.length === expectedBytes * 2 &&
      /^[0-9a-f]+$/i.test(value)
    );
  }

  private deriveKey(
    password: string,
    salt: Buffer,
  ): Promise<Buffer> {
    return new Promise<Buffer>(
      (resolve, reject) => {
        scrypt(
          password,
          salt,
          this.keyLength,
          {
            N: this.cost,
            r: this.blockSize,
            p: this.parallelization,
            maxmem: this.maxMemory,
          },
          (error, derivedKey) => {
            if (error) {
              reject(error);
              return;
            }

            resolve(derivedKey);
          },
        );
      },
    );
  }
}
