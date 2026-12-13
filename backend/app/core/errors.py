class AppError(Exception):
    status_code = 400
    code = "application_error"

    def __init__(self, message: str):
        self.message = message
        super().__init__(message)


class AuthenticationError(AppError):
    status_code = 401
    code = "authentication_error"


class ForbiddenError(AppError):
    status_code = 403
    code = "forbidden"


class NotFoundError(AppError):
    status_code = 404
    code = "not_found"


class ConflictError(AppError):
    status_code = 409
    code = "conflict"


class InvalidInputError(AppError):
    status_code = 422
    code = "invalid_input"
