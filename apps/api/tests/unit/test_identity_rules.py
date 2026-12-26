from datetime import UTC, datetime, timedelta

import pyotp
import pytest

from portfolio_api.modules.identity.domain.passwords import password_problem
from portfolio_api.modules.identity.domain.second_factor import (
    Outcome,
    SecondFactorState,
    judge_code,
)
from portfolio_api.modules.identity.infrastructure.credentials import (
    Argon2PasswordHasher,
    HashingBusyError,
    TotpCodeChecker,
)

NOW = datetime(2026, 12, 26, 12, 0, tzinfo=UTC)
# The secret from RFC 6238's test vectors.
RFC_SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"


@pytest.mark.parametrize(
    ("password", "acceptable"),
    [
        ("a" * 14, False),
        ("a" * 15, True),
        ("a" * 128, True),
        ("a" * 129, False),
        ("Owner.Person@Example.test", False),
        ("the example portfolio", False),
        ("TheExamplePortfolio", False),
        ("correct horse battery staple", True),
    ],
)
def test_password_rules(password: str, acceptable: bool) -> None:
    problem = password_problem(password, ("owner.person@example.test", "The Example Portfolio"))

    assert (problem is None) == acceptable


@pytest.mark.parametrize(
    ("failures", "delay"),
    [(4, 0), (5, 60), (6, 300), (7, 900), (50, 900)],
)
def test_delay_grows_and_ends(failures: int, delay: int) -> None:
    state = SecondFactorState(failures, NOW)

    just_before = judge_code(state, 1, NOW + timedelta(seconds=delay - 1))
    at_the_end = judge_code(state, 1, NOW + timedelta(seconds=delay))

    assert (just_before.outcome is Outcome.THROTTLED) == (delay > 0)
    assert at_the_end.outcome is Outcome.ACCEPTED
    assert at_the_end.state == SecondFactorState(last_step=1)


def test_attempts_during_a_delay_do_not_extend_it() -> None:
    state = SecondFactorState(7, NOW, 3)

    assert judge_code(state, None, NOW + timedelta(minutes=14)).state == state


def test_old_failures_are_forgotten_after_a_day() -> None:
    state = SecondFactorState(9, NOW)

    verdict = judge_code(state, None, NOW + timedelta(hours=24, seconds=1))

    assert verdict.outcome is Outcome.REJECTED
    assert verdict.state.failure_count == 1


@pytest.mark.parametrize("step", [9, 10])
def test_used_or_older_steps_are_refused(step: int) -> None:
    assert judge_code(SecondFactorState(last_step=10), step, NOW).outcome is Outcome.REJECTED


def test_code_matches_the_standard() -> None:
    # RFC 6238, time 59, shortened to six digits.
    moment = datetime.fromtimestamp(59, UTC)

    assert TotpCodeChecker(RFC_SECRET).matching_step("287082", moment) == 1


@pytest.mark.parametrize(("offset", "accepted"), [(-2, False), (-1, True), (0, True), (1, False)])
def test_only_the_current_and_previous_codes_count(offset: int, accepted: bool) -> None:
    step = int(NOW.timestamp()) // 30 + offset
    code = pyotp.TOTP(RFC_SECRET).generate_otp(step)

    assert TotpCodeChecker(RFC_SECRET).matching_step(code, NOW) == (step if accepted else None)


def test_password_hashes() -> None:
    hasher = Argon2PasswordHasher()
    composed, decomposed = "caf\u00e9 au lait, please", "cafe\u0301 au lait, please"
    stored = hasher.hash(composed)

    assert stored.startswith("$argon2id$v=19$m=19456,t=2,p=1$")
    assert hasher.verify(stored, decomposed)
    assert not hasher.verify(stored, "something else")
    assert not hasher.verify(None, composed)
    assert not hasher.is_outdated(stored)
    assert hasher.is_outdated(stored.replace("t=2", "t=1"))


def test_a_third_simultaneous_hash_is_refused() -> None:
    hasher = Argon2PasswordHasher()

    with hasher._slot(), hasher._slot(), pytest.raises(HashingBusyError):
        hasher.hash("anything")

    assert hasher.hash("anything")
