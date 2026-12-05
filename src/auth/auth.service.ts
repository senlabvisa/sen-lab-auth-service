import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as argon2 from 'argon2';
import * as crypto from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthTokensDto } from '@senlabvisa/shared-types';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async login(identifier: string, password: string): Promise<AuthTokensDto> {
    const user = await this.prisma.user.findUnique({ where: { identifier } });
    if (!user) throw new UnauthorizedException('Identifiants invalides');

    const valid = await argon2.verify(user.passwordHash, password);
    if (!valid) throw new UnauthorizedException('Identifiants invalides');

    return this.issueTokens(user.id, user.role, user.schoolId ?? undefined, user.identifier);
  }

  async refresh(refreshToken: string): Promise<AuthTokensDto> {
    const payload = await this.verifyRefresh(refreshToken);
    const tokenHash = this.hashToken(refreshToken);
    const stored = await this.prisma.refreshToken.findUnique({ where: { tokenHash } });
    if (!stored || stored.revoked || stored.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh token invalide');
    }

    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revoked: true },
    });

    return this.issueTokens(payload.sub, payload.role, payload.schoolId, payload.identifier);
  }

  private async issueTokens(
    userId: string,
    role: string,
    schoolId?: string,
    identifier?: string,
  ): Promise<AuthTokensDto> {
    const accessTtl = Number(this.config.get('JWT_ACCESS_TTL') ?? 900);
    const refreshTtl = Number(this.config.get('JWT_REFRESH_TTL') ?? 604800);

    const accessPayload: Record<string, unknown> = { sub: userId, role };
    const refreshPayload: Record<string, unknown> = { sub: userId, role, typ: 'refresh' };
    if (schoolId) {
      accessPayload.schoolId = schoolId;
      refreshPayload.schoolId = schoolId;
    }
    if (identifier) {
      accessPayload.identifier = identifier;
      refreshPayload.identifier = identifier;
    }
    const accessToken = await this.jwt.signAsync(accessPayload, {
      secret: this.config.getOrThrow('JWT_SECRET'),
      expiresIn: accessTtl,
    });
    // jwtid (claim `jti`) unique : sans lui, deux connexions du même compte dans
    // la même seconde signaient un token identique (même payload, même iat) et
    // l'insertion violait l'unicité de tokenHash (erreur 500 au login).
    const refreshToken = await this.jwt.signAsync(refreshPayload, {
      secret: this.config.getOrThrow('JWT_REFRESH_SECRET'),
      expiresIn: refreshTtl,
      jwtid: crypto.randomUUID(),
    });

    await this.prisma.refreshToken.create({
      data: {
        userId,
        tokenHash: this.hashToken(refreshToken),
        expiresAt: new Date(Date.now() + refreshTtl * 1000),
      },
    });

    return { accessToken, refreshToken, expiresIn: accessTtl };
  }

  private async verifyRefresh(
    token: string,
  ): Promise<{ sub: string; role: string; schoolId?: string; identifier?: string }> {
    try {
      return await this.jwt.verifyAsync(token, {
        secret: this.config.getOrThrow('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Refresh token invalide');
    }
  }

  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }
}
