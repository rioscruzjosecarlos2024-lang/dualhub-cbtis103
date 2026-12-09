CREATE DATABASE IF NOT EXISTS dualhub_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE dualhub_db;

-- 1. Tabla de Roles
CREATE TABLE IF NOT EXISTS roles (
    id_rol INT AUTO_INCREMENT PRIMARY KEY,
    nombre_rol VARCHAR(50) NOT NULL UNIQUE,
    descripcion VARCHAR(255) NOT NULL
);

-- 2. Tabla de Usuarios
CREATE TABLE IF NOT EXISTS usuarios (
    id_usuario INT AUTO_INCREMENT PRIMARY KEY,
    id_rol INT NOT NULL,
    nombre_completo VARCHAR(120) NOT NULL,
    matricula_clave VARCHAR(30) NOT NULL UNIQUE,
    correo VARCHAR(120) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    activo TINYINT(1) NOT NULL DEFAULT 1,
    fecha_registro DATE NOT NULL,
    FOREIGN KEY (id_rol) REFERENCES roles(id_rol) ON DELETE RESTRICT
);

-- 3. Tabla de Submódulos
CREATE TABLE IF NOT EXISTS submodulos (
    id_submodulo INT AUTO_INCREMENT PRIMARY KEY,
    id_docente INT NOT NULL,
    clave_materia VARCHAR(20) NOT NULL UNIQUE,
    nombre_submodulo VARCHAR(150) NOT NULL,
    semestre INT NOT NULL,
    FOREIGN KEY (id_docente) REFERENCES usuarios(id_usuario) ON DELETE CASCADE
);

-- 4. Tabla de Inscripciones (Puente Alumno - Submódulo)
CREATE TABLE IF NOT EXISTS inscripciones (
    id_inscripcion INT AUTO_INCREMENT PRIMARY KEY,
    id_alumno INT NOT NULL,
    id_submodulo INT NOT NULL,
    UNIQUE KEY unique_inscripcion (id_alumno, id_submodulo),
    FOREIGN KEY (id_alumno) REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
    FOREIGN KEY (id_submodulo) REFERENCES submodulos(id_submodulo) ON DELETE CASCADE
);

-- 5. Tabla de Actividades
CREATE TABLE IF NOT EXISTS actividades (
    id_actividad INT AUTO_INCREMENT PRIMARY KEY,
    id_submodulo INT NOT NULL,
    titulo VARCHAR(150) NOT NULL,
    instrucciones TEXT NOT NULL,
    fecha_limite DATE NOT NULL,
    FOREIGN KEY (id_submodulo) REFERENCES submodulos(id_submodulo) ON DELETE CASCADE
);

-- 6. Tabla de Entregas
CREATE TABLE IF NOT EXISTS entregas (
    id_entrega INT AUTO_INCREMENT PRIMARY KEY,
    id_actividad INT NOT NULL,
    id_alumno INT NOT NULL,
    ruta_archivo VARCHAR(255) NOT NULL,
    fecha_entrega DATE NOT NULL,
    calificacion DECIMAL(4,2) DEFAULT 0.00,
    estado ENUM('Entregado', 'Calificado', 'Con retraso') NOT NULL DEFAULT 'Entregado',
    UNIQUE KEY unique_entrega_alumno (id_actividad, id_alumno),
    FOREIGN KEY (id_actividad) REFERENCES actividades(id_actividad) ON DELETE CASCADE,
    FOREIGN KEY (id_alumno) REFERENCES usuarios(id_usuario) ON DELETE CASCADE
); 