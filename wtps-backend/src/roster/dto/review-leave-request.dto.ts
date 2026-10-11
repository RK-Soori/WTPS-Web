import { IsNotEmpty, IsString, IsOptional, IsIn } from 'class-validator';

export class ReviewLeaveRequestDto {
  @IsNotEmpty()
  @IsIn(['FORWARD_TO_CONSULTANT', 'REJECT'])
  decision: 'FORWARD_TO_CONSULTANT' | 'REJECT';

  @IsOptional()
  @IsString()
  replacementUserId?: string;

  @IsNotEmpty()
  @IsString()
  supervisorComment: string;
}

export class ConsultantApprovalDto {
  @IsNotEmpty()
  @IsIn(['APPROVE', 'REJECT'])
  decision: 'APPROVE' | 'REJECT';

  @IsNotEmpty()
  @IsString()
  consultantComment: string;
}
