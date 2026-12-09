import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class ChangePasswordDto {
  @ApiProperty({ example: 'Clave123*' })
  @IsString()
  actual: string;

  @ApiProperty({ example: 'NuevaClave2026*', description: 'Mín. 8, con mayúscula, minúscula, número y símbolo' })
  @IsString()
  @MinLength(8)
  @MaxLength(50)
  @Matches(/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9])/, {
    message: 'La contraseña debe incluir mayúscula, minúscula, número y símbolo',
  })
  nueva: string;
}
