-- 03_verificacion.sql : comprueba que el esquema y los datos de prueba quedaron cargados
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public' ORDER BY table_name;

SELECT 'roles' AS tabla, COUNT(*) FROM roles
UNION ALL SELECT 'usuarios', COUNT(*) FROM usuarios
UNION ALL SELECT 'clientes', COUNT(*) FROM clientes
UNION ALL SELECT 'tecnicos', COUNT(*) FROM tecnicos
UNION ALL SELECT 'solicitudes', COUNT(*) FROM solicitudes
UNION ALL SELECT 'asignaciones', COUNT(*) FROM asignaciones
UNION ALL SELECT 'historial_estados', COUNT(*) FROM historial_estados
UNION ALL SELECT 'notificaciones', COUNT(*) FROM notificaciones;

-- El historial es inalterable: esta sentencia debe fallar con
-- "El historial de estados es inalterable".
-- UPDATE historial_estados SET comentario = 'x' WHERE id = 1;
