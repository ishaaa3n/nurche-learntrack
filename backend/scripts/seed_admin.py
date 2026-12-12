import argparse
import os

from sqlalchemy import select

from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models import User, UserRole


def main() -> None:
    parser = argparse.ArgumentParser(description="Create the initial Nurche administrator account.")
    parser.add_argument("--name", default=os.getenv("ADMIN_NAME"))
    parser.add_argument("--email", default=os.getenv("ADMIN_EMAIL"))
    parser.add_argument("--password", default=os.getenv("ADMIN_PASSWORD"))
    args = parser.parse_args()
    if not args.name or not args.email or not args.password:
        parser.error("provide --name, --email, and --password (or matching ADMIN_* environment variables)")

    with SessionLocal() as session:
        existing = session.scalar(select(User).where(User.email == args.email.lower()))
        if existing:
            parser.error("a user with this email already exists")
        session.add(
            User(
                full_name=args.name,
                email=args.email.lower(),
                hashed_password=hash_password(args.password),
                role=UserRole.ADMIN,
                is_active=True,
            )
        )
        session.commit()
    print(f"Created administrator {args.email.lower()}")


if __name__ == "__main__":
    main()
