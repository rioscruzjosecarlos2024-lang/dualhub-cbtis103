from flask import Blueprint, request, jsonify
from database.connection import get_db_connection
from middlewares.auth_middleware import token_required, role_required

admin_bp = Blueprint('admin', __name__)


@admin_bp.route('/admin/dashboard', methods=['GET'])
@token_required
@role_required([4])
def obtener_dashboard_admin(current_user):
    id_admin = current_user['id_usuario']
    conn = get_db_connection()
    if not conn:
        return jsonify({'mensaje': 'Error de conexión con la base de datos'}), 500

    try:
        cursor = conn.cursor(dictionary=True)

        cursor.execute("""
            SELECT id_usuario, nombre_completo, matricula_clave, correo,
                   fecha_registro, foto_perfil, especialidad_puesto
            FROM usuarios
            WHERE id_usuario = %s
        """, (id_admin,))
        perfil = cursor.fetchone()
        if perfil and perfil.get('fecha_registro'):
            perfil['fecha_registro'] = perfil['fecha_registro'].isoformat()

        cursor.execute("""
            SELECT u.id_usuario, u.nombre_completo, u.matricula_clave, u.correo,
                   u.id_rol, r.nombre_rol, u.fecha_registro, u.foto_perfil,
                   u.especialidad_puesto, u.id_empresa, e.nombre_empresa
            FROM usuarios u
            INNER JOIN roles r ON u.id_rol = r.id_rol
            LEFT JOIN empresas e ON u.id_empresa = e.id_empresa
            ORDER BY u.id_usuario DESC
        """)
        usuarios = cursor.fetchall()
        for u in usuarios:
            if u['fecha_registro']:
                u['fecha_registro'] = u['fecha_registro'].isoformat()

        cursor.execute("""
            SELECT e.id_empresa, e.nombre_empresa,
                   COUNT(DISTINCT CASE WHEN u.id_rol = 1 THEN u.id_usuario END) AS total_alumnos,
                   COUNT(DISTINCT CASE WHEN u.id_rol = 3 THEN u.id_usuario END) AS total_instructores
            FROM empresas e
            LEFT JOIN usuarios u ON e.id_empresa = u.id_empresa AND u.activo = 1
            GROUP BY e.id_empresa, e.nombre_empresa
            ORDER BY e.nombre_empresa ASC
        """)
        empresas = cursor.fetchall()

        cursor.execute("""
            SELECT s.id_submodulo, s.clave_materia, s.nombre_submodulo, s.semestre,
                   u.nombre_completo AS nombre_docente,
                   COUNT(DISTINCT i.id_alumno) AS total_inscritos
            FROM submodulos s
            INNER JOIN usuarios u ON s.id_docente = u.id_usuario
            LEFT JOIN inscripciones i ON s.id_submodulo = i.id_submodulo
            GROUP BY s.id_submodulo, s.clave_materia, s.nombre_submodulo, s.semestre, u.nombre_completo
            ORDER BY s.id_submodulo DESC
        """)
        submodulos = cursor.fetchall()

        cursor.execute("""
            SELECT i.id_inscripcion, u.nombre_completo AS nombre_alumno, s.nombre_submodulo, s.clave_materia
            FROM inscripciones i
            INNER JOIN usuarios u ON i.id_alumno = u.id_usuario
            INNER JOIN submodulos s ON i.id_submodulo = s.id_submodulo
            ORDER BY i.id_inscripcion DESC
        """)
        inscripciones = cursor.fetchall()

        return jsonify({
            'perfil': perfil,
            'kpis': {
                'total_usuarios': len(usuarios),
                'total_alumnos': len([u for u in usuarios if u['id_rol'] == 1]),
                'total_empresas': len(empresas),
                'total_submodulos': len(submodulos)
            },
            'usuarios': usuarios,
            'empresas': empresas,
            'submodulos': submodulos,
            'inscripciones': inscripciones
        }), 200
    except Exception as e:
        return jsonify({'mensaje': f'Error en panel admin: {str(e)}'}), 500
    finally:
        cursor.close()
        conn.close()


