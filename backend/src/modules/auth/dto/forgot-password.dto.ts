import { ApiProperty } from '@nestjs/swagger';
import { IsEmail } from 'class-validator';

export class ForgotPasswordDto {
  @ApiProperty({ example: 'usuario@email.com', description: 'Email para enviar link de recuperación' })
  @IsEmail()
  email: string;
}