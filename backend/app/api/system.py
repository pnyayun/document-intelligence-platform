from flask import Blueprint, current_app, jsonify

from ..container import get_services

system_bp = Blueprint("system", __name__)


@system_bp.get("/health")
def health():
    return jsonify(status="ok")


@system_bp.get("/config")
def client_config():
    """Settings the frontend needs, so they are defined in one place."""
    return jsonify(
        supported_extensions=get_services().extractors.supported_extensions,
        max_upload_mb=current_app.config["MAX_UPLOAD_MB"],
        google_client_id=current_app.config["GOOGLE_CLIENT_ID"],
    )