@admin_bp.route('/admin/usuarios/<int:id_usuario>/rol', methods=['PUT'])
@token_required
@role_required([4])
def cambiar_rol_usuario(current_user, id_usuario):
    data = request.get_json() or {}
    nuevo_rol = data.get('id_rol')
    if nuevo_rol not in [1, 2, 3, 4]:
        return jsonify({'mensaje': 'Rol no válido'}), 400

    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute("UPDATE usuarios SET id_rol = %s WHERE id_usuario = %s", (nuevo_rol, id_usuario))
        conn.commit()
        return jsonify({'mensaje': 'Rol actualizado correctamente'}), 200
    except Exception as e:
        conn.rollback()
        return jsonify({'mensaje': str(e)}), 500
    finally:
        cursor.close()
        conn.close()


@admin_bp.route('/admin/usuarios/<int:id_usuario>/empresa', methods=['PUT'])
@token_required
@role_required([4])
def asignar_empresa_usuario(current_user, id_usuario):
    data = request.get_json() or {}
    id_empresa = data.get('id_empresa')
    if id_empresa == '' or id_empresa is None:
        id_empresa = None

    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute("UPDATE usuarios SET id_empresa = %s WHERE id_usuario = %s", (id_empresa, id_usuario))
        conn.commit()
        return jsonify({'mensaje': 'Empresa asignada correctamente'}), 200
    except Exception as e:
        conn.rollback()
        return jsonify({'mensaje': f'Error al asignar empresa: {str(e)}'}), 500
    finally:
        cursor.close()
        conn.close()


@admin_bp.route('/admin/empresas', methods=['POST'])
@token_required
@role_required([4])
def crear_empresa(current_user):
    data = request.get_json() or {}
    nombre_empresa = (data.get('nombre_empresa') or '').strip().upper()

    if not nombre_empresa:
        return jsonify({'mensaje': 'El nombre de la empresa es obligatorio'}), 400

    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute("INSERT INTO empresas (nombre_empresa) VALUES (%s)", (nombre_empresa,))
        conn.commit()
        return jsonify({'mensaje': f'Empresa "{nombre_empresa}" agregada correctamente'}), 201
    except Exception as e:
        conn.rollback()
        return jsonify({'mensaje': 'Esa empresa ya existe o hubo un error al registrarla'}), 400
    finally:
        cursor.close()
        conn.close()


@admin_bp.route('/admin/submodulos', methods=['POST'])
@token_required
@role_required([4])
def crear_submodulo(current_user):
    data = request.get_json() or {}
    clave = (data.get('clave_materia') or '').strip()
    nombre = (data.get('nombre_submodulo') or '').strip()
    semestre = data.get('semestre')
    id_docente = data.get('id_docente')

    if not clave or not nombre or not semestre or not id_docente:
        return jsonify({'mensaje': 'Todos los campos del submódulo son obligatorios'}), 400

    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            "INSERT INTO submodulos (clave_materia, nombre_submodulo, semestre, id_docente) VALUES (%s, %s, %s, %s)",
            (clave, nombre, semestre, id_docente)
        )
        conn.commit()
        return jsonify({'mensaje': 'Submódulo creado correctamente'}), 201
    except Exception as e:
        conn.rollback()
        return jsonify({'mensaje': f'Error al crear submódulo: {str(e)}'}), 500
    finally:
        cursor.close()
        conn.close()


@admin_bp.route('/admin/inscripciones', methods=['POST'])
@token_required
@role_required([4])
def inscribir_alumno(current_user):
    data = request.get_json() or {}
    id_alumno = data.get('id_alumno')
    id_submodulo = data.get('id_submodulo')

    if not id_alumno or not id_submodulo:
        return jsonify({'mensaje': 'Selecciona alumno y submódulo'}), 400

    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(
            "INSERT INTO inscripciones (id_alumno, id_submodulo) VALUES (%s, %s)",
            (id_alumno, id_submodulo)
        )
        conn.commit()
        return jsonify({'mensaje': 'Alumno inscrito correctamente'}), 201
    except Exception as e:
        conn.rollback()
        return jsonify({'mensaje': 'El alumno ya está inscrito en este submódulo o hubo un error'}), 400
    finally:
        cursor.close()
        conn.close()