import json
import logging

from portfolio_api.shared.logging import JsonFormatter, trace_id


def test_log_entry_has_severity_and_trace() -> None:
    record = logging.LogRecord("api", logging.WARNING, __file__, 1, "Slow %s", ("query",), None)
    token = trace_id.set("a" * 32)
    try:
        entry = json.loads(JsonFormatter().format(record))
    finally:
        trace_id.reset(token)

    assert entry["severity"] == "WARNING"
    assert entry["message"] == "Slow query"
    assert entry["trace_id"] == "a" * 32
