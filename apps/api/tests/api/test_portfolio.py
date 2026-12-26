from typing import TYPE_CHECKING

import pytest

from portfolio_api.tasks import import_content_file

if TYPE_CHECKING:
    from pathlib import Path

    from fastapi.testclient import TestClient

    from portfolio_api.shared.config import Settings

API = "/api/v1"


@pytest.fixture
def seeded(client: TestClient, settings: Settings, seed_file: Path) -> TestClient:
    import_content_file(seed_file, settings)
    return client


def test_profile_is_not_found_before_it_is_saved(client: TestClient) -> None:
    response = client.get(f"{API}/profile")

    assert response.status_code == 404
    assert response.json()["code"] == "not_found"


def test_profile_includes_its_portrait(seeded: TestClient) -> None:
    profile = seeded.get(f"{API}/profile").json()

    assert profile["display_name"] == "Sam Example"
    assert profile["links"][0] == {"label": "GitHub", "url": "https://github.com/example"}
    assert profile["portrait"]["url"] == f"/media/{profile['portrait']['id']}"


def test_profile_lists_its_roles_in_order_and_links_its_resume(seeded: TestClient) -> None:
    profile = seeded.get(f"{API}/profile").json()

    assert profile["roles"] == ["Example role one", "Example role two", "Example role three"]
    assert profile["resume"]["url"] == f"/media/{profile['resume']['id']}"


def test_profile_names_its_research_without_details(seeded: TestClient) -> None:
    research = seeded.get(f"{API}/profile").json()["research"]

    assert research == [
        {"title": "ExampleNet: A Made-Up Study of Nothing in Particular", "status": "Ongoing"}
    ]


def test_drafts_are_never_listed(seeded: TestClient) -> None:
    slugs = [p["slug"] for p in seeded.get(f"{API}/projects").json()["items"]]

    assert slugs == ["example-chat-assistant", "example-image-labelling"]


def test_a_draft_is_not_found_like_a_missing_project(seeded: TestClient) -> None:
    draft = seeded.get(f"{API}/projects/example-draft")
    missing = seeded.get(f"{API}/projects/never-existed")

    assert draft.status_code == missing.status_code == 404
    assert draft.json()["code"] == missing.json()["code"]


def test_visitor_responses_carry_no_status(seeded: TestClient) -> None:
    project = seeded.get(f"{API}/projects/example-chat-assistant").json()

    assert "status" not in project
    assert project["skills"] == [
        {"slug": "python", "name": "Python"},
        {"slug": "pytorch", "name": "PyTorch"},
    ]


def test_projects_name_their_area(seeded: TestClient) -> None:
    areas = [p["area"] for p in seeded.get(f"{API}/projects").json()["items"]]

    assert areas == ["Example area/One", "Example area two"]


def test_projects_can_be_filtered_by_skill(seeded: TestClient) -> None:
    page = seeded.get(f"{API}/projects", params={"skill": "docker"}).json()

    assert [p["slug"] for p in page["items"]] == ["example-image-labelling"]
    assert page["total"] == 1


def test_a_skill_used_only_by_a_draft_finds_nothing(seeded: TestClient) -> None:
    page = seeded.get(f"{API}/projects", params={"skill": "typescript"}).json()

    assert page == {"items": [], "page": 1, "page_size": 20, "total": 0}


def test_a_page_past_the_end_is_empty(seeded: TestClient) -> None:
    page = seeded.get(f"{API}/projects", params={"page": 5, "page_size": 1}).json()

    assert page["items"] == []
    assert page["total"] == 2


@pytest.mark.parametrize(
    "query",
    [
        {"unknown": "1"},
        {"page": "0"},
        {"page": "9" * 20},
        {"page_size": "101"},
        {"skill": "\0"},
    ],
)
def test_invalid_query_parameters_are_refused(seeded: TestClient, query: dict[str, str]) -> None:
    response = seeded.get(f"{API}/projects", params=query)

    assert response.status_code == 422
    assert response.json()["code"] == "validation_error"


def test_an_impossible_slug_is_refused(seeded: TestClient) -> None:
    assert seeded.get(f"{API}/projects/%00").status_code == 422


def test_skills_are_grouped_and_uncategorized_ones_are_left_out(seeded: TestClient) -> None:
    groups = seeded.get(f"{API}/skills").json()["items"]

    assert [g["category"] for g in groups] == ["Languages", "Machine learning", "Tools"]
    assert "docker" not in {s["slug"] for g in groups for s in g["skills"]}


def test_experiences_are_empty_before_any_is_saved(client: TestClient) -> None:
    assert client.get(f"{API}/experiences").json() == {"items": []}


def test_experiences_list_current_roles_first(seeded: TestClient) -> None:
    current, past = seeded.get(f"{API}/experiences").json()["items"]

    assert (current["role"], current["ended_on"]) == ("Example Organizer", None)
    assert (past["role"], past["ended_on"]) == ("Example Helper", "2024-12-31")
    assert current["employment_type"] == "volunteer"
    assert past["events"] == []


def test_events_keep_the_owners_order_and_show_their_photos(seeded: TestClient) -> None:
    current, _ = seeded.get(f"{API}/experiences").json()["items"]
    workshop, talk = current["events"]

    assert (workshop["title"], workshop["format"]) == ("Example Workshop", "Workshop")
    assert (talk["title"], talk["started_on"], talk["photos"]) == ("Example Talk", None, [])
    assert [p["alt_text"] for p in workshop["photos"]] == ["Example photo one", "Example photo two"]
    for photo in workshop["photos"]:
        assert photo["url"] == f"/media/{photo['id']}"
        assert seeded.get(f"{API}/media/{photo['id']}/content").status_code == 200


def test_images_are_served_with_a_long_cache(seeded: TestClient) -> None:
    portrait = seeded.get(f"{API}/profile").json()["portrait"]

    response = seeded.get(f"{API}/media/{portrait['id']}/content")

    assert response.status_code == 200
    assert response.headers["content-type"] == "image/webp"
    assert response.headers["cache-control"] == (
        "public, max-age=31536000, s-maxage=31536000, immutable"
    )


def test_the_resume_is_served_as_a_pdf_with_its_file_name(seeded: TestClient) -> None:
    resume = seeded.get(f"{API}/profile").json()["resume"]

    response = seeded.get(f"{API}/media/{resume['id']}/content")

    assert response.status_code == 200
    assert response.headers["content-type"] == "application/pdf"
    assert response.headers["content-disposition"] == 'inline; filename="Sam_Example_Resume.pdf"'
    assert response.content.startswith(b"%PDF-")


def test_an_unknown_image_is_not_found(client: TestClient) -> None:
    response = client.get(f"{API}/media/00000000-0000-0000-0000-000000000000/content")

    assert response.status_code == 404


def test_an_unreachable_database_is_reported_as_unavailable(
    client_without_database: TestClient,
) -> None:
    response = client_without_database.get(f"{API}/skills")

    assert response.status_code == 503
    assert response.json()["code"] == "unavailable"
    assert response.headers["retry-after"] == "5"
    assert "127.0.0.1" not in response.text
