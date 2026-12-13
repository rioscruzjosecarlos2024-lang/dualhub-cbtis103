import os
import datetime
import bcrypt
from dotenv import load_dotenv

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(BASE_DIR, '.env'))

from config import Config
from database.connection import get_db_connection

EMPRESAS_OFICIALES = [
    (1, 'VW TAMPICO'),
    (2, 'CMIC'),
    (3, 'PATHOGEN'),
    (4, 'LAB. ÁLVAREZ'),
    (5, 'LODA'),
    (6, 'URBAN')
]

def ejecutar_migracion():
    print("Conectando a TiDB Cloud para actualizar esquema v2 con las 6 empresas...")
    conn = get_db_connection()
    if not conn:
        print("Error: No se pudo conectar a TiDB Cloud.")
        return

    try:
        cursor = conn.cursor(dictionary=True)

        # 1. Crear tabla de Empresas Receptoras (solo nombre)
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS empresas (
                id_empresa INT AUTO_INCREMENT PRIMARY KEY,
                nombre_empresa VARCHAR(150) NOT NULL UNIQUE
            )
        """)

        # Limpiar columnas extra si existían
        cursor.execute("SHOW COLUMNS FROM empresas")
        cols_emp = [col['Field'] for col in cursor.fetchall()]
        for col_extra in ['sector', 'direccion', 'horario']:
            if col_extra in cols_emp:
                cursor.execute(f"ALTER TABLE empresas DROP COLUMN {col_extra}")

        # Cargar las 6 empresas oficiales
        for id_emp, nombre in EMPRESAS_OFICIALES:
            cursor.execute("""
                INSERT INTO empresas (id_empresa, nombre_empresa)
                VALUES (%s, %s)
                ON DUPLICATE KEY UPDATE
                    nombre_empresa = VALUES(nombre_empresa)
            """, (id_emp, nombre))
        print("-> Las 6 empresas oficiales (VW TAMPICO, CMIC, PATHOGEN, LAB. ÁLVAREZ, LODA, URBAN) han sido cargadas.")

        # 2. Agregar columnas nuevas a usuarios si no existen
        cursor.execute("SHOW COLUMNS FROM usuarios")
        columnas = [col['Field'] for col in cursor.fetchall()]

        if 'foto_perfil' not in columnas:
            cursor.execute("ALTER TABLE usuarios ADD COLUMN foto_perfil TEXT NULL")
            print("-> Columna 'foto_perfil' agregada a usuarios.")

        if 'especialidad_puesto' not in columnas:
            cursor.execute("ALTER TABLE usuarios ADD COLUMN especialidad_puesto VARCHAR(120) DEFAULT 'Formación Dual CBTis 103'")
            print("-> Columna 'especialidad_puesto' agregada a usuarios.")

        if 'id_empresa' not in columnas:
            cursor.execute("ALTER TABLE usuarios ADD COLUMN id_empresa INT NULL")
            print("-> Columna 'id_empresa' agregada a usuarios.")

        # 3. Recrear tabla de Evaluaciones Prácticas de Empresa con estructura v2
        cursor.execute("DROP TABLE IF EXISTS evaluaciones_empresa")
        cursor.execute("""
            CREATE TABLE evaluaciones_empresa (
                id_evaluacion INT AUTO_INCREMENT PRIMARY KEY,
                id_alumno INT NOT NULL,
                id_empresa INT NOT NULL,
                semana_periodo VARCHAR(80) NOT NULL,
                calificacion DECIMAL(4,2) NOT NULL,
                observaciones TEXT NOT NULL,
                fecha_registro DATE NOT NULL,
                FOREIGN KEY (id_alumno) REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
                FOREIGN KEY (id_empresa) REFERENCES empresas(id_empresa) ON DELETE CASCADE
            )
        """)
        print("-> Tabla 'evaluaciones_empresa' actualizada.")

        # 4. Reparar/asegurar cuenta de Administrador y vincular cuentas prueba
        fecha_hoy = datetime.date.today().isoformat()
        
        cursor.execute("DELETE FROM usuarios WHERE matricula_clave = 'ADM-103-001' AND correo != 'admin.dual@cbtis103.edu.mx'")
        
        pass_admin = bcrypt.hashpw('Admin103*'.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')
        cursor.execute("""
            INSERT INTO usuarios (id_rol, nombre_completo, matricula_clave, correo, password_hash, activo, fecha_registro, especialidad_puesto)
            VALUES (4, 'Coordinación Dual CBTis 103', 'ADM-103-001', 'admin.dual@cbtis103.edu.mx', %s, 1, %s, 'Coordinación Académica Dual')
            ON DUPLICATE KEY UPDATE
                id_rol = 4,
                nombre_completo = 'Coordinación Dual CBTis 103',
                password_hash = VALUES(password_hash),
                activo = 1,
                especialidad_puesto = 'Coordinación Académica Dual'
        """, (pass_admin, fecha_hoy))

        # Vincular instructor empresa y alumno prueba a VW TAMPICO (id_empresa = 1)
        cursor.execute("""
            UPDATE usuarios 
            SET id_empresa = 1, especialidad_puesto = 'Instructor Empresarial'
            WHERE correo = 'empresa.dual@cbtis103.edu.mx'
        """)
        cursor.execute("""
            UPDATE usuarios 
            SET id_empresa = 1, especialidad_puesto = 'Alumno en Formación Dual'
            WHERE correo = 'alumno.dual@cbtis103.edu.mx'
        """)
        cursor.execute("""
            UPDATE usuarios 
            SET especialidad_puesto = 'Docente Tutor · Área Profesional'
            WHERE correo = 'docente.dual@cbtis103.edu.mx'
        """)

        conn.commit()
        print("\n¡Migración v2 completada con éxito!")
    except Exception as e:
        conn.rollback()
        print(f"Error durante la migración: {e}")
    finally:
        cursor.close()
        conn.close()

if __name__ == '__main__':
    ejecutar_migracion()