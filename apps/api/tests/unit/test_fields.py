import pytest
from pydantic import BaseModel, Field, ValidationError

from portfolio_api.shared.fields import Email, Link, OptionalLink, OptionalText, Slug, Text


class Form(BaseModel):
    title: Text = Field(max_length=5)
    note: OptionalText = None
    slug: Slug = "a"
    link: Link = "https://example.com"
    optional_link: OptionalLink = None
    email: Email = "a@example.com"


def test_text_is_trimmed_before_its_length_is_checked() -> None:
    assert Form(title="  abcde  ").title == "abcde"


@pytest.mark.parametrize("title", ["", "   ", "abcdef"])
def test_blank_or_long_text_is_refused(title: str) -> None:
    with pytest.raises(ValidationError):
        Form(title=title)


def test_control_characters_are_refused_but_tab_and_newline_are_allowed() -> None:
    assert Form(title="a\tb", note="line\nline").note == "line\nline"
    with pytest.raises(ValidationError):
        Form(title="a\x07b")


def test_blank_optional_text_becomes_null() -> None:
    assert Form(title="a", note="  ", optional_link="").note is None


@pytest.mark.parametrize(
    "link",
    ["http://example.com", "https://user:pw@example.com", "javascript:alert(1)", "https://"],
)
def test_only_plain_https_links_are_accepted(link: str) -> None:
    with pytest.raises(ValidationError):
        Form(title="a", link=link)


@pytest.mark.parametrize("slug", ["Upper", "two--dashes", "-start", "space here"])
def test_slugs_follow_the_pattern(slug: str) -> None:
    with pytest.raises(ValidationError):
        Form(title="a", slug=slug)


def test_email_must_look_like_an_address() -> None:
    with pytest.raises(ValidationError):
        Form(title="a", email="not-an-address")
