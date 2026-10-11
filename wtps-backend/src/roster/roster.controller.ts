import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { RosterService } from './roster.service';
import { FirebaseAuthGuard } from '../auth/guards/firebase-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CreateShiftDto } from './dto/create-shift.dto';
import { CreateAssignmentDto } from './dto/create-assignment.dto';
import { CreateLeaveRequestDto } from './dto/create-leave-request.dto';
import { ReviewLeaveRequestDto, ConsultantApprovalDto } from './dto/review-leave-request.dto';
import { RecordAttendanceDto } from './dto/record-attendance.dto';

@Controller('roster')
@UseGuards(FirebaseAuthGuard, RolesGuard)
export class RosterController {
  constructor(private readonly rosterService: RosterService) {}

  // 1. Shift Templates
  @Get('shifts')
  @Roles('Operator', 'Supervisor', 'Utility Engineer', 'Consultant', 'Upper Management', 'Business Owner', 'Admin')
  async getShifts() {
    return this.rosterService.getShifts();
  }

  @Post('shifts')
  @Roles('Supervisor', 'Utility Engineer', 'Admin')
  async createShift(@Body() dto: CreateShiftDto, @CurrentUser() user: any) {
    return this.rosterService.createShift(dto, user);
  }

  // 2. Staff Directory
  @Get('staff')
  @Roles('Operator', 'Supervisor', 'Utility Engineer', 'Consultant', 'Upper Management', 'Business Owner', 'Admin')
  async getStaff(@Query('role') role?: string) {
    return this.rosterService.getStaff(role);
  }

  // 3. Roster Assignments
  @Get('assignments')
  @Roles('Operator', 'Supervisor', 'Utility Engineer', 'Consultant', 'Upper Management', 'Business Owner', 'Admin')
  async getAssignments(
    @Query('month') month?: string,
    @Query('year') year?: string,
    @Query('role') role?: string,
    @Query('workDate') workDate?: string,
    @Query('userId') userId?: string,
  ) {
    return this.rosterService.getAssignments({ month, year, role, workDate, userId });
  }

  @Post('assignments')
  @Roles('Supervisor', 'Consultant', 'Utility Engineer', 'Admin')
  async createAssignment(@Body() dto: CreateAssignmentDto, @CurrentUser() user: any) {
    return this.rosterService.createAssignment(dto, user);
  }

  @Delete('assignments/:id')
  @Roles('Supervisor', 'Consultant', 'Utility Engineer', 'Admin')
  async deleteAssignment(@Param('id') id: string, @CurrentUser() user: any) {
    return this.rosterService.deleteAssignment(id, user);
  }

  // 4. Leave Request Workflow
  @Post('leave-requests')
  @Roles('Operator', 'Supervisor', 'Utility Engineer', 'Consultant', 'Upper Management', 'Business Owner', 'Admin')
  async submitLeaveRequest(@Body() dto: CreateLeaveRequestDto, @CurrentUser() user: any) {
    return this.rosterService.submitLeaveRequest(dto, user);
  }

  @Get('leave-requests')
  @Roles('Operator', 'Supervisor', 'Utility Engineer', 'Consultant', 'Upper Management', 'Business Owner', 'Admin')
  async getLeaveRequests(@CurrentUser() user: any, @Query('status') status?: string) {
    return this.rosterService.getLeaveRequests(user, status);
  }

  @Post('leave-requests/:id/review')
  @Roles('Supervisor', 'Utility Engineer', 'Admin')
  async supervisorReview(
    @Param('id') id: string,
    @Body() dto: ReviewLeaveRequestDto,
    @CurrentUser() user: any,
  ) {
    return this.rosterService.supervisorReview(id, dto, user);
  }

  @Post('leave-requests/:id/approve')
  @Roles('Consultant', 'Utility Engineer', 'Admin')
  async consultantApproval(
    @Param('id') id: string,
    @Body() dto: ConsultantApprovalDto,
    @CurrentUser() user: any,
  ) {
    return this.rosterService.consultantApproval(id, dto, user);
  }

  // 5. Active Staff Dashboard
  @Get('active-staff')
  @Roles('Operator', 'Supervisor', 'Utility Engineer', 'Consultant', 'Upper Management', 'Business Owner', 'Admin')
  async getActiveStaff() {
    return this.rosterService.getActiveStaff();
  }

  // 6. Attendance Verification
  @Post('attendance')
  @Roles('Operator', 'Supervisor', 'Utility Engineer', 'Consultant', 'Admin')
  async recordAttendance(@Body() dto: RecordAttendanceDto, @CurrentUser() user: any) {
    return this.rosterService.recordAttendance(dto, user);
  }

  // 7. Monthly & Yearly Working Hours Report
  @Get('working-hours')
  @Roles('Operator', 'Supervisor', 'Utility Engineer', 'Consultant', 'Upper Management', 'Business Owner', 'Admin')
  async getWorkingHours(
    @Query('month') month?: string,
    @Query('year') year?: string,
    @Query('role') role?: string,
  ) {
    const m = month ? parseInt(month, 10) : new Date().getMonth() + 1;
    const y = year ? parseInt(year, 10) : new Date().getFullYear();
    return this.rosterService.getWorkingHoursReport(m, y, role);
  }

  // 8. Audit Trail
  @Get('audit-logs')
  @Roles('Supervisor', 'Utility Engineer', 'Consultant', 'Admin')
  async getAuditLogs(@Query('limit') limit?: string) {
    const l = limit ? parseInt(limit, 10) : 50;
    return this.rosterService.getAuditLogs(l);
  }
}
