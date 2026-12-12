from sqlalchemy.orm import Session

from app.core.errors import AuthenticationError
from app.core.security import create_access_token, verify_password
from app.models import User
from app.repositories.user_repository import UserRepository


class AuthService:
    def __init__(self, session: Session):
        self.users = UserRepository(session)

    def login(self, email: str, password: str) -> tuple[User, str, int]:
        user = self.users.get_by_email(email)
        if not user or not user.is_active or not verify_password(password, user.hashed_password):
            raise AuthenticationError("Invalid email or password")
        token, expires_in = create_access_token(user.id)
        return user, token, expires_in
