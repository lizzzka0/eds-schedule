import {
  ForbiddenException,
  Injectable,
} from '@nestjs/common';

import type {
  CanActivate,
  ExecutionContext,
} from '@nestjs/common';

import type { Request } from 'express';

import {
  getFrontendOrigin,
} from '../frontend-origin';

@Injectable()
export class CsrfGuard implements CanActivate {
  private readonly allowedOrigin =
    getFrontendOrigin();

  private readonly safeMethods =
    new Set([
      'GET',
      'HEAD',
      'OPTIONS',
    ]);

  public canActivate(
    context: ExecutionContext,
  ): boolean {
    const request = context
      .switchToHttp()
      .getRequest<Request>();

    if (
      this.safeMethods.has(
        request.method.toUpperCase(),
      )
    ) {
      return true;
    }

    const origin =
      request.headers.origin;

    if (
      typeof origin !== 'string' ||
      origin !== this.allowedOrigin
    ) {
      throw new ForbiddenException(
        'Запрос поступил из недоверенного источника',
      );
    }

    return true;
  }
}
