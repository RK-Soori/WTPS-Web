import { IsNotEmpty, IsString, IsNumber, IsBoolean, IsOptional } from 'class-validator';

export class CreateShiftDto {
  @IsNotEmpty()
  @IsString()
  name: string;

  @IsNotEmpty()
  @IsString()
  code: string; // e.g. 'MORN', 'EVE', 'NIGHT', 'GEN'

  @IsNotEmpty()
  @IsString()
  startTime: string; // '06:00'

  @IsNotEmpty()
  @IsString()
  endTime: string; // '14:00'

  @IsOptional()
  @IsNumber()
  breakMinutes?: number; // 30

  @IsOptional()
  @IsBoolean()
  isOvernight?: boolean; // false

  @IsOptional()
  @IsNumber()
  minOperators?: number; // 2

  @IsOptional()
  @IsNumber()
  minSupervisors?: number; // 1

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
