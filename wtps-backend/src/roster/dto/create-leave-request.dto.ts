import { IsNotEmpty, IsString, IsOptional } from 'class-validator';

export class CreateLeaveRequestDto {
  @IsNotEmpty()
  @IsString()
  leaveStartDate: string; // YYYY-MM-DD

  @IsNotEmpty()
  @IsString()
  leaveEndDate: string; // YYYY-MM-DD

  @IsNotEmpty()
  @IsString()
  reason: string;

  @IsOptional()
  @IsString()
  preferredReplacementUserId?: string;
}
