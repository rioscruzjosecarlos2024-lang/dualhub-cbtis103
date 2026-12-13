from flask import Blueprint, request, jsonify
from database.connection import get_db_connection
from middlewares.auth_middleware import token_required, role_required

docente_bp = Blueprint('docente', __name__)


@docente_bp.route('/docente/dashboard', methods=['GET'])
@token_required
@role_required([2])
def obtener_dashboard_docente(current_user):
    id_docente = current_user['id_usuario']
    conn = get_db_connection()
    if not conn:
        return jsonify({'mensaje': 'Error de conexión con la base de datos'}), 500

    try:
        cursor = conn.cursor(dictionary=True)

        cursor.execute("""
            SELECT u.id_usuario, u.nombre_completo, u.matricula_clave, u.correo,
                   u.fecha_registro, u.foto_perfil, u.especialidad_puesto
            FROM usuarios u
            WHERE u.id_usuario = %s
        """, (id_docente,))
        perfil = cursor.fetchone()
        if perfil and perfil.get('fecha_registro'):
            perfil['fecha_registro'] = perfil['fecha_registro'].isoformat()

        sql_submodulos = """
            SELECT s.id_submodulo, s.clave_materia, s.nombre_submodulo, s.semestre,
                   COUNT(DISTINCT i.id_alumno) AS total_alumnos
            FROM submodulos s
            LEFT JOIN inscripciones i ON s.id_submodulo = i.id_submodulo
            WHERE s.id_docente = %s
            GROUP BY s.id_submodulo, s.clave_materia, s.nombre_submodulo, s.semestre
        """
        cursor.execute(sql_submodulos, (id_docente,))
        submodulos = cursor.fetchall()

        sql_actividades = """
            SELECT a.id_actividad, a.id_submodulo, a.titulo, a.instrucciones, a.fecha_limite,
                   s.nombre_submodulo, s.clave_materia
            FROM actividades a
            INNER JOIN submodulos s ON a.id_submodulo = s.id_submodulo
            WHERE s.id_docente = %s
            ORDER BY a.fecha_limite DESC
        """
        cursor.execute(sql_actividades, (id_docente,))
        actividades = cursor.fetchall()
        for a in actividades:
            if a['fecha_limite']:
                a['fecha_limite'] = a['fecha_limite'].isoformat()

        sql_entregas = """
            SELECT e.id_entrega, e.id_actividad, e.ruta_archivo, e.fecha_entrega,
                   e.calificacion, e.estado,
                   u.nombre_completo AS nombre_alumno, u.correo, u.foto_perfil AS foto_alumno,
                   emp.nombre_empresa,
                   a.titulo AS titulo_actividad, s.nombre_submodulo
            FROM entregas e
            INNER JOIN actividades a ON e.id_actividad = a.id_actividad
            INNER JOIN submodulos s ON a.id_submodulo = s.id_submodulo
            INNER JOIN usuarios u ON e.id_alumno = u.id_usuario
            LEFT JOIN empresas emp ON u.id_empresa = emp.id_empresa
            WHERE s.id_docente = %s
            ORDER BY FIELD(e.estado, 'Entregado', 'Con retraso', 'Calificado'), e.fecha_entrega DESC
        """
        cursor.execute(sql_entregas, (id_docente,))
        entregas = cursor.fetchall()
        for e in entregas:
            if e['fecha_entrega']:
                e['fecha_entrega'] = e['fecha_entrega'].isoformat()
            if e['calificacion'] is not None:
                e['calificacion'] = float(e['calificacion'])

        total_alumnos = sum(s['total_alumnos'] for s in submodulos)
        por_calificar = len([e for e in entregas if e['estado'] != 'Calificado'])
        calificadas = [e['calificacion'] for e in entregas if e['estado'] == 'Calificado' and e['calificacion'] is not None]
        promedio_grupo = round(sum(calificadas) / len(calificadas), 1) if calificadas else 0.0

        return jsonify({
            'perfil': perfil,
            'kpis': {
                'submodulos_asignados': len(submodulos),
                'total_alumnos': total_alumnos,
                'por_calificar': por_calificar,
                'promedio_grupo': promedio_grupo
            },
            'submodulos': submodulos,
            'actividades': actividades,
            'entregas': entregas
        }), 200
    except Exception as e:
        return jsonify({'mensaje': f'Error al cargar panel docente: {str(e)}'}), 500
    finally:
        cursor.close()
        conn.close()


@docente_bp.route('/docente/actividades', methods=['POST'])
@token_required
@role_required([2])
def crear_actividad(current_user):
    id_docente = current_user['id_usuario']
    data = request.get_json() or {}

    id_submodulo = data.get('id_submodulo')
    titulo = (data.get('titulo') or '').strip()
    instrucciones = (data.get('instrucciones') or '').strip()
    fecha_limite = data.get('fecha_limite')

    if not id_submodulo or not titulo or not fecha_limite:
        return jsonify({'mensaje': 'Submódulo, título y fecha límite son obligatorios'}), 400

    conn = get_db_connection()
    if not conn:
        return jsonify({'mensaje': 'Error de conexión con la base de datos'}), 500

    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT id_submodulo FROM submodulos WHERE id_submodulo = %s AND id_docente = %s", (id_submodulo, id_docente))
        if not cursor.fetchone():
            return jsonify({'mensaje': 'No tienes permiso sobre este submódulo'}), 403

        sql = """
            INSERT INTO actividades (id_submodulo, titulo, instrucciones, fecha_limite)
            VALUES (%s, %s, %s, %s)
        """
        cursor.execute(sql, (id_submodulo, titulo, instrucciones, fecha_limite))
        conn.commit()
        return jsonify({'mensaje': 'Actividad publicada correctamente', 'id_actividad': cursor.lastrowid}), 201
    except Exception as e:
        conn.rollback()
        return jsonify({'mensaje': f'Error al crear actividad: {str(e)}'}), 500
    finally:
        cursor.close()
        conn.close()


@docente_bp.route('/docente/calificar/<int:id_entrega>', methods=['PUT'])
@token_required
@role_required([2])
def calificar_entrega(current_user, id_entrega):
    id_docente = current_user['id_usuario']
    data = request.get_json() or {}

    try:
        calificacion = float(data.get('calificacion'))
    except (TypeError, ValueError):
        return jsonify({'mensaje': 'Ingresa una calificación numérica válida'}), 400

    if calificacion < 0 or calificacion > 10:
        return jsonify({'mensaje': 'La calificación debe estar entre 0 y 10'}), 400

    conn = get_db_connection()
    if not conn:
        return jsonify({'mensaje': 'Error de conexión con la base de datos'}), 500

    try:
        cursor = conn.cursor(dictionary=True)
        sql_check = """
            SELECT e.id_entrega
            FROM entregas e
            INNER JOIN actividades a ON e.id_actividad = a.id_actividad
            INNER JOIN submodulos s ON a.id_submodulo = s.id_submodulo
            WHERE e.id_entrega = %s AND s.id_docente = %s
        """
        cursor.execute(sql_check, (id_entrega, id_docente))
        if not cursor.fetchone():
            return jsonify({'mensaje': 'Entrega no encontrada o sin permisos'}), 404

        cursor.execute(
            "UPDATE entregas SET calificacion = %s, estado = 'Calificado' WHERE id_entrega = %s",
            (calificacion, id_entrega)
        )
        conn.commit()
        return jsonify({'mensaje': 'Calificación guardada correctamente'}), 200
    except Exception as e:
        conn.rollback()
        return jsonify({'mensaje': f'Error al calificar entrega: {str(e)}'}), 500
    finally:
        cursor.close()
        conn.close()