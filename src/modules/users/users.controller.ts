import {
  Body,
  Controller,
  Delete,
  Get,
  Patch,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedRequest } from '../auth/guards/jwt-auth.guard.js';
import { UpdateProfileDto } from './dto/update-profile-dto.js';
import { UsersService } from './users.service.js';
import { ChangePasswordDto } from './dto/change-password-dto.js';
import { deleteMetadata } from 'reflect-metadata/no-conflict';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @UseGuards(JwtAuthGuard)
  @Get('user-profile')
  getProfile(@Req() request: AuthenticatedRequest) {
    return this.usersService.getProfile(request.user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('update-profile')
  updateProfile(
    @Req() request: AuthenticatedRequest,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.usersService.updateProfile(request.user.sub, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('change-password')
  changePassword(
    @Req() request: AuthenticatedRequest,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.usersService.changePassword(request.user.sub, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('delete-profile')
  delete_account(@Req() request: AuthenticatedRequest) {
    return this.usersService.deleteAccount(request.user.sub);
  }
}
