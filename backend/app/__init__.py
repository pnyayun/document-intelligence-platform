from flask import Flask

from config import Config

from .api import register_blueprints
from .container import Services, build_services
from .errors import register_error_handlers
from .extensions import cors, db, migrate


def create_app(config_class: type = Config, services: Services | None = None) -> Flask:
    """Application factory.

    `services` lets tests inject fakes for the embedder, vector store and LLM.
    """
    app = Flask(__name__)
    app.config.from_object(config_class)

    db.init_app(app)
    migrate.init_app(app, db)
    cors.init_app(app, resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}})

    from . import models  # noqa: F401  registers models with SQLAlchemy metadata

    register_error_handlers(app)
    register_blueprints(app)
    app.extensions["services"] = services or build_services(app.config)

    return app
