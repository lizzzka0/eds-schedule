import {
  Injectable,
} from '@nestjs/common';

import type {
  CanActivate,
  ExecutionContext,
} from '@nestjs/common';

import type { Request } from 'express';

import { AuthService } from '../auth.service';

import type {
  AuthenticatedUser,
} from '../entities/authenticated-user';

import {
  readSessionToken,
} from '../session-cookie';

export interface AuthenticatedRequest
  extends Request {
  authUser: AuthenticatedUser;
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly authService: AuthService,
  ) {}

  public async canActivate(
    context: ExecutionContext,
  ): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest>();

    const token =
      readSessionToken(request);

    const user =
      await this.authService.authenticate(
        token,
      );

    request.authUser = user;

    return true;
  }
}
