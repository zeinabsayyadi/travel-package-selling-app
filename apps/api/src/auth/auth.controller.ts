import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiBearerAuth,
  ApiBody,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { parseCookie } from 'cookie';
import type { Request, Response } from 'express';
import { CurrentUser } from '../authorization/current-user.decorator.js';
import { UsersService, type AuthenticatedPrincipal } from '../users/users.service.js';
import { AccessTokenGuard } from './access-token.guard.js';
import { AuthService, type AuthResult } from './auth.service.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { UpdateProfileDto } from '../users/dto/update-profile.dto.js';

const REFRESH_COOKIE = 'refresh_token';
const AUTH_COOKIE_PATH = '/api/v1/auth';

interface AuthResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  user: AuthResult['user'];
}

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly config: ConfigService,
    private readonly usersService: UsersService,
  ) {}

  @Post('register')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Register a customer account' })
  @ApiBody({ type: RegisterDto })
  @ApiCreatedResponse({ description: 'Account created; contact details are unverified.' })
  async register(
    @Req() request: Request,
    @Body() input: RegisterDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthResponse> {
    this.requireTrustedOrigin(request.headers.origin);
    return this.completeAuthentication(await this.authService.register(input), response);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Sign in with email or Iranian mobile number' })
  @ApiBody({ type: LoginDto })
  @ApiOkResponse({ description: 'Access token and safe user profile.' })
  @ApiUnauthorizedResponse({ description: 'Invalid credentials.' })
  async login(
    @Req() request: Request,
    @Body() input: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthResponse> {
    this.requireTrustedOrigin(request.headers.origin);
    return this.completeAuthentication(await this.authService.login(input), response);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiCookieAuth(REFRESH_COOKIE)
  @ApiOperation({ summary: 'Rotate the refresh-token session' })
  @ApiOkResponse({ description: 'A new access token; the refresh cookie is rotated.' })
  @ApiUnauthorizedResponse({ description: 'Invalid refresh token.' })
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthResponse> {
    this.requireTrustedOrigin(request.headers.origin);
    const token = this.readRefreshCookie(request);
    return this.completeAuthentication(await this.authService.rotateRefreshToken(token), response);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiCookieAuth(REFRESH_COOKIE)
  @ApiOperation({ summary: 'Revoke the refresh-token session' })
  @ApiOkResponse({ description: 'Refresh session revoked if it existed.' })
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ success: true }> {
    this.requireTrustedOrigin(request.headers.origin);
    await this.authService.logout(this.readRefreshCookie(request));
    this.clearRefreshCookie(response);
    return { success: true };
  }

  @Get('me')
  @UseGuards(AccessTokenGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get the authenticated user profile' })
  @ApiOkResponse({ description: 'Safe profile, current roles, and account creation time.' })
  @ApiUnauthorizedResponse({ description: 'A valid access token is required.' })
  me(@CurrentUser() user: AuthenticatedPrincipal): Omit<AuthenticatedPrincipal, 'permissions'> {
    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      roles: user.roles,
    };
  }

  @Patch('me')
  @UseGuards(AccessTokenGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update the current customer profile' })
  @ApiBody({ type: UpdateProfileDto })
  @ApiOkResponse({ description: 'Updated safe customer profile.' })
  async updateMe(
    @Req() request: Request,
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body() input: UpdateProfileDto,
  ) {
    this.requireTrustedOrigin(request.headers.origin);
    return this.usersService.updateProfile(user.id, input);
  }

  @Patch('password')
  @UseGuards(AccessTokenGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Change the current customer password and revoke refresh sessions' })
  @ApiBody({ type: ChangePasswordDto })
  @ApiOkResponse({ description: 'Password changed; all refresh sessions were revoked.' })
  async changePassword(
    @Req() request: Request,
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body() input: ChangePasswordDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ success: true }> {
    this.requireTrustedOrigin(request.headers.origin);
    await this.authService.changePassword(user.id, input);
    this.clearRefreshCookie(response);
    return { success: true };
  }

  @Post('logout-all')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AccessTokenGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Revoke all refresh-token sessions for the current user' })
  @ApiOkResponse({
    description: 'Refresh sessions revoked; access tokens remain valid until expiry.',
  })
  async logoutAll(
    @Req() request: Request,
    @CurrentUser() user: AuthenticatedPrincipal,
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ success: true }> {
    this.requireTrustedOrigin(request.headers.origin);
    await this.authService.logoutAll(user.id);
    this.clearRefreshCookie(response);
    return { success: true };
  }

  private requireTrustedOrigin(origin: string | undefined): void {
    const allowedOrigins = this.config.getOrThrow<string[]>('CORS_ORIGINS');
    if (!origin || !allowedOrigins.includes(origin)) {
      throw new ForbiddenException('Request origin is not allowed.');
    }
  }

  private completeAuthentication(result: AuthResult, response: Response): AuthResponse {
    const secure = this.config.getOrThrow<string>('NODE_ENV') === 'production';
    response.cookie(REFRESH_COOKIE, result.refreshToken, {
      httpOnly: true,
      secure,
      sameSite: 'lax',
      path: AUTH_COOKIE_PATH,
      maxAge: this.config.getOrThrow<number>('AUTH_REFRESH_TTL_DAYS') * 24 * 60 * 60 * 1000,
    });
    return {
      accessToken: result.accessToken,
      tokenType: 'Bearer',
      expiresIn: result.expiresIn,
      user: result.user,
    };
  }

  private clearRefreshCookie(response: Response): void {
    response.clearCookie(REFRESH_COOKIE, {
      httpOnly: true,
      secure: this.config.getOrThrow<string>('NODE_ENV') === 'production',
      sameSite: 'lax',
      path: AUTH_COOKIE_PATH,
    });
  }

  private readRefreshCookie(request: Request): string | undefined {
    try {
      return parseCookie(request.headers.cookie ?? '')[REFRESH_COOKIE];
    } catch {
      return undefined;
    }
  }
}
