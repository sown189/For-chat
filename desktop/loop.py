"""Provider-independent desktop loop; approval remains mandatory."""
import threading

def run_loop(task, observe, decide, validate, execute, approve, stop,
             limit=40, report=lambda message: None):
    history = []
    failures = 0
    for _ in range(limit):
        if stop.is_set():
            return "stopped"
        try:
            screen = observe()
            if stop.is_set():
                return "stopped"
            action = validate(decide(task, screen, history[-8:]))
        except Exception as exc:
            failures += 1
            report(type(exc).__name__)
            if failures >= 3:
                return "failed"
            continue
        if stop.is_set():
            return "stopped"
        if action["action"] in ("done", "blocked"):
            return action["action"]
        if not approve(action) or stop.is_set():
            return "stopped"
        try:
            execute(action)
        except Exception as exc:
            report(type(exc).__name__)
            return "failed"
        failures = 0
        history.append(action)
    return "limit"
