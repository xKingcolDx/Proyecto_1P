import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { TecnicosController } from './tecnicos.controller';
import { TecnicosService } from './tecnicos.service';

@Module({
  imports: [PrismaModule],
  controllers: [TecnicosController],
  providers: [TecnicosService],
})
export class TecnicosModule {}
