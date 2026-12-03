import { Module } from '@nestjs/common';

import {
  PrismaModule,
} from '../prisma/prisma.module';

import { AuthController } from './auth.controller';

import { AuthService } from './auth.service';

import { PasswordService } from './password.service';

import {
  LoginRateLimiterService,
} from './login-rate-limiter.service';

import {
  AuthGuard,
} from './guards/auth.guard';

import {
  CsrfGuard,
} from './guards/csrf.guard';

@Module({
  imports: [
    PrismaModule,
  ],

  controllers: [
    AuthController,
  ],

  providers: [
    AuthService,
    PasswordService,
    LoginRateLimiterService,
    AuthGuard,
    CsrfGuard,
  ],

  exports: [
    AuthService,
    AuthGuard,
    CsrfGuard,
  ],
})
export class AuthModule {}
