from functools import wraps
from flask import request, jsonify
import jwt
from config import Config

def token_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        token = None
        auth_header = request.headers.get('Authorization', '')

        if auth_header.startswith('Bearer '):
            token = auth_header.split(' ')[1]

        if not token:
            return jsonify({'mensaje': 'Token de acceso requerido'}), 401

        try:
            datos = jwt.decode(token, Config.JWT_SECRET_KEY, algorithms=['HS256'])
            current_user = {
                'id_usuario': datos['id_usuario'],
                'id_rol': datos['id_rol']
            }
        except jwt.ExpiredSignatureError:
            return jsonify({'mensaje': 'Tu sesión ha expirado. Inicia sesión nuevamente.'}), 401
        except jwt.InvalidTokenError:
            return jsonify({'mensaje': 'Token inválido.'}), 401

        return f(current_user, *args, **kwargs)
    return decorated

def role_required(roles_permitidos):
    def decorator(f):
        @wraps(f)
        def decorated(current_user, *args, **kwargs):
            if current_user['id_rol'] not in roles_permitidos:
                return jsonify({'mensaje': 'No tienes permisos para acceder a este recurso.'}), 403
            return f(current_user, *args, **kwargs)
        return decorated
    return decorator