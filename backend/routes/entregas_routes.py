from datetime import date
from flask import Blueprint, request, jsonify
from database.connection import get_db_connection
from middlewares.auth_middleware import token_required, role_required
from services.storage_service import subir_a_supabase

entregas_bp = Blueprint('entregas', __name__)
EXTENSIONES_PERMITIDAS = {'pdf', 'jpg', 'jpeg', 'png', 'docx', 'zip'}


def archivo_permitido(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in EXTENSIONES_PERMITIDAS


@entregas_bp.route('/entregas', methods=['POST'])
@token_required
@role_required([1])
def subir_entrega(current_user):
    id_alumno = current_user['id_usuario']
    id_actividad = request.form.get('id_actividad')

    if not id_actividad or 'archivo' not in request.files:
        return jsonify({'mensaje': 'Falta la actividad o el archivo adjunto'}), 400

    archivo = request.files['archivo']
    if archivo.filename == '' or not archivo_permitido(archivo.filename):
        return jsonify({'mensaje': 'Formato no válido. Usa PDF, DOCX, ZIP, JPG o PNG'}), 400

    try:
        url_archivo = subir_a_supabase(
            archivo,
            carpeta='evidencias',
            prefijo=f"act{id_actividad}_alu{id_alumno}"
        )
    except Exception as e:
        return jsonify({'mensaje': f'Error al subir archivo a Supabase: {str(e)}'}), 500

    conn = get_db_connection()
    if not conn:
        return jsonify({'mensaje': 'Error de conexión con la base de datos'}), 500

    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT fecha_limite FROM actividades WHERE id_actividad = %s", (id_actividad,))
        act = cursor.fetchone()
        if not act:
            return jsonify({'mensaje': 'Actividad no encontrada'}), 404

        hoy = date.today()
        estado = 'Con retraso' if hoy > act['fecha_limite'] else 'Entregado'

        sql = """
            INSERT INTO entregas (id_actividad, id_alumno, ruta_archivo, fecha_entrega, calificacion, estado)
            VALUES (%s, %s, %s, %s, 0.00, %s)
            ON DUPLICATE KEY UPDATE
                ruta_archivo = VALUES(ruta_archivo),
                fecha_entrega = VALUES(fecha_entrega),
                estado = VALUES(estado)
        """
        cursor.execute(sql, (id_actividad, id_alumno, url_archivo, hoy.isoformat(), estado))
        conn.commit()
        return jsonify({
            'mensaje': 'Evidencia entregada y respaldada en la nube correctamente',
            'archivo': url_archivo
        }), 201
    except Exception as e:
        conn.rollback()
        return jsonify({'mensaje': f'Error al registrar entrega: {str(e)}'}), 500
    finally:
        cursor.close()
        conn.close()