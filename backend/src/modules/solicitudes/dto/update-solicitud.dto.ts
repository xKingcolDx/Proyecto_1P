import { PartialType, OmitType } from '@nestjs/swagger';
import { CreateSolicitudDto } from './create-solicitud.dto';

/** Solo se edita mientras la solicitud está Registrada. */
export class UpdateSolicitudDto extends PartialType(OmitType(CreateSolicitudDto, ['clienteId'] as const)) {}
