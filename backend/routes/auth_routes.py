import os
import datetime
import bcrypt
import jwt
from flask import Blueprint, request, jsonify
from config import Config
from database.connection import get_db_connection

auth_bp = Blueprint('auth', __name__)


@auth_bp.route('/register', methods=['POST'])
def register():
    data = request.get_json() or {}

    nombre_completo = (data.get('nombre_completo') or '').strip()
    matricula_clave = (data.get('matricula_clave') or '').strip()
    correo = (data.get('correo') or '').strip().lower()
    password = data.get('password') or ''
    codigo_acceso = (data.get('codigo_acceso') or '').strip()

    try:
        id_rol = int(data.get('id_rol', 1))
    except (TypeError, ValueError):
        id_rol = 1

    if not nombre_completo or not correo or not password:
        return jsonify({'mensaje': 'Nombre, correo y contraseña son obligatorios.'}), 400

    if len(password) < 6:
        return jsonify({'mensaje': 'La contraseña debe tener al menos 6 caracteres.'}), 400

    # Bloquear autorregistro como Administrador
    if id_rol == 4:
        return jsonify({'mensaje': 'El registro como Administrador está restringido al personal autorizado.'}), 403

    if id_rol not in [1, 2, 3]:
        return jsonify({'mensaje': 'Tipo de cuenta no válido.'}), 400

    # Validar clave institucional para Docente (2) y Empresa (3)
    if id_rol == 2:
        clave_docente = os.getenv('CLAVE_DOCENTE', 'DOCENTE-103')
        if codigo_acceso != clave_docente:
            return jsonify({'mensaje': 'Clave de autorización docente incorrecta.'}), 403

    if id_rol == 3:
        clave_empresa = os.getenv('CLAVE_EMPRESA', 'EMPRESA-103')
        if codigo_acceso != clave_empresa:
            return jsonify({'mensaje': 'Clave de convenio empresarial incorrecta.'}), 403

    conn = get_db_connection()
    if not conn:
        return jsonify({'mensaje': 'Error de conexión con la base de datos.'}), 500

    try:
        cursor = conn.cursor(dictionary=True)

        # Verificar si el correo ya existe
        cursor.execute("SELECT id_usuario FROM usuarios WHERE correo = %s", (correo,))
        if cursor.fetchone():
            return jsonify({'mensaje': 'Este correo electrónico ya está registrado.'}), 409

        password_hash = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')
        fecha_hoy = datetime.date.today().isoformat()

        if not matricula_clave:
            prefijos = {1: 'ALU', 2: 'DOC', 3: 'EMP'}
            matricula_clave = f"{prefijos[id_rol]}-{datetime.datetime.now().strftime('%y%m%d%H%M')}"

        sql = """
            INSERT INTO usuarios (id_rol, nombre_completo, matricula_clave, correo, password_hash, activo, fecha_registro)
            VALUES (%s, %s, %s, %s, %s, 1, %s)
        """
        cursor.execute(sql, (id_rol, nombre_completo, matricula_clave, correo, password_hash, fecha_hoy))
        conn.commit()

        return jsonify({
            'mensaje': 'Cuenta creada exitosamente. Ya puedes iniciar sesión.',
            'id_usuario': cursor.lastrowid
        }), 201
    except Exception as e:
        conn.rollback()
        return jsonify({'mensaje': f'Error al registrar usuario: {str(e)}'}), 500
    finally:
        cursor.close()
        conn.close()


@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.get_json() or {}
    correo = (data.get('correo') or '').strip().lower()
    password = data.get('password') or ''

    if not correo or not password:
        return jsonify({'mensaje': 'Ingresa tu correo y contraseña.'}), 400

    conn = get_db_connection()
    if not conn:
        return jsonify({'mensaje': 'Error de conexión con la base de datos.'}), 500

    try:
        cursor = conn.cursor(dictionary=True)
        sql = """
            SELECT u.id_usuario, u.id_rol, u.nombre_completo, u.matricula_clave,
                   u.correo, u.password_hash, u.activo, r.nombre_rol
            FROM usuarios u
            INNER JOIN roles r ON u.id_rol = r.id_rol
            WHERE u.correo = %s
        """
        cursor.execute(sql, (correo,))
        user = cursor.fetchone()

        if not user or not user['activo']:
            return jsonify({'mensaje': 'Correo o contraseña incorrectos'}), 401

        stored_hash = user['password_hash'].encode('utf-8')
        if not bcrypt.checkpw(password.encode('utf-8'), stored_hash):
            return jsonify({'mensaje': 'Correo o contraseña incorrectos'}), 401

        payload = {
            'id_usuario': user['id_usuario'],
            'id_rol': user['id_rol'],
            'correo': user['correo'],
            'exp': datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=12)
        }
        token = jwt.encode(payload, Config.JWT_SECRET_KEY, algorithm='HS256')

        return jsonify({
            'mensaje': 'Inicio de sesión exitoso',
            'token': token,
            'usuario': {
                'id_usuario': user['id_usuario'],
                'id_rol': user['id_rol'],
                'nombre_rol': user['nombre_rol'],
                'nombre_completo': user['nombre_completo'],
                'matricula_clave': user['matricula_clave'],
                'correo': user['correo']
            }
        }), 200
    except Exception as e:
        return jsonify({'mensaje': f'Error en el servidor: {str(e)}'}), 500
    finally:
        cursor.close()
        conn.close()