import mysql.connector
from mysql.connector import Error
from config import Config

def get_db_connection():
    try:
        conn_params = {
            'host': Config.DB_HOST,
            'port': Config.DB_PORT,
            'user': Config.DB_USER,
            'password': Config.DB_PASSWORD,
            'database': Config.DB_NAME
        }
        if Config.DB_SSL:
            conn_params['ssl_disabled'] = False

        connection = mysql.connector.connect(**conn_params)
        if connection.is_connected():
            return connection
    except Error as e:
        print(f"Error al conectar a MySQL: {e}")
        return None