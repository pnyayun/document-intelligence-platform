from flask import Flask

from .documents import documents_bp
from .queries import queries_bp
from .system import system_bp


def register_blueprints(app: Flask) -> None:
    for blueprint in (system_bp, documents_bp, queries_bp):
        app.register_blueprint(blueprint, url_prefix="/api")
