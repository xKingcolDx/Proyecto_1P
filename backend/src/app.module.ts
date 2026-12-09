import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './modules/prisma/prisma.module';
import { AuthModule } from './modules/auth/auth.module';
import { CatalogosModule } from './modules/catalogos/catalogos.module';
import { AsignacionesModule } from './modules/asignaciones/asignaciones.module';
import { SolicitudesModule } from './modules/solicitudes/solicitudes.module';
import { UsuariosModule } from './modules/usuarios/usuarios.module';
import { NotificacionesModule } from './modules/notificaciones/notificaciones.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { ClientesModule } from './modules/clientes/clientes.module';
import { TecnicosModule } from './modules/tecnicos/tecnicos.module';
import { MailModule } from './modules/mail/mail.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    MailModule,
    AuthModule,
    CatalogosModule,
    UsuariosModule,
    SolicitudesModule,
    AsignacionesModule,
    NotificacionesModule,
    DashboardModule,
    ClientesModule,
    TecnicosModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
