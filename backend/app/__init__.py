import click
from flask import Flask

from config import Config

from .api import register_blueprints
from .container import Services, build_services
from .errors import register_error_handlers
from .extensions import cors, db, migrate
from .security import init_security


def create_app(config_class: type = Config, services: Services | None = None) -> Flask:
    """Application factory.

    `services` lets tests inject fakes for the embedder, vector store, LLM and Google.
    """
    app = Flask(__name__)
    app.config.from_object(config_class)

    db.init_app(app)
    migrate.init_app(app, db)
    cors.init_app(
        app,
        resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}},
        supports_credentials=True,
    )

    from . import models  # noqa: F401  registers models with SQLAlchemy metadata

    init_security(app)
    register_error_handlers(app)
    register_blueprints(app)
    app.extensions["services"] = services or build_services(app.config)
    _register_commands(app)

    return app


def _register_commands(app: Flask) -> None:
    @app.cli.command("make-admin")
    @click.argument("email")
    def make_admin(email: str):
        """Give an existing account the admin role."""
        from .models import User

        user = db.session.scalar(db.select(User).where(User.email == email.strip().lower()))
        if user is None:
            raise click.ClickException(f"No account uses {email}.")
        user.role = User.ROLE_ADMIN
        db.session.commit()
        click.echo(f"{user.email} is now an admin.")
