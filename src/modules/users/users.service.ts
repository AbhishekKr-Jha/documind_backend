import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type { ApiResponse } from '../../common/interfaces/api-response.interface.js';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import * as bcrypt from 'bcrypt';
import type { UserResponse } from '../auth/interfaces/user-response.interface.js';
import { STATUS_OK } from '../../common/status_codes/status_codes.js';
import { UpdateProfileDto } from './dto/update-profile-dto.js';
import { ChangePasswordDto } from './dto/change-password-dto.js';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getProfile(userId: string): Promise<ApiResponse<UserResponse>> {
    let user: UserResponse | null;

    try {
      user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          name: true,
          email: true,
          createdAt: true,
          updatedAt: true,
        },
      });
    } catch (error) {
      console.log('[getProfile]', error);
      throw new InternalServerErrorException('Internal server error');
    }

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return {
      statusCode: STATUS_OK,
      message: 'Profile retrieved successfully',
      data: user,
    };
  }

  async updateProfile(
    userId: string,
    dto: UpdateProfileDto,
  ): Promise<ApiResponse<UserResponse>> {
    let updatedUser: UserResponse;

    try {
      updatedUser = await this.prisma.user.update({
        where: { id: userId },
        data: {
          name: dto.name,
        },
        select: {
          id: true,
          name: true,
          email: true,
          createdAt: true,
          updatedAt: true,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException('User not found');
      }

      console.log('[updateProfile]', error);
      throw new InternalServerErrorException('Internal server error');
    }

    return {
      statusCode: STATUS_OK,
      message: 'Profile updated successfully',
      data: updatedUser,
    };
  }

  async changePassword(
    userId: string,
    dto: ChangePasswordDto,
  ): Promise<ApiResponse<null>> {
    let user: { id: string; passwordHash: string } | null;

    try {
      user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          passwordHash: true,
        },
      });
    } catch (error) {
      console.log('[changePassword]', error);
      throw new InternalServerErrorException('Internal server error');
    }

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const passwordMatches = await bcrypt.compare(
      dto.oldPassword,
      user.passwordHash,
    );

    if (!passwordMatches) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    if (dto.oldPassword === dto.newPassword) {
      throw new BadRequestException(
        'New password must be different from the current password',
      );
    }

    const newPasswordHash = await bcrypt.hash(dto.newPassword, 12);

    try {
      await this.prisma.user.update({
        where: { id: userId },
        data: { passwordHash: newPasswordHash },
      });
    } catch (error) {
      console.log('[changePassword]', error);
      throw new InternalServerErrorException('Internal server error');
    }

    return {
      message: 'Password updated successfully',
      statusCode: STATUS_OK,
      data: null,
    };
  }

  async deleteAccount(userId: string): Promise<ApiResponse<null>> {
    try {
      await this.prisma.user.update({
        where: { id: userId },
        data: {
          status: 'INACTIVE',
        },
        select: {},
      });

      return {
        message: 'Account deleted successfully',
        statusCode: STATUS_OK,
        data: null,
      };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException('User not found!');
      }
      console.log('delete_account]', error);
      throw new InternalServerErrorException('Internal Server Error!');
    }
  }
}
