from collections.abc import Generator
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.dependencies import get_db
from app.core.security import create_access_token, hash_password
from app.db.base import Base
from app.main import app
from app.models import (
    AssignmentStatus,
    ModuleAssignment,
    ModuleLesson,
    TrainingModule,
    User,
    UserRole,
)


@pytest.fixture
def db_engine():
    engine = create_engine(
        "sqlite+pysqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    yield engine
    Base.metadata.drop_all(engine)
    engine.dispose()


@pytest.fixture
def db_session(db_engine) -> Generator[Session, None, None]:
    test_session_factory = sessionmaker(bind=db_engine, autoflush=False, expire_on_commit=False)
    session = test_session_factory()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture
def client(db_engine) -> Generator[TestClient, None, None]:
    def override_get_db() -> Generator[Session, None, None]:
        session = sessionmaker(bind=db_engine, autoflush=False, expire_on_commit=False)()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.clear()


@pytest.fixture
def users(db_session: Session) -> dict[str, User]:
    password = hash_password("teacher-password-123")
    result = {
        "admin": User(
            full_name="Nurche Admin",
            email="admin@example.com",
            hashed_password=password,
            role=UserRole.ADMIN,
        ),
        "teacher_one": User(
            full_name="Asha Teacher",
            email="asha@example.com",
            hashed_password=password,
            role=UserRole.TEACHER,
        ),
        "teacher_two": User(
            full_name="Dev Teacher",
            email="dev@example.com",
            hashed_password=password,
            role=UserRole.TEACHER,
        ),
    }
    db_session.add_all(result.values())
    db_session.commit()
    return result


@pytest.fixture
def training_data(db_session: Session, users: dict[str, User]) -> dict[str, object]:
    module = TrainingModule(
        title="Positive Classroom Routines",
        description="Build consistent and supportive routines.",
        learning_objectives=["Plan a transition routine"],
        content="Model the routine and practise it with students.",
        category="Classroom practice",
        difficulty_level="BEGINNER",
        estimated_duration=30,
        created_by=users["admin"].id,
        lessons=[
            ModuleLesson(
                title="Teach a Smooth Transition",
                content="Show the expected steps and practise the transition.",
                position=0,
            )
        ],
    )
    db_session.add(module)
    db_session.flush()
    due_date = datetime.now(timezone.utc) + timedelta(days=7)
    assignments = {
        "teacher_one": ModuleAssignment(
            teacher_id=users["teacher_one"].id,
            module_id=module.id,
            assigned_by=users["admin"].id,
            due_date=due_date,
            status=AssignmentStatus.ASSIGNED,
        ),
        "teacher_two": ModuleAssignment(
            teacher_id=users["teacher_two"].id,
            module_id=module.id,
            assigned_by=users["admin"].id,
            due_date=due_date,
            status=AssignmentStatus.ASSIGNED,
        ),
    }
    db_session.add_all(assignments.values())
    db_session.commit()
    return {"module": module, "assignments": assignments}


@pytest.fixture
def auth_headers(users: dict[str, User]):
    def make_headers(user_key: str) -> dict[str, str]:
        token, _ = create_access_token(users[user_key].id)
        return {"Authorization": f"Bearer {token}"}

    return make_headers
