import logging
import os

from app import create_app

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

app = create_app()


def warm_up():
    """Loads the embedding model in the background as the server starts.

    Only for serving: `flask db upgrade` and other commands import this module too,
    and must not pay for loading the model.
    """
    app.extensions["services"].warm_up_in_background()


# gunicorn imports this module rather than running it; Docker sets PRELOAD_MODELS=1 for it.
if os.getenv("PRELOAD_MODELS") == "1":
    warm_up()

if __name__ == "__main__":
    debug = os.getenv("FLASK_DEBUG") == "1"
    # With the debugger's reloader, only the child process serves requests.
    if not debug or os.getenv("WERKZEUG_RUN_MAIN") == "true":
        if os.getenv("PRELOAD_MODELS") != "1":
            warm_up()
    # The Werkzeug debugger allows arbitrary code execution, so it is opt-in.
    app.run(
        host=os.getenv("FLASK_RUN_HOST", "127.0.0.1"),
        port=int(os.getenv("FLASK_RUN_PORT", "5000")),
        debug=debug,
    )
