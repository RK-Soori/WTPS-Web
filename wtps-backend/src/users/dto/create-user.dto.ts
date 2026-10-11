import { IsEmail, IsNotEmpty, IsString, Matches, IsOptional } from 'class-validator';

export class CreateUserDto {
  @IsNotEmpty()
  @IsString()
  name: string;

  @IsNotEmpty()
  @IsEmail()
  @Matches(/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/, {
    message: 'Email must be a valid format',
  })
  email: string;

  @IsNotEmpty()
  @Matches(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@#$!%*?&])[A-Za-z\d@#$!%*?&]{8,}$/,
    {
      message:
        'Password must be at least 8 characters long, contain at least 1 uppercase letter, 1 number, and 1 special character.',
    },
  )
  password: string;

  @IsOptional()
  @IsString()
  @Matches(/^\+94\s?[0-9]{9}$/, {
    message: 'Phone number must be a valid Sri Lankan number starting with +94',
  })
  phoneNumber?: string;

  @IsNotEmpty()
  @IsString()
  role: string;
}
