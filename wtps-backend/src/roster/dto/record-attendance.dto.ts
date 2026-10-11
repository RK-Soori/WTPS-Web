import { IsNotEmpty, IsString, IsOptional, IsIn } from 'class-validator';

export class RecordAttendanceDto {
  @IsNotEmpty()
  @IsString()
  assignmentId: string;

  @IsNotEmpty()
  @IsString()
  userId: string;

  @IsNotEmpty()
  @IsIn(['CHECK_IN', 'CHECK_OUT'])
  type: 'CHECK_IN' | 'CHECK_OUT';

  @IsOptional()
  @IsString()
  notes?: string;
}
