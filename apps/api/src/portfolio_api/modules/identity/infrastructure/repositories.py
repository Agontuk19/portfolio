from typing import TYPE_CHECKING

from sqlalchemy import delete, or_, select, update

from portfolio_api.modules.identity.application.ports import Account, Session
from portfolio_api.modules.identity.domain.second_factor import SecondFactorState
from portfolio_api.modules.identity.infrastructure.models import AdminSessionModel, AdminUserModel

if TYPE_CHECKING:
    from datetime import datetime
    from uuid import UUID

    from sqlalchemy import Select
    from sqlalchemy.orm import Session as DatabaseSession


class SqlAccounts:
    def __init__(self, session: DatabaseSession) -> None:
        self._session = session

    def find(self) -> Account | None:
        return self._read(select(AdminUserModel))

    def lock(self) -> Account | None:
        return self._read(select(AdminUserModel).with_for_update())

    def _read(self, query: Select[tuple[AdminUserModel]]) -> Account | None:
        # The row may have been read before in this session, so do not reuse that copy.
        row = self._session.scalar(query.execution_options(populate_existing=True))
        if row is None:
            return None
        state = SecondFactorState(
            row.totp_failure_count, row.totp_last_failed_at, row.last_totp_step
        )
        return Account(row.id, row.email, row.password_hash, state)

    def save_second_factor(self, account_id: UUID, state: SecondFactorState) -> None:
        self._session.execute(
            update(AdminUserModel)
            .where(AdminUserModel.id == account_id)
            .values(
                totp_failure_count=state.failure_count,
                totp_last_failed_at=state.last_failed_at,
                last_totp_step=state.last_step,
            )
        )

    def save_password_hash(self, account_id: UUID, password_hash: str) -> None:
        self._session.execute(
            update(AdminUserModel)
            .where(AdminUserModel.id == account_id)
            .values(password_hash=password_hash)
        )

    def change_password(self, account_id: UUID, password_hash: str, now: datetime) -> None:
        self._session.execute(
            update(AdminUserModel)
            .where(AdminUserModel.id == account_id)
            .values(password_hash=password_hash, password_changed_at=now, updated_at=now)
        )

    def replace(self, email: str, password_hash: str, now: datetime) -> None:
        # Sessions go with the row.
        self._session.execute(delete(AdminUserModel))
        self._session.add(
            AdminUserModel(email=email, password_hash=password_hash, password_changed_at=now)
        )
        self._session.flush()


class SqlSessions:
    def __init__(self, session: DatabaseSession) -> None:
        self._session = session

    def add(self, account_id: UUID, token_hash: bytes, now: datetime, expires_at: datetime) -> None:
        self._session.add(
            AdminSessionModel(
                admin_user_id=account_id,
                token_hash=token_hash,
                created_at=now,
                last_seen_at=now,
                expires_at=expires_at,
            )
        )
        self._session.flush()

    def find(self, token_hash: bytes) -> Session | None:
        row = self._session.execute(
            select(
                AdminSessionModel.id,
                AdminUserModel.id,
                AdminUserModel.email,
                AdminSessionModel.last_seen_at,
                AdminSessionModel.expires_at,
            )
            .join(AdminUserModel)
            .where(AdminSessionModel.token_hash == token_hash)
        ).one_or_none()
        return Session(*row) if row else None

    def touch(self, session_id: UUID, now: datetime) -> None:
        self._session.execute(
            update(AdminSessionModel)
            .where(AdminSessionModel.id == session_id)
            .values(last_seen_at=now)
        )

    def delete(self, session_id: UUID) -> None:
        self._session.execute(delete(AdminSessionModel).where(AdminSessionModel.id == session_id))

    def delete_others(self, session_id: UUID) -> None:
        self._session.execute(delete(AdminSessionModel).where(AdminSessionModel.id != session_id))

    def delete_expired(self, now: datetime, idle_since: datetime) -> None:
        self._session.execute(
            delete(AdminSessionModel).where(
                or_(
                    AdminSessionModel.expires_at <= now,
                    AdminSessionModel.last_seen_at <= idle_since,
                )
            )
        )
