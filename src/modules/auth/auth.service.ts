import {
  ConflictException,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import type { ApiResponse } from '../../common/interfaces/api-response.interface.js';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { STATUS_CREATED, STATUS_OK } from '../../common/status_codes/status_codes.js';
import { LoginDto } from './dto/login.dto.js';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import type { TokenResponse } from './interfaces/token-response.interface.js';
import type { UserResponse } from './interfaces/user-response.interface.js';

type UserWithPassword = UserResponse & {
  passwordHash: string;
};

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async register(dto: RegisterDto): Promise<ApiResponse<UserResponse>> {
    const passwordHash = await bcrypt.hash(dto.password, 12);

    try {
      const user = await this.prisma.user.create({
        data: {
          name: dto.name,
          email: dto.email.toLowerCase(),
          passwordHash,
        },
        select: {
          id: true,
          name: true,
          email: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      return {
        statusCode: STATUS_CREATED,
        message: 'User registered successfully',
        data: user,
      };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Email is already registered');
      }

      console.log('[resgister]', error);
      throw new InternalServerErrorException('Internal server error');
    }
  }

  async login(dto: LoginDto): Promise<ApiResponse<TokenResponse>> {
    const email = dto.email.toLowerCase();
    let user: UserWithPassword | null;

    try {
      user = await this.prisma.user.findUnique({
        where: { email },
      });
    } catch (error) {
      console.log('[login]', error);
      throw new InternalServerErrorException('Internal server error');
    }

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const passwordMatches = await bcrypt.compare(
      dto.password,
      user.passwordHash,
    );

    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid email or password');
    }

    return {
      statusCode: STATUS_OK,
      message: 'Login successful',
      data: await this.createTokenResponse(user),
    };
  }

  async refresh(dto: RefreshTokenDto): Promise<ApiResponse<TokenResponse>> {
    try {
      const payload = await this.jwt.verifyAsync<{ sub: string }>(
        dto.refreshToken,
        { secret: process.env.JWT_REFRESH_SECRET },
      );
      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
      });

      if (!user) {
        throw new UnauthorizedException('Invalid refresh token');
      }

      return {
        statusCode: STATUS_OK,
        message: 'Tokens refreshed successfully',
        data: await this.createTokenResponse(user),
      };
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  private async createTokenResponse(
    user: UserResponse,
  ): Promise<TokenResponse> {
    const payload = {
      sub: user.id,
      email: user.email,
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwt.signAsync(payload, {
        secret: process.env.JWT_ACCESS_SECRET,
        expiresIn: '15m',
      }),
      this.jwt.signAsync(payload, {
        secret: process.env.JWT_REFRESH_SECRET,
        expiresIn: '7d',
      }),
    ]);

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
    };
  }
}
