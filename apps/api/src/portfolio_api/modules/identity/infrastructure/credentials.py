"""Password hashing and one-time codes."""

import hmac
import secrets
import unicodedata
from contextlib import contextmanager
from threading import BoundedSemaphore
from typing import TYPE_CHECKING

import argon2
from pyotp import TOTP

from portfolio_api.shared.errors import UnavailableError

if TYPE_CHECKING:
    from collections.abc import Iterator
    from datetime import datetime

# The OWASP baseline for Argon2id.
_MEMORY_KIB = 19 * 1024
_ITERATIONS = 2
_PARALLELISM = 1
_CONCURRENT_HASHES = 2


class HashingBusyError(UnavailableError):
    """As many passwords are being hashed as this instance has memory and time for."""

    def __init__(self) -> None:
        super().__init__("Too many sign-ins at once. Try again in a moment.")
        self.retry_after = 1


class Argon2PasswordHasher:
    """One per process, because it limits how many hashes run at once."""

    def __init__(self) -> None:
        self._argon2 = argon2.PasswordHasher(
            time_cost=_ITERATIONS, memory_cost=_MEMORY_KIB, parallelism=_PARALLELISM
        )
        self._slots = BoundedSemaphore(_CONCURRENT_HASHES)
        # Nobody knows this password. It makes an unknown email take as long as a known one.
        self._nobody = self._argon2.hash(secrets.token_urlsafe(32))

    @contextmanager
    def _slot(self) -> Iterator[None]:
        if not self._slots.acquire(blocking=False):
            raise HashingBusyError
        try:
            yield
        finally:
            self._slots.release()

    def hash(self, password: str) -> str:
        with self._slot():
            return self._argon2.hash(_normalized(password))

    def verify(self, password_hash: str | None, password: str) -> bool:
        with self._slot():
            try:
                self._argon2.verify(password_hash or self._nobody, _normalized(password))
            except argon2.exceptions.VerifyMismatchError:
                return False
        return password_hash is not None

    def is_outdated(self, password_hash: str) -> bool:
        return self._argon2.check_needs_rehash(password_hash)


def _normalized(password: str) -> str:
    # The same character can be typed as different bytes on different devices.
    return unicodedata.normalize("NFC", password)


class TotpCodeChecker:
    def __init__(self, secret: str) -> None:
        self._totp = TOTP(secret)

    def matching_step(self, code: str, now: datetime) -> int | None:
        current = int(now.timestamp()) // self._totp.interval
        # Both are always compared, so that timing does not tell which one matched.
        matches = [
            step
            for step in (current, current - 1)
            if hmac.compare_digest(self._totp.generate_otp(step), code)
        ]
        return matches[0] if matches else None
