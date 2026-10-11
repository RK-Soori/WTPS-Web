import {
  Controller,
  Get,
  Patch,
  Param,
  UseGuards,
  ForbiddenException,
} from '@nestjs/common';
import { NotificationService } from './notification.service';
import { FirebaseAuthGuard } from '../auth/guards/firebase-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('notifications')
@UseGuards(FirebaseAuthGuard)
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  /**
   * Get notifications for the authenticated user only.
   * Administrator Privacy: Admins can ONLY view their own notifications.
   * No endpoint exposes other users' notifications or read status to administrators.
   */
  @Get()
  async getMyNotifications(@CurrentUser() user: any) {
    return this.notificationService.getUserNotifications(user.uid);
  }

  /**
   * Recipient marks their own notification as read.
   * Enforces that a user can ONLY mark their own notification as read.
   */
  @Patch(':id/read')
  async markAsRead(@Param('id') id: string, @CurrentUser() user: any) {
    return this.notificationService.markAsRead(id, user.uid);
  }
}
