import { IsNotEmpty, IsString, IsOptional, IsIn } from 'class-validator';

export class CreateAssignmentDto {
  @IsNotEmpty()
  @IsString()
  userId: string; // Firebase UID

  @IsNotEmpty()
  @IsString()
  shiftId: string; // shift document ID or code

  @IsNotEmpty()
  @IsString()
  workDate: string; // YYYY-MM-DD in Asia/Colombo

  @IsOptional()
  @IsIn(['regular', 'replacement', 'additional', 'emergency'])
  assignmentType?: 'regular' | 'replacement' | 'additional' | 'emergency';

  @IsOptional()
  @IsString()
  notes?: string;
}
