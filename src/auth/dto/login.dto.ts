import { IsString, MinLength } from 'class-validator';
import type { LoginDto as ILoginDto } from '@senlabvisa/shared-types';

export class LoginDto implements ILoginDto {
  @IsString()
  @MinLength(3)
  identifier!: string;

  @IsString()
  @MinLength(6)
  password!: string;
}
