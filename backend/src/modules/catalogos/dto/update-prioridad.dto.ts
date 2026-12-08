import { PartialType } from '@nestjs/swagger';
import { CreatePrioridadDto } from './create-prioridad.dto';

export class UpdatePrioridadDto extends PartialType(CreatePrioridadDto) {}