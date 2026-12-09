-- 02_seed.sql : datos de prueba (ejecutar solo sobre base recién creada)
TRUNCATE notificaciones, historial_estados, asignaciones, adjuntos, solicitudes,
  tecnico_especialidades, tecnicos, sedes, clientes, tokens_recuperacion, usuarios,
  roles, categorias_servicio, especialidades, prioridades, estados,
  parametros_operativos RESTART IDENTITY CASCADE;

INSERT INTO roles (nombre, descripcion) VALUES
 ('administrador','Gestiona usuarios, catálogos y parámetros'),
 ('coordinador','Aprueba solicitudes y asigna técnicos'),
 ('tecnico','Ejecuta los servicios asignados'),
 ('cliente','Registra y consulta sus solicitudes');

INSERT INTO estados (nombre, descripcion, es_final) VALUES
 ('Registrada','Solicitud recién creada',FALSE),
 ('Aprobada','Aprobada por el coordinador',FALSE),
 ('Asignada','Técnico asignado',FALSE),
 ('En proceso','Servicio en ejecución',FALSE),
 ('Pendiente de información','Se espera información del cliente',FALSE),
 ('Resuelta','Servicio resuelto',FALSE),
 ('Cerrada','Solicitud cerrada con resolución documentada',TRUE),
 ('Cancelada','Solicitud cancelada',TRUE);

INSERT INTO prioridades (nombre, plazo_horas, orden) VALUES
 ('Crítica',4,1),('Alta',8,2),('Media',24,3),('Baja',72,4);

INSERT INTO parametros_operativos (clave, valor, descripcion) VALUES
 ('carga_maxima_por_defecto','5','Solicitudes activas máximas por técnico'),
 ('horas_alerta_vencimiento','2','Horas antes del vencimiento para alertar');

INSERT INTO especialidades (nombre, descripcion) VALUES
 ('Redes','Cableado y equipos de red'),
 ('Electricidad','Instalaciones eléctricas'),
 ('Climatización','Aire acondicionado y ventilación'),
 ('Soporte informático','Computadores e impresoras');

INSERT INTO categorias_servicio (nombre, descripcion, especialidad_id) VALUES
 ('Mantenimiento de red','Revisión y reparación de red',1),
 ('Instalación eléctrica','Reparación o instalación eléctrica',2),
 ('Mantenimiento de climatización','Servicio a equipos de aire',3),
 ('Soporte de equipos','Reparación de equipos informáticos',4);

INSERT INTO usuarios (rol_id, nombre, apellido, email, password_hash) VALUES
 (1,'Administrador','General','admin@servigest.ec',        crypt('Clave123*', gen_salt('bf',10))),
 (2,'Carla','Mendoza','coordinador@servigest.ec',          crypt('Clave123*', gen_salt('bf',10))),
 (3,'Luis','Torres','tecnico1@servigest.ec',               crypt('Clave123*', gen_salt('bf',10))),
 (3,'Marta','Vera','tecnico2@servigest.ec',                crypt('Clave123*', gen_salt('bf',10))),
 (4,'Andrea','Salazar','cliente1@empresa1.ec',             crypt('Clave123*', gen_salt('bf',10))),
 (4,'Jorge','Pico','cliente2@empresa2.ec',                 crypt('Clave123*', gen_salt('bf',10)));

INSERT INTO clientes (usuario_id, razon_social, ruc, telefono, direccion) VALUES
 (5,'Comercial Guayas S.A.','0991234567001','042345678','Av. 9 de Octubre 100'),
 (6,'Clínica Norte Cía. Ltda.','0992345678001','042876543','Av. Francisco de Orellana 200');

INSERT INTO sedes (cliente_id, nombre, direccion) VALUES
 (1,'Matriz Centro','Av. 9 de Octubre 100'),
 (1,'Sucursal Sur','Av. 25 de Julio 450'),
 (2,'Clínica Principal','Av. Francisco de Orellana 200');

INSERT INTO tecnicos (usuario_id, cedula, telefono, carga_maxima) VALUES
 (3,'0912345675','0991111111',5),
 (4,'0923456784','0992222222',5);

INSERT INTO tecnico_especialidades (tecnico_id, especialidad_id) VALUES
 (1,1),(1,4),(2,2),(2,3);

INSERT INTO solicitudes (codigo, cliente_id, sede_id, categoria_id, prioridad_id, estado_id,
  creado_por, descripcion, equipo_afectado, fecha_registro, fecha_limite,
  fecha_resolucion, fecha_cierre, resolucion) VALUES
 ('SOL-2026-0001',1,1,1,2,3,5,'Sin conexión en el área de ventas','Switch principal',
   NOW() - INTERVAL '3 hours', NOW() + INTERVAL '5 hours', NULL, NULL, NULL),
 ('SOL-2026-0002',2,3,3,3,1,6,'Aire acondicionado no enfría en sala 2','Split sala 2',
   NOW() - INTERVAL '1 hour', NOW() + INTERVAL '23 hours', NULL, NULL, NULL),
 ('SOL-2026-0003',1,2,2,1,7,5,'Corte de energía en caja','Tablero eléctrico',
   NOW() - INTERVAL '5 days', NOW() - INTERVAL '5 days' + INTERVAL '4 hours',
   NOW() - INTERVAL '4 days 22 hours', NOW() - INTERVAL '4 days 20 hours',
   'Se reemplazó el breaker dañado y se verificó el funcionamiento.');

INSERT INTO asignaciones (solicitud_id, tecnico_id, asignado_por, motivo) VALUES
 (1,1,2,'Asignación inicial por especialidad en redes'),
 (3,2,2,'Asignación inicial por especialidad en electricidad');

INSERT INTO historial_estados (solicitud_id, estado_anterior_id, estado_nuevo_id, usuario_id, comentario) VALUES
 (1,NULL,1,5,'Solicitud registrada'),
 (1,1,2,2,'Aprobada por coordinación'),
 (1,2,3,2,'Técnico asignado'),
 (2,NULL,1,6,'Solicitud registrada'),
 (3,NULL,1,5,'Solicitud registrada'),
 (3,1,2,2,'Aprobada por coordinación'),
 (3,2,3,2,'Técnico asignado'),
 (3,3,4,4,'Inicio del servicio'),
 (3,4,6,4,'Servicio resuelto'),
 (3,6,7,2,'Cerrada con resolución documentada');

INSERT INTO notificaciones (usuario_id, solicitud_id, tipo, mensaje) VALUES
 (2,2,'REGISTRO','Nueva solicitud SOL-2026-0002 pendiente de aprobación'),
 (3,1,'ASIGNACION','Se le asignó la solicitud SOL-2026-0001'),
 (5,3,'CIERRE','Su solicitud SOL-2026-0003 fue cerrada');