"""The fields of an experience, shared by the dashboard and the import file."""

from datetime import date
from typing import Annotated, Self

from pydantic import BaseModel, ConfigDict, Field, model_validator

from portfolio_api.shared.fields import Blankable, EmploymentType, OptionalLink, Text


class EventFields(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    title: Text = Field(max_length=160)
    # What it was, such as "Workshop".
    format: Text = Field(max_length=60)
    venue: Blankable[Annotated[str, Field(max_length=120)]] = None
    started_on: date | None = None
    # Only for an event that ran for more than a day.
    ended_on: date | None = None
    description_markdown: Blankable[Annotated[str, Field(max_length=5_000)]] = None

    @model_validator(mode="after")
    def _dates_in_order(self) -> Self:
        if self.ended_on and (self.started_on is None or self.ended_on < self.started_on):
            raise ValueError("The end date needs a start date and must not be before it.")
        return self


class ExperienceFields(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    organization: Text = Field(max_length=160)
    organization_url: OptionalLink = None
    role: Text = Field(max_length=160)
    employment_type: EmploymentType
    location: Blankable[Annotated[str, Field(max_length=120)]] = None
    started_on: date
    # Left out while the role is current.
    ended_on: date | None = None
    description_markdown: Blankable[Annotated[str, Field(max_length=5_000)]] = None

    @model_validator(mode="after")
    def _dates_in_order(self) -> Self:
        if self.ended_on and self.ended_on < self.started_on:
            raise ValueError("The end date must not be before the start date.")
        return self
