from typing import Any
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import AssignmentStatus, CompletionRecord, ModuleAssignment


def test_login_accepts_valid_credentials_and_rejects_invalid_password(
    client: TestClient, users: dict[str, object]
) -> None:
    response = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@example.com", "password": "teacher-password-123"},
    )
    assert response.status_code == 200, response.text
    assert response.json()["user"]["role"] == "ADMIN"
    assert response.json()["access_token"]

    invalid_response = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@example.com", "password": "incorrect-password"},
    )
    assert invalid_response.status_code == 401


def test_admin_routes_reject_teacher_role(
    client: TestClient, auth_headers
) -> None:
    admin_response = client.get("/api/v1/modules", headers=auth_headers("admin"))
    teacher_response = client.get("/api/v1/modules", headers=auth_headers("teacher_one"))

    assert admin_response.status_code == 200
    assert teacher_response.status_code == 403


def test_teacher_lists_only_own_assignments(
    client: TestClient, training_data: dict[str, Any], auth_headers
) -> None:
    response = client.get("/api/v1/teacher/my-assignments", headers=auth_headers("teacher_one"))

    assert response.status_code == 200
    assignment_list = response.json()
    assert len(assignment_list) == 1
    assert assignment_list[0]["module"]["title"] == "Positive Classroom Routines"
    assert assignment_list[0]["status"] == "ASSIGNED"


def test_teacher_cannot_access_another_teachers_assignment(
    client: TestClient, training_data: dict[str, Any], auth_headers
) -> None:
    assignment_id = training_data["assignments"]["teacher_two"].id

    response = client.get(
        f"/api/v1/teacher/my-assignments/{assignment_id}",
        headers=auth_headers("teacher_one"),
    )

    assert response.status_code == 404


def test_teacher_completes_assigned_training_and_notes_persist(
    client: TestClient,
    db_session: Session,
    training_data: dict[str, Any],
    auth_headers,
) -> None:
    assignment_id = training_data["assignments"]["teacher_one"].id
    lesson_id = training_data["module"].lessons[0].id
    headers = auth_headers("teacher_one")

    started = client.post(f"/api/v1/teacher/assignments/{assignment_id}/start", headers=headers)
    lesson_completed = client.post(
        f"/api/v1/teacher/assignments/{assignment_id}/lessons/{lesson_id}/complete",
        headers=headers,
    )
    completion = client.post(
        f"/api/v1/teacher/assignments/{assignment_id}/complete",
        headers=headers,
        json={"completion_notes": "I modelled the transition and practised the cue with my class."},
    )

    assert started.status_code == 200
    assert lesson_completed.status_code == 200
    assert completion.status_code == 200
    assert completion.json()["status"] == "COMPLETED"
    assert completion.json()["completion_records"][0]["completion_notes"].startswith("I modelled")

    db_session.expire_all()
    saved_assignment = db_session.get(ModuleAssignment, assignment_id)
    saved_record = db_session.scalar(
        select(CompletionRecord).where(CompletionRecord.assignment_id == assignment_id)
    )
    assert saved_assignment is not None
    assert saved_assignment.status == AssignmentStatus.COMPLETED
    assert saved_record is not None
    assert saved_record.teacher_id == training_data["assignments"]["teacher_one"].teacher_id


def test_completion_requires_all_lessons_and_prevents_duplicate_completion(
    client: TestClient,
    db_session: Session,
    training_data: dict[str, Any],
    auth_headers,
) -> None:
    assignment_id = training_data["assignments"]["teacher_one"].id
    headers = auth_headers("teacher_one")
    notes = {"completion_notes": "I practised the routine in class."}

    incomplete = client.post(
        f"/api/v1/teacher/assignments/{assignment_id}/complete", headers=headers, json=notes
    )
    assert incomplete.status_code == 409
    assert incomplete.json()["error"]["message"] == "Complete every lesson before submitting the training notes"

    lesson_id = training_data["module"].lessons[0].id
    client.post(
        f"/api/v1/teacher/assignments/{assignment_id}/lessons/{lesson_id}/complete",
        headers=headers,
    )
    completed = client.post(
        f"/api/v1/teacher/assignments/{assignment_id}/complete", headers=headers, json=notes
    )
    repeated = client.post(
        f"/api/v1/teacher/assignments/{assignment_id}/complete", headers=headers, json=notes
    )

    assert completed.status_code == 200
    assert repeated.status_code == 409
    assert len(
        db_session.scalars(
            select(CompletionRecord).where(CompletionRecord.assignment_id == assignment_id)
        ).all()
    ) == 1
