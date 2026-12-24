from fastapi import FastAPI

from portfolio_api.shared.problems import Problem, document_problems


def test_errors_are_documented_as_problems() -> None:
    app = FastAPI()

    @app.get("/items", responses={503: {"model": Problem}})
    def list_items(size: int) -> int:
        return size

    document_problems(app)
    document = app.openapi()

    responses = document["paths"]["/items"]["get"]["responses"]
    expected = {"application/problem+json": {"schema": {"$ref": "#/components/schemas/Problem"}}}
    assert responses["422"]["content"] == expected
    assert responses["503"]["content"] == expected
    assert "application/json" in responses["200"]["content"]
    assert "HTTPValidationError" not in document["components"]["schemas"]
