import os
import datetime
import bcrypt
from dotenv import load_dotenv

# Cargar el .env ubicado en la carpeta backend antes de importar Config
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(BASE_DIR, '.env'))

from config import Config
from database.connection import get_db_connection

ROLES_BASE = [
    (1, 'Alumno', 'Estudiante inscrito en el Modelo de Educación Dual'),
    (2, 'Docente', 'Docente Tutor del plantel CBTis 103'),
    (3, 'Empresa', 'Instructor o tutor asignado por la empresa receptora'),
    (4, 'Administrador', 'Coordinador institucional del Sistema Dual')
]

CUENTAS_PRUEBA = [
    (4, 'Coordinación Dual CBTis 103', 'ADM-103-001', 'admin.dual@cbtis103.edu.mx', 'Admin103*'),
    (2, 'Ing. Roberto Carlos Méndez', 'DOC-103-001', 'docente.dual@cbtis103.edu.mx', 'Docente103*'),
    (3, 'Lic. Mariana Soto (VW Tampico)', 'EMP-103-001', 'empresa.dual@cbtis103.edu.mx', 'Empresa103*'),
    (1, 'José Carlos Ríos Cruz', '23328051030001', 'alumno.dual@cbtis103.edu.mx', 'Alumno103*')
]

def cargar_datos_oficiales():
    print(f"Conectando a TiDB en {Config.DB_HOST}:{Config.DB_PORT} (SSL={Config.DB_SSL})...")
    conn = get_db_connection()
    if not conn:
        print("Error: No se pudo establecer conexión con TiDB. Revisa los datos de tu archivo backend/.env.")
        return

    try:
        cursor = conn.cursor()
        fecha_hoy = datetime.date.today().isoformat()

        for id_rol, nombre_rol, desc in ROLES_BASE:
            cursor.execute(
                "INSERT IGNORE INTO roles (id_rol, nombre_rol, descripcion) VALUES (%s, %s, %s)",
                (id_rol, nombre_rol, desc)
            )

        for id_rol, nombre, matricula, correo, plain_pass in CUENTAS_PRUEBA:
            pw_hash = bcrypt.hashpw(plain_pass.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')
            sql = """
                INSERT INTO usuarios (id_rol, nombre_completo, matricula_clave, correo, password_hash, activo, fecha_registro)
                VALUES (%s, %s, %s, %s, %s, 1, %s)
                ON DUPLICATE KEY UPDATE
                    id_rol = VALUES(id_rol),
                    nombre_completo = VALUES(nombre_completo),
                    password_hash = VALUES(password_hash),
                    activo = 1
            """
            cursor.execute(sql, (id_rol, nombre, matricula, correo, pw_hash, fecha_hoy))

        conn.commit()
        print("Cuentas oficiales de prueba cargadas correctamente en TiDB.")
    except Exception as e:
        conn.rollback()
        print(f"Error al insertar en TiDB: {e}")
    finally:
        cursor.close()
        conn.close()

if __name__ == '__main__':
    cargar_datos_oficiales()