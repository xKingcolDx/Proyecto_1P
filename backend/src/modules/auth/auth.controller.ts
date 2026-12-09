import {
  Controller,
  Post,
  Get,
  Put,
  Body,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { TokenResponseDto, UserResponseDto } from './dto/auth-response.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { RoleNombre } from '../usuarios/enums/role-nombre.enum';
import { ChangePasswordDto } from './dto/change-password.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { EmailDto, RegistroDto, TokenCorreoDto } from './dto/registro.dto';

@ApiTags('Autenticación')
@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Iniciar sesión' })
  @ApiResponse({ status: 200, type: TokenResponseDto, description: 'Login exitoso' })
  @ApiResponse({ status: 401, description: 'Credenciales inválidas' })
  async login(@Body() dto: LoginDto): Promise<TokenResponseDto> {
    return this.authService.login(dto);
  }

  @Post('registro')
  @ApiOperation({ summary: 'Crear cuenta de cliente (pública). Envía un enlace para confirmar el correo' })
  @ApiResponse({ status: 201, description: 'Cuenta creada, pendiente de confirmar el correo' })
  @ApiResponse({ status: 409, description: 'Correo o RUC ya registrado' })
  async registro(@Body() dto: RegistroDto) {
    return this.authService.registro(dto);
  }

  @Post('verificar-correo')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Confirmar el correo con el token del enlace' })
  @ApiResponse({ status: 400, description: 'Enlace inválido, usado o vencido' })
  async verificarCorreo(@Body() dto: TokenCorreoDto) {
    return this.authService.verificarCorreo(dto.token);
  }

  @Post('reenviar-verificacion')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reenviar el enlace de confirmación (respuesta idéntica exista o no el correo)' })
  async reenviarVerificacion(@Body() dto: EmailDto) {
    return this.authService.reenviarVerificacion(dto.email);
  }

  @Post('register')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RoleNombre.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Registrar usuario (solo administrador; los roles no se autoasignan)' })
  @ApiResponse({ status: 201, type: TokenResponseDto, description: 'Usuario creado' })
  @ApiResponse({ status: 409, description: 'Email ya registrado' })
  async register(@Body() dto: RegisterDto): Promise<TokenResponseDto> {
    return this.authService.register(dto);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Renovar access token con refresh token' })
  @ApiResponse({ status: 200, type: TokenResponseDto })
  @ApiResponse({ status: 401, description: 'Refresh token inválido' })
  async refresh(@Body() dto: RefreshTokenDto): Promise<TokenResponseDto> {
    return this.authService.refresh(dto);
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Enviar al correo un enlace para restablecer la contraseña' })
  @ApiResponse({ status: 200, description: 'Email enviado si existe' })
  async forgotPassword(@Body() dto: ForgotPasswordDto): Promise<{ message: string }> {
    return this.authService.forgotPassword(dto);
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Restablecer la contraseña con el token del enlace' })
  @ApiResponse({ status: 200, description: 'Contraseña actualizada' })
  @ApiResponse({ status: 400, description: 'Token inválido o expirado' })
  async resetPassword(@Body() dto: ResetPasswordDto): Promise<{ message: string }> {
    return this.authService.resetPassword(dto);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Obtener perfil del usuario autenticado' })
  @ApiResponse({ status: 200, type: UserResponseDto })
  @ApiResponse({ status: 401, description: 'No autenticado' })
  async me(@CurrentUser('sub') userId: number): Promise<UserResponseDto> {
    return this.authService.me(userId);
  }

  @Put('password')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Cambiar la contraseña del usuario autenticado' })
  @ApiResponse({ status: 400, description: 'La contraseña actual es incorrecta' })
  async changePassword(@CurrentUser('sub') userId: number, @Body() dto: ChangePasswordDto) {
    return this.authService.changePassword(userId, dto);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cerrar sesión (JWT sin estado: el cliente descarta el token)' })
  logout() {
    return { message: 'Sesión cerrada' };
  }
}