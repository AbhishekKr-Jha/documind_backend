import {
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import type { ApiResponse } from '../../common/interfaces/api-response.interface.js';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { UserResponse } from '../auth/interfaces/user-response.interface.js';
import { STATUS_OK } from '../../common/status_codes/status_codes.js';
import { UpdateProfileDto } from './dto/update-profile-dto.js';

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
}
