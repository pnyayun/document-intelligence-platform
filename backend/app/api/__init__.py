from flask import Flask

from .auth import auth_bp
from .collections import collections_bp
from .conversations import conversations_bp
from .dashboard import dashboard_bp
from .documents import documents_bp
from .system import system_bp


def register_blueprints(app: Flask) -> None:
    for blueprint in (system_bp, auth_bp, documents_bp, collections_bp, conversations_bp, dashboard_bp):
        app.register_blueprint(blueprint, url_prefix="/api")
