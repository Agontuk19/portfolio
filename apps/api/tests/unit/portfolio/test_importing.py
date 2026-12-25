from dataclasses import replace
from datetime import date
from typing import TYPE_CHECKING
from uuid import UUID, uuid4

import pytest

from portfolio_api.modules.portfolio.application.importing import (
    CategoryContent,
    DocumentSource,
    EventContent,
    ExperienceContent,
    ImageSource,
    ProfileContent,
    ProjectContent,
    SiteContent,
    SkillContent,
    import_content,
)
from portfolio_api.shared.errors import InvalidContentError

if TYPE_CHECKING:
    pass


class FakeWriter:
    def __init__(self) -> None:
        self.calls: list[str] = []
        self.covers: dict[str, UUID] = {}
        self.resume_id: UUID | None = None
        self.photos: dict[ImageSource, UUID] = {}

    def save_profile(
        self, profile: ProfileContent, portrait_id: UUID | None, resume_id: UUID | None
    ) -> None:
        self.calls.append(f"profile:{portrait_id is not None}:{resume_id is not None}")
        self.resume_id = resume_id

    def replace_categories(self, categories: tuple[CategoryContent, ...]) -> dict[str, UUID]:
        self.calls.append("categories")
        return {c.name.lower(): uuid4() for c in categories}

    def replace_skills(
        self, skills: tuple[SkillContent, ...], categories: dict[str, UUID]
    ) -> dict[str, UUID]:
        self.calls.append("skills")
        return {s.slug: uuid4() for s in skills}

    def replace_projects(
        self,
        projects: tuple[ProjectContent, ...],
        covers: dict[str, UUID],
        skills: dict[str, UUID],
    ) -> None:
        self.calls.append("projects")
        self.covers = covers

    def replace_experiences(
        self, experiences: tuple[ExperienceContent, ...], photos: dict[ImageSource, UUID]
    ) -> None:
        self.calls.append("experiences")
        self.photos = photos

    def remove_unlisted_skills_and_categories(
        self, skills: dict[str, UUID], categories: dict[str, UUID]
    ) -> None:
        self.calls.append("remove")


class FakeUnit:
    committed = False

    def commit(self) -> None:
        self.committed = True


PROJECT = ProjectContent(
    slug="demo",
    title="Demo",
    summary="A demo.",
    body_markdown=None,
    area=None,
    role=None,
    repository_url=None,
    demo_url=None,
    cover=None,
    started_on=date(2026, 1, 1),
    ended_on=None,
    is_featured=False,
    sort_order=0,
    published=True,
    skills=("python",),
)
CONTENT = SiteContent(
    profile=None,
    categories=(CategoryContent("Languages", 0),),
    skills=(SkillContent("python", "Python", "languages", 0),),
    projects=(PROJECT,),
    experiences=(),
)


def _no_images(source: ImageSource) -> UUID:
    raise AssertionError("no image expected")


def _no_documents(source: DocumentSource) -> UUID:
    raise AssertionError("no document expected")


def test_content_is_written_in_dependency_order_and_committed() -> None:
    writer, unit = FakeWriter(), FakeUnit()

    result = import_content(CONTENT, writer, _no_images, _no_documents, unit)

    assert writer.calls == ["categories", "skills", "projects", "remove", "experiences"]
    assert unit.committed
    assert (result.projects, result.published_projects, result.skills) == (1, 1, 1)


def test_an_unknown_skill_stops_the_import_before_anything_is_written() -> None:
    writer, unit = FakeWriter(), FakeUnit()

    content = replace(CONTENT, projects=(replace(PROJECT, skills=("rust",)),))

    with pytest.raises(InvalidContentError, match="unknown skill: rust"):
        import_content(content, writer, _no_images, _no_documents, unit)

    assert writer.calls == []
    assert not unit.committed


def test_an_unknown_category_is_refused() -> None:
    content = replace(CONTENT, skills=(SkillContent("python", "Python", "Tools", 0),))

    with pytest.raises(InvalidContentError, match="unknown category"):
        import_content(content, FakeWriter(), _no_images, _no_documents, FakeUnit())


def test_images_and_the_resume_are_stored_and_linked() -> None:
    stored: list[str] = []
    cover_id = uuid4()

    def store(source: ImageSource) -> UUID:
        stored.append(source.alt_text)
        return cover_id

    resume_id = uuid4()
    documents: list[str] = []

    def store_document(source: DocumentSource) -> UUID:
        documents.append(source.file_name)
        return resume_id

    profile = ProfileContent(
        "Name",
        "Headline",
        (),
        None,
        None,
        None,
        None,
        (),
        (),
        ImageSource(b"p", "Portrait"),
        DocumentSource(b"%PDF-", "cv.pdf"),
    )
    writer = FakeWriter()
    content = replace(
        CONTENT, profile=profile, projects=(replace(PROJECT, cover=ImageSource(b"c", "Cover")),)
    )

    import_content(content, writer, store, store_document, FakeUnit())

    assert stored == ["Portrait", "Cover"]
    assert writer.calls[0] == "profile:True:True"
    assert documents == ["cv.pdf"]
    assert writer.resume_id == resume_id
    assert writer.covers == {"demo": cover_id}


def test_event_photos_are_stored_and_handed_to_the_writer() -> None:
    photo, photo_id = ImageSource(b"e", "People at a workshop"), uuid4()
    event = EventContent("Talk", "Seminar", None, None, None, None, (photo,))
    role = ExperienceContent(
        "Society", None, "Organizer", "volunteer", None, date(2026, 1, 1), None, None, (event,)
    )
    writer = FakeWriter()

    import_content(
        replace(CONTENT, experiences=(role,)),
        writer,
        lambda _: photo_id,
        _no_documents,
        FakeUnit(),
    )

    assert writer.photos == {photo: photo_id}
