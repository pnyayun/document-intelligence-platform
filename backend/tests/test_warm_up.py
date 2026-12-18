import threading

from app.container import Services


def _services(warmers):
    return Services(None, None, None, None, None, None, warmers=warmers)


def test_warm_up_runs_every_step_in_background():
    done = threading.Event()
    calls = []

    def fail():
        calls.append("fail")
        raise RuntimeError("model missing")

    _services((fail, lambda: calls.append("ok"), done.set)).warm_up_in_background()

    assert done.wait(5)
    assert calls == ["fail", "ok"]  # a failing step doesn't stop the rest


def test_no_warmers_starts_no_thread():
    before = threading.active_count()
    _services(()).warm_up_in_background()
    assert threading.active_count() == before
