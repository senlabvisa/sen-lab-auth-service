import { Test } from '@nestjs/testing';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule } from '@nestjs/config';
import { UnauthorizedException } from '@nestjs/common';
import * as argon2 from 'argon2';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AuthService', () => {
  let service: AuthService;
  const prismaMock = {
    user: { findUnique: jest.fn() },
    refreshToken: { create: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    process.env.JWT_SECRET = 'x'.repeat(32);
    process.env.JWT_REFRESH_SECRET = 'y'.repeat(32);
    process.env.JWT_ACCESS_TTL = '900';
    process.env.JWT_REFRESH_TTL = '604800';

    const module = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true }), JwtModule.register({})],
      providers: [AuthService, { provide: PrismaService, useValue: prismaMock }],
    }).compile();
    service = module.get(AuthService);
  });

  it('rejects unknown identifier', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(null);
    await expect(service.login('ghost', 'pw123456')).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects wrong password', async () => {
    const hash = await argon2.hash('correct-password');
    prismaMock.user.findUnique.mockResolvedValueOnce({
      id: 'u1', identifier: 'admin', passwordHash: hash, role: 'admin',
    });
    await expect(service.login('admin', 'bad-password')).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('issues tokens on valid login', async () => {
    const hash = await argon2.hash('admin123');
    prismaMock.user.findUnique.mockResolvedValueOnce({
      id: 'u1', identifier: 'admin', passwordHash: hash, role: 'admin',
    });
    prismaMock.refreshToken.create.mockResolvedValueOnce({});
    const tokens = await service.login('admin', 'admin123');
    expect(tokens.accessToken).toBeDefined();
    expect(tokens.refreshToken).toBeDefined();
    expect(tokens.expiresIn).toBe(900);
  });

  // Régression : deux connexions du même compte dans la même seconde
  // (double-clic, ou toute une classe sur le compte de démo) produisaient
  // un refresh token identique -> violation d'unicité sur tokenHash -> 500.
  it('issues distinct refresh tokens for simultaneous logins of the same user', async () => {
    const hash = await argon2.hash('admin123');
    const user = { id: 'u1', identifier: 'admin', passwordHash: hash, role: 'admin' };
    prismaMock.user.findUnique.mockResolvedValue(user);
    prismaMock.refreshToken.create.mockResolvedValue({});

    const [a, b] = await Promise.all([service.login('admin', 'admin123'), service.login('admin', 'admin123')]);

    expect(a.refreshToken).not.toBe(b.refreshToken);
    const hashes = prismaMock.refreshToken.create.mock.calls.map((c) => c[0].data.tokenHash);
    expect(new Set(hashes).size).toBe(2);
  });
});
