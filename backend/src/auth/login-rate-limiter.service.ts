import {
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';

interface AttemptWindow {
  count: number;
  readonly expiresAt: number;
}

@Injectable()
export class LoginRateLimiterService {
  private readonly windowMs = 60_000;

  private readonly maxIpAttempts = 5;

  private readonly maxUsernameAttempts = 10;

  private readonly maxConcurrentAttempts = 2;

  private readonly maxTrackedKeys = 2048;

  private readonly ipAttempts =
    new Map<string, AttemptWindow>();

  private readonly usernameAttempts =
    new Map<string, AttemptWindow>();

  private activeAttempts = 0;

  public async execute<T>(
    ip: string,
    username: string,
    operation: () => Promise<T>,
  ): Promise<T> {
    const now = Date.now();

    const ipKey = ip.trim() || 'unknown';

    const usernameKey = username
      .trim()
      .toLowerCase();

    this.removeExpired(
      this.ipAttempts,
      now,
    );

    this.removeExpired(
      this.usernameAttempts,
      now,
    );

    if (
      this.activeAttempts >=
      this.maxConcurrentAttempts
    ) {
      this.rejectAttempt();
    }

    this.checkLimit(
      this.ipAttempts,
      ipKey,
      this.maxIpAttempts,
    );

    this.checkLimit(
      this.usernameAttempts,
      usernameKey,
      this.maxUsernameAttempts,
    );

    this.recordAttempt(
      this.ipAttempts,
      ipKey,
      now,
    );

    this.recordAttempt(
      this.usernameAttempts,
      usernameKey,
      now,
    );

    this.activeAttempts += 1;

    try {
      return await operation();
    } finally {
      this.activeAttempts -= 1;
    }
  }

  private checkLimit(
    attempts: Map<string, AttemptWindow>,
    key: string,
    limit: number,
  ): void {
    const current = attempts.get(key);

    if (
      current &&
      current.count >= limit
    ) {
      this.rejectAttempt();
    }

    if (
      !current &&
      attempts.size >= this.maxTrackedKeys
    ) {
      this.rejectAttempt();
    }
  }

  private recordAttempt(
    attempts: Map<string, AttemptWindow>,
    key: string,
    now: number,
  ): void {
    const current = attempts.get(key);

    if (current) {
      current.count += 1;
      return;
    }

    attempts.set(key, {
      count: 1,
      expiresAt: now + this.windowMs,
    });
  }

  private removeExpired(
    attempts: Map<string, AttemptWindow>,
    now: number,
  ): void {
    for (const [key, window] of attempts) {
      if (window.expiresAt <= now) {
        attempts.delete(key);
      }
    }
  }

  private rejectAttempt(): never {
    throw new HttpException(
      'Слишком много попыток входа. Попробуйте позднее.',
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
