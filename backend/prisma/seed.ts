import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Iniciando seed de datos maestros...');

  // ============================================
  // ROLES
  // ============================================
  console.log('📋 Creando roles...');
  const roles = [
    { nombre: 'admin', descripcion: 'Administrador del sistema' },
    { nombre: 'coordinador', descripcion: 'Coordinador de área/equipo' },
    { nombre: 'tecnico', descripcion: 'Técnico de campo' },
    { nombre: 'cliente', descripcion: 'Cliente final' },
  ];

  for (const rol of roles) {
    await prisma.roles.upsert({
      where: { nombre: rol.nombre },
      update: {},
      create: rol,
    });
  }
  console.log('✅ Roles creados');

  // ============================================
  // ESTADOS (ordenados por flujo lógico)
  // ============================================
  console.log('📋 Creando estados...');
  const estados = [
    { nombre: 'Pendiente', descripcion: 'Solicitud recibida, pendiente de asignación', es_final: false },
    { nombre: 'Asignado', descripcion: 'Solicitud asignada a técnico', es_final: false },
    { nombre: 'En Proceso', descripcion: 'Técnico trabajando en la solicitud', es_final: false },
    { nombre: 'En Espera', descripcion: 'Esperando repuestos/aprobación/cliente', es_final: false },
    { nombre: 'Resuelto', descripcion: 'Problema solucionado, pendiente validación', es_final: false },
    { nombre: 'Cerrado', descripcion: 'Solicitud completada y validada', es_final: true },
    { nombre: 'Cancelado', descripcion: 'Solicitud cancelada por cliente/admin', es_final: true },
  ];

  for (const estado of estados) {
    await prisma.estados.upsert({
      where: { nombre: estado.nombre },
      update: { descripcion: estado.descripcion, es_final: estado.es_final },
      create: estado,
    });
  }
  console.log('✅ Estados creados');

  // ============================================
  // PRIORIDADES (orden = urgencia, menor = más urgente)
  // ============================================
  console.log('📋 Creando prioridades...');
  // Usar upsert por ID para evitar conflictos de FK y unique constraint
  const prioridades = [
    { id: 1, nombre: 'Crítica', plazo_horas: 2, orden: 1 },
    { id: 2, nombre: 'Alta', plazo_horas: 4, orden: 2 },
    { id: 3, nombre: 'Media', plazo_horas: 8, orden: 3 },
    { id: 4, nombre: 'Baja', plazo_horas: 24, orden: 4 },
    { id: 5, nombre: 'Programada', plazo_horas: 72, orden: 5 },
  ];

  for (const prioridad of prioridades) {
    await prisma.prioridades.upsert({
      where: { id: prioridad.id },
      update: { nombre: prioridad.nombre, plazo_horas: prioridad.plazo_horas, orden: prioridad.orden },
      create: prioridad,
    });
  }
  console.log('✅ Prioridades creadas');

  // ============================================
  // ESPECIALIDADES
  // ============================================
  console.log('📋 Creando especialidades...');
  const especialidades = [
    { nombre: 'Redes', descripcion: 'Cableado estructurado, switching, routing, wireless' },
    { nombre: 'Servidores', descripcion: 'Hardware, virtualización, storage, backup' },
    { nombre: 'Seguridad', descripcion: 'Firewall, VPN, endpoint protection, SIEM' },
    { nombre: 'Cloud', descripcion: 'AWS, Azure, GCP, contenedores, serverless' },
    { nombre: 'Databases', descripcion: 'SQL, NoSQL, tuning, replicación, HA' },
    { nombre: 'Aplicaciones', descripcion: 'Desarrollo, APIs, microservicios, DevOps' },
    { nombre: 'Soporte Usuario', descripcion: 'Helpdesk, endpoints, Office 365, impresoras' },
    { nombre: 'Telecomunicaciones', descripcion: 'VoIP, telefonía, enlaces dedicados, fibra' },
  ];

  for (const esp of especialidades) {
    await prisma.especialidades.upsert({
      where: { nombre: esp.nombre },
      update: {},
      create: esp,
    });
  }
  console.log('✅ Especialidades creadas');

  // ============================================
  // CATEGORÍAS DE SERVICIO (por especialidad)
  // ============================================
  console.log('📋 Creando categorías de servicio...');
  const espRedes = await prisma.especialidades.findUnique({ where: { nombre: 'Redes' } });
  const espServidores = await prisma.especialidades.findUnique({ where: { nombre: 'Servidores' } });
  const espSeguridad = await prisma.especialidades.findUnique({ where: { nombre: 'Seguridad' } });
  const espCloud = await prisma.especialidades.findUnique({ where: { nombre: 'Cloud' } });
  const espDB = await prisma.especialidades.findUnique({ where: { nombre: 'Databases' } });
  const espApps = await prisma.especialidades.findUnique({ where: { nombre: 'Aplicaciones' } });
  const espSoporte = await prisma.especialidades.findUnique({ where: { nombre: 'Soporte Usuario' } });
  const espTelecom = await prisma.especialidades.findUnique({ where: { nombre: 'Telecomunicaciones' } });

  const categorias = [
    // Redes
    { nombre: 'Instalación Cableado', descripcion: 'Cableado estructurado CAT6/CAT6a/Fibra', especialidad_id: espRedes!.id },
    { nombre: 'Configuración Switching', descripcion: 'VLANs, trunking, stacking, PoE', especialidad_id: espRedes!.id },
    { nombre: 'Configuración Routing', descripcion: 'OSPF, BGP, static routes, policy routing', especialidad_id: espRedes!.id },
    { nombre: 'Wireless Enterprise', descripcion: 'Site survey, APs, controllers, roaming', especialidad_id: espRedes!.id },
    { nombre: 'Monitoreo Red', descripcion: 'SNMP, NetFlow, alertas, dashboards', especialidad_id: espRedes!.id },

    // Servidores
    { nombre: 'Rack & Stack', descripcion: 'Montaje físico, cableado, PDU, KVM', especialidad_id: espServidores!.id },
    { nombre: 'Virtualización', descripcion: 'VMware, Hyper-V, Proxmox, clusters', especialidad_id: espServidores!.id },
    { nombre: 'Storage & Backup', descripcion: 'SAN, NAS, Veeam, CommVault, replicación', especialidad_id: espServidores!.id },
    { nombre: 'Alta Disponibilidad', descripcion: 'Clustering, failover, load balancing', especialidad_id: espServidores!.id },

    // Seguridad
    { nombre: 'Firewall & UTM', descripcion: 'Fortinet, Palo Alto, Check Point, reglas', especialidad_id: espSeguridad!.id },
    { nombre: 'VPN & Acceso Remoto', descripcion: 'SSL VPN, IPsec, Zero Trust, MFA', especialidad_id: espSeguridad!.id },
    { nombre: 'Endpoint Protection', descripcion: 'EDR, XDR, antivirus, patch management', especialidad_id: espSeguridad!.id },
    { nombre: 'Auditoría & Compliance', descripcion: 'PCI-DSS, ISO 27001, vulnerabilidades', especialidad_id: espSeguridad!.id },

    // Cloud
    { nombre: 'Migración Cloud', descripcion: 'Lift & shift, refactor, hybrid cloud', especialidad_id: espCloud!.id },
    { nombre: 'Kubernetes & Contenedores', descripcion: 'EKS, AKS, GKE, Helm, Operators', especialidad_id: espCloud!.id },
    { nombre: 'Serverless & Funciones', descripcion: 'Lambda, Cloud Functions, API Gateway', especialidad_id: espCloud!.id },
    { nombre: 'Infraestructura como Código', descripcion: 'Terraform, CloudFormation, Pulumi', especialidad_id: espCloud!.id },

    // Databases
    { nombre: 'Administración SQL', descripcion: 'PostgreSQL, MySQL, SQL Server, Oracle', especialidad_id: espDB!.id },
    { nombre: 'NoSQL & Big Data', descripcion: 'MongoDB, Redis, Cassandra, Elasticsearch', especialidad_id: espDB!.id },
    { nombre: 'Performance Tuning', descripcion: 'Índices, query plans, particionado', especialidad_id: espDB!.id },
    { nombre: 'Replicación & HA', descripcion: 'Streaming, logical, Patroni, AlwaysOn', especialidad_id: espDB!.id },

    // Aplicaciones
    { nombre: 'Desarrollo Backend', descripcion: 'Node.js, Python, Java, Go, .NET', especialidad_id: espApps!.id },
    { nombre: 'APIs & Microservicios', descripcion: 'REST, GraphQL, gRPC, service mesh', especialidad_id: espApps!.id },
    { nombre: 'CI/CD & DevOps', descripcion: 'GitLab, Jenkins, ArgoCD, GitOps', especialidad_id: espApps!.id },
    { nombre: 'Modernización Legacy', descripcion: 'Refactoring, strangler fig, cloud-native', especialidad_id: espApps!.id },

    // Soporte Usuario
    { nombre: 'Helpdesk Nivel 1', descripcion: 'Tickets, password reset, onboarding', especialidad_id: espSoporte!.id },
    { nombre: 'Endpoint Management', descripcion: 'Intune, SCCM, imaging, políticas', especialidad_id: espSoporte!.id },
    { nombre: 'Office 365 & Colaboración', descripcion: 'Exchange, Teams, SharePoint, OneDrive', especialidad_id: espSoporte!.id },
    { nombre: 'Impresión & Periféricos', descripcion: 'Plotters, scanners, drivers, colas', especialidad_id: espSoporte!.id },

    // Telecomunicaciones
    { nombre: 'VoIP & Centralitas', descripcion: 'Asterisk, 3CX, FreePBX, SIP trunking', especialidad_id: espTelecom!.id },
    { nombre: 'Enlaces Dedicados', descripcion: 'MPLS, MetroE, Internet dedicado, SLA', especialidad_id: espTelecom!.id },
    { nombre: 'Fibra Óptica', descripcion: 'Fusión, OTDR, certificaciones, GPON', especialidad_id: espTelecom!.id },
  ];

  for (const cat of categorias) {
    await prisma.categorias_servicio.upsert({
      where: { nombre: cat.nombre },
      update: { descripcion: cat.descripcion, especialidad_id: cat.especialidad_id },
      create: cat,
    });
  }
  console.log('✅ Categorías de servicio creadas');

  // ============================================
  // PARÁMETROS OPERATIVOS
  // ============================================
  console.log('📋 Creando parámetros operativos...');
  const parametros = [
    { clave: 'MAX_ADJUNTOS_MB', valor: '10', descripcion: 'Tamaño máximo de archivos adjuntos en MB' },
    { clave: 'MAX_ADJUNTOS_POR_SOLICITUD', valor: '5', descripcion: 'Cantidad máxima de adjuntos por solicitud' },
    { clave: 'TIPOS_ADJUNTOS_PERMITIDOS', valor: 'pdf,doc,docx,xls,xlsx,png,jpg,jpeg,txt', descripcion: 'Extensiones permitidas para adjuntos' },
    { clave: 'SLA_CRITICA_HORAS', valor: '2', descripcion: 'SLA en horas para prioridad Crítica' },
    { clave: 'SLA_ALTA_HORAS', valor: '4', descripcion: 'SLA en horas para prioridad Alta' },
    { clave: 'SLA_MEDIA_HORAS', valor: '8', descripcion: 'SLA en horas para prioridad Media' },
    { clave: 'SLA_BAJA_HORAS', valor: '24', descripcion: 'SLA en horas para prioridad Baja' },
    { clave: 'SLA_PROGRAMADA_HORAS', valor: '72', descripcion: 'SLA en horas para prioridad Programada' },
    { clave: 'CARGA_MAXIMA_TECNICO', valor: '5', descripcion: 'Solicitudes activas máximas por técnico' },
    { clave: 'NOTIFICACION_EMAIL_ENABLED', valor: 'true', descripcion: 'Habilitar notificaciones por email' },
    { clave: 'NOTIFICACION_PUSH_ENABLED', valor: 'false', descripcion: 'Habilitar notificaciones push (futuro)' },
    { clave: 'DIAS_EXPIRACION_TOKEN_RESET', valor: '2', descripcion: 'Días de validez del token de recuperación' },
    { clave: 'PASSWORD_MIN_LENGTH', valor: '8', descripcion: 'Longitud mínima de contraseña' },
    { clave: 'SESSION_TIMEOUT_MINUTES', valor: '60', descripcion: 'Timeout de sesión en minutos' },
    { clave: 'EMPRESA_NOMBRE', valor: 'ServiGest', descripcion: 'Nombre de la empresa para branding' },
    { clave: 'EMPRESA_RUC', valor: '0999999999001', descripcion: 'RUC de la empresa' },
    { clave: 'EMPRESA_CIUDAD', valor: 'Guayaquil', descripcion: 'Ciudad sede principal' },
    { clave: 'EMPRESA_TELEFONO', valor: '+593-4-1234567', descripcion: 'Teléfono de contacto' },
    { clave: 'EMPRESA_EMAIL', valor: 'soporte@servigest.ec', descripcion: 'Email de soporte' },
  ];

  for (const param of parametros) {
    await prisma.parametros_operativos.upsert({
      where: { clave: param.clave },
      update: { valor: param.valor, descripcion: param.descripcion },
      create: param,
    });
  }
  console.log('✅ Parámetros operativos creados');

  // ============================================
  // USUARIO ADMIN POR DEFECTO
  // ============================================
  console.log('📋 Creando usuario admin por defecto...');
  const adminRole = await prisma.roles.findUnique({ where: { nombre: 'admin' } });
  const passwordHash = await bcrypt.hash('Admin123!', 12);

  await prisma.usuarios.upsert({
    where: { email: 'admin@servigest.ec' },
    update: {},
    create: {
      nombre: 'Administrador',
      apellido: 'Sistema',
      email: 'admin@servigest.ec',
      password_hash: passwordHash,
      rol_id: adminRole!.id,
      activo: true,
    },
  });
  console.log('✅ Usuario admin creado (admin@servigest.ec / Admin123!)');

  console.log('\n🎉 Seed completado exitosamente!');
  console.log('📊 Resumen:');
  console.log(`   - Roles: ${roles.length}`);
  console.log(`   - Estados: ${estados.length}`);
  console.log(`   - Prioridades: ${prioridades.length}`);
  console.log(`   - Especialidades: ${especialidades.length}`);
  console.log(`   - Categorías: ${categorias.length}`);
  console.log(`   - Parámetros: ${parametros.length}`);
  console.log(`   - Usuario admin: 1`);
}

main()
  .catch((e) => {
    console.error('❌ Error en seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });