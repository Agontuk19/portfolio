from datetime import datetime
from typing import Annotated

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, SecretStr, StringConstraints

from portfolio_api.shared.fields import Email, reject_half_characters

# Long enough for any real password. Which new ones are acceptable is a domain rule.
_LONGEST_INPUT = 1024


def _encodable(value: SecretStr) -> SecretStr:
    reject_half_characters(value.get_secret_value())
    return value


type Password = Annotated[
    SecretStr, Field(min_length=1, max_length=_LONGEST_INPUT), AfterValidator(_encodable)
]
type Code = Annotated[str, StringConstraints(pattern=r"^[0-9]{6}$")]
type AccountEmail = Annotated[Email, AfterValidator(str.lower)]


class _Input(BaseModel):
    model_config = ConfigDict(extra="forbid", hide_input_in_errors=True)


class LoginInput(_Input):
    email: AccountEmail
    password: Password
    totp_code: Code = Field(repr=False)


class PasswordInput(_Input):
    current_password: Password
    new_password: Password
    totp_code: Code = Field(repr=False)


class LoginResult(BaseModel):
    """Only for the server that sets the cookie. The token must never reach a script."""

    token: str = Field(repr=False)
    expires_at: datetime


class SessionInfo(BaseModel):
    email: str
    expires_at: datetime
