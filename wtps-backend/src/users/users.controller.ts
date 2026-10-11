import { Controller, Get, Post, Patch, Delete, Param, Body, UseGuards } from '@nestjs/common';
import { UsersService } from './users.service';
import { FirebaseAuthGuard } from '../auth/guards/firebase-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CreateUserDto } from './dto/create-user.dto';

@Controller('users')
@UseGuards(FirebaseAuthGuard, RolesGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post()
  @Roles('Admin')
  create(@Body() createUserDto: CreateUserDto) {
    return this.usersService.create(createUserDto);
  }

  @Get()
  @Roles('Admin')
  findAll() {
    return this.usersService.findAll();
  }

  @Get(':uid')
  findOne(@Param('uid') uid: string) {
    return this.usersService.findOne(uid);
  }

  @Patch(':uid/role')
  @Roles('Admin')
  updateRole(@Param('uid') uid: string, @Body('role') role: string) {
    return this.usersService.updateRole(uid, role);
  }

  /**
   * Reset a user's password via Firebase Admin SDK.
   * Restricted to Admin role. Password is never stored in Firestore.
   */
  @Patch(':uid/password')
  @Roles('Admin')
  resetPassword(@Param('uid') uid: string, @Body('password') password: string) {
    return this.usersService.resetPassword(uid, password);
  }

  @Delete(':uid')
  @Roles('Admin')
  remove(@Param('uid') uid: string) {
    return this.usersService.remove(uid);
  }
}
