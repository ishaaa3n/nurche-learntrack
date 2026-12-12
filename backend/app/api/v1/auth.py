from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user, get_db
from app.models import User
from app.schemas.auth import LoginRequest, TokenRead, UserRead
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=TokenRead)
def login(data: LoginRequest, session: Session = Depends(get_db)) -> TokenRead:
    user, token, expires_in = AuthService(session).login(str(data.email), data.password)
    return TokenRead(
        access_token=token,
        expires_in=expires_in,
        user=UserRead(
            id=str(user.id),
            full_name=user.full_name,
            email=user.email,
            role=user.role,
            is_active=user.is_active,
        ),
    )


@router.post("/logout", status_code=204)
def logout() -> Response:
    return Response(status_code=204)


@router.get("/me", response_model=UserRead)
def current_user(user: User = Depends(get_current_user)) -> UserRead:
    return UserRead(
        id=str(user.id),
        full_name=user.full_name,
        email=user.email,
        role=user.role,
        is_active=user.is_active,
    )
