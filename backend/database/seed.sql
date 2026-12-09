USE dualhub_db;

-- Roles oficiales
INSERT IGNORE INTO roles (id_rol, nombre_rol, descripcion) VALUES
(1, 'Alumno DUAL', 'Estudiante inscrito en el modelo dual con acceso a submódulos y entrega de evidencias.'),
(2, 'Docente / Tutor', 'Profesor del CBTis 103 encargado de gestionar asignaturas, actividades y calificaciones.'),
(3, 'Instructor Empresa', 'Tutor empresarial encargado de dar seguimiento al desempeño práctico del estudiante.'),
(4, 'Administrador', 'Personal de vinculación con control global de usuarios, roles e inscripciones.');

-- Usuarios de prueba (Contraseña para todos: 123456)
INSERT IGNORE INTO usuarios (id_usuario, id_rol, nombre_completo, matricula_clave, correo, password_hash, activo, fecha_registro) VALUES
(1, 4, 'Lic. Roberto Sánchez Vega', 'ADM-103-001', 'admin@cbtis103.edu.mx', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj4J/HS.iK8.', 1, '2026-08-15'),
(2, 2, 'Ing. Marina Rivas Alonso', 'DOC-103-089', 'marina.rivas@cbtis103.edu.mx', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj4J/HS.iK8.', 1, '2026-08-20'),
(3, 1, 'Carlos Eduardo Mendoza Ruiz', '23328051030142', 'carlos.mendoza@cbtis103.edu.mx', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj4J/HS.iK8.', 1, '2026-08-24'),
(4, 1, 'Valeria Sofía Morales Castillo', '23328051030218', 'valeria.morales@cbtis103.edu.mx', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj4J/HS.iK8.', 1, '2026-08-25'),
(5, 3, 'Ing. Héctor Domínguez Peña', 'EMP-ALT-012', 'hector.empresa@industria.com', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj4J/HS.iK8.', 1, '2026-08-26');

-- Submódulos
INSERT IGNORE INTO submodulos (id_submodulo, id_docente, clave_materia, nombre_submodulo, semestre) VALUES
(1, 2, 'SUB-501', 'Construye bases de datos para aplicaciones web', 5),
(2, 2, 'SUB-502', 'Desarrolla aplicaciones web con conexión a bases de datos', 5);

-- Inscripciones
INSERT IGNORE INTO inscripciones (id_inscripcion, id_alumno, id_submodulo) VALUES
(1, 3, 1),
(2, 3, 2),
(3, 4, 1);

-- Actividades
INSERT IGNORE INTO actividades (id_actividad, id_submodulo, titulo, instrucciones, fecha_limite) VALUES
(1, 1, 'Diseño del Modelo Entidad-Relación', 'Elaborar el diagrama DER en MySQL con al menos 6 tablas normalizadas y claves foráneas.', '2026-12-10'),
(2, 2, 'Reporte Semanal de Prácticas en Empresa', 'Documentar en formato PDF las actividades técnicas realizadas en el puesto de aprendizaje.', '2026-12-15');