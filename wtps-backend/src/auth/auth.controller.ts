import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { FirebaseAuthGuard } from './guards/firebase-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { Roles } from './decorators/roles.decorator';
import { CurrentUser } from './decorators/current-user.decorator';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  async register(@Body() dto: RegisterDto) {
    return this.authService.registerUser(dto, dto.uid);
  }

  @Post('verify-email')
  async verifyEmail(@Body() dto: VerifyOtpDto) {
    return this.authService.verifyEmailOtp(dto.email, dto.otpCode);
  }

  @Post('resend-otp')
  async resendOtp(@Body('email') email: string) {
    return this.authService.resendVerificationOtp(email);
  }

  @Post('record-failed-login')
  async recordFailedLogin(@Body('email') email: string) {
    return this.authService.recordFailedLogin(email);
  }

  @Post('reset-failed-login')
  async resetFailedLogin(@Body('email') email: string) {
    return this.authService.resetFailedLogin(email);
  }

  @Post('forgot-password')
  async forgotPassword(@Body('email') email: string) {
    return this.authService.forgotPassword(email);
  }

  @Post('reset-password')
  async resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto.email, dto.otpCode, dto.newPassword);
  }

  @Post('sync')
  @UseGuards(FirebaseAuthGuard)
  async sync(@CurrentUser() user: any) {
    return this.authService.syncUser(user.uid, user.name, user.email);
  }

  @Get('me')
  @UseGuards(FirebaseAuthGuard)
  async getMe(@CurrentUser() user: any) {
    return this.authService.getMe(user.uid);
  }

  @Get('profile')
  @UseGuards(FirebaseAuthGuard)
  async getProfile(@CurrentUser() user: any) {
    // Read-only profile fetch — does NOT trigger OTP resend for unverified users
    return this.authService.getProfileOnly(user.uid);
  }

  @Get('users')
  @UseGuards(FirebaseAuthGuard, RolesGuard)
  @Roles('Admin')
  async getAllUsers() {
    return this.authService.getAllUsers();
  }

  @Patch('users/:uid/role')
  @UseGuards(FirebaseAuthGuard, RolesGuard)
  @Roles('Admin')
  async updateUserRole(
    @Param('uid') uid: string,
    @Body() updateRoleDto: UpdateRoleDto,
  ) {
    return this.authService.updateUserRole(uid, updateRoleDto.role);
  }
}
