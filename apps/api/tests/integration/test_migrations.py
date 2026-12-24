import psycopg


def test_database_is_at_the_latest_migration(migrated_database: str) -> None:
    with psycopg.connect(migrated_database.replace("+psycopg", "")) as connection:
        row = connection.execute("SELECT version_num FROM alembic_version").fetchone()

    assert row == ("0001",)
