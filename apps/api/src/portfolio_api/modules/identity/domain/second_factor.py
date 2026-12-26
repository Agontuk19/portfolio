"""When a one-time code counts, and how wrong codes slow down further guesses (ADR-0014)."""

from dataclasses import dataclass, replace
from datetime import datetime, timedelta
from enum import Enum

FORGET_FAILURES_AFTER = timedelta(hours=24)
_DELAYS = {5: timedelta(minutes=1), 6: timedelta(minutes=5)}
_LONGEST_DELAY = timedelta(minutes=15)


class Outcome(Enum):
    ACCEPTED = "accepted"
    REJECTED = "rejected"
    THROTTLED = "throttled"


@dataclass(frozen=True)
class SecondFactorState:
    failure_count: int = 0
    last_failed_at: datetime | None = None
    # The time step of the last accepted code. A code counts only if its step is newer.
    last_step: int | None = None


@dataclass(frozen=True)
class Verdict:
    outcome: Outcome
    state: SecondFactorState
    wrong_codes_before: int


def _delay(failure_count: int) -> timedelta | None:
    if failure_count < min(_DELAYS):
        return None
    return _DELAYS.get(failure_count, _LONGEST_DELAY)


def judge_code(state: SecondFactorState, step: int | None, now: datetime) -> Verdict:
    """Decide on a code entered with the correct password.

    `step` is the time step the code belongs to, or None if it is not a current code.
    """
    failures, last_failed_at = state.failure_count, state.last_failed_at
    if last_failed_at is not None:
        delay = _delay(failures)
        if now - last_failed_at > FORGET_FAILURES_AFTER:
            failures = 0
        elif delay is not None and now < last_failed_at + delay:
            # Unchanged, so that further attempts never extend the delay.
            return Verdict(Outcome.THROTTLED, state, failures)

    if step is not None and (state.last_step is None or step > state.last_step):
        return Verdict(Outcome.ACCEPTED, SecondFactorState(last_step=step), failures)
    failed = replace(state, failure_count=failures + 1, last_failed_at=now)
    return Verdict(Outcome.REJECTED, failed, failures)
