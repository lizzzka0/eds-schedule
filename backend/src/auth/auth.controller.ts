import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';

import type {
  Request,
  Response,
} from 'express';

import { AuthService } from './auth.service';

import { LoginDto } from './dto/login.dto';

import {
  AuthenticatedUser,
} from './entities/authenticated-user';

import {
  AuthGuard,
} from './guards/auth.guard';

import type {
  AuthenticatedRequest,
} from './guards/auth.guard';

import {
  CsrfGuard,
} from './guards/csrf.guard';

import {
  LoginRateLimiterService,
} from './login-rate-limiter.service';

import {
  SESSION_COOKIE_NAME,
  getSessionCookieOptions,
  readSessionToken,
} from './session-cookie';

@Controller('api/auth')
@UseGuards(CsrfGuard)
export class AuthController {
  constructor(
    private readonly authService: AuthService,

    private readonly loginRateLimiter:
      LoginRateLimiterService,
  ) {}

  // ==========================================
  // POST /api/auth/login
  // Вход в систему
  // ==========================================

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  public async login(
    @Body() body: unknown,

    @Req() request: Request,

    @Res({ passthrough: true })
    response: Response,
  ): Promise<AuthenticatedUser> {
    const credentials =
      LoginDto.from(body);

    const ip =
      request.ip ??
      request.socket.remoteAddress ??
      'unknown';

    const result =
      await this.loginRateLimiter.execute(
        ip,
        credentials.username,
        () =>
          this.authService.login(
            credentials.username,
            credentials.password,
          ),
      );

    response.cookie(
      SESSION_COOKIE_NAME,
      result.token,
      {
        ...getSessionCookieOptions(),
        expires: result.expiresAt,
      },
    );

    return result.user;
  }

  // ==========================================
  // GET /api/auth/me
  // Получение текущего пользователя
  // ==========================================

  @Get('me')
  @UseGuards(AuthGuard)
  @Header('Cache-Control', 'no-store')
  public me(
    @Req() request: AuthenticatedRequest,
  ): AuthenticatedUser {
    return request.authUser;
  }

  // ==========================================
  // POST /api/auth/logout
  // Выход из системы
  // ==========================================

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header('Cache-Control', 'no-store')
  public async logout(
    @Req() request: Request,

    @Res({ passthrough: true })
    response: Response,
  ): Promise<void> {
    const token =
      readSessionToken(request);

    await this.authService.logout(
      token,
    );

    response.clearCookie(
      SESSION_COOKIE_NAME,
      getSessionCookieOptions(),
    );
  }
}
