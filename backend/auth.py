import os
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, Optional

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerificationError, VerifyMismatchError
from dotenv import load_dotenv
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer

from backend.database import get_db_connection

# ============================================================
# 1. ENVIRONMENT CONFIGURATION
# ============================================================

BASE_DIR = Path(__file__).resolve().parent.parent
ENV_FILE = BASE_DIR / ".env"

if ENV_FILE.exists():
    load_dotenv(dotenv_path=ENV_FILE, override=True)

JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY")
JWT_ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "480"))

if not JWT_SECRET_KEY:
    raise ValueError(
        f"JWT_SECRET_KEY not found in environment configuration ({ENV_FILE})."
    )

# ============================================================
# 2. SECURITY PRIMITIVES & SCHEMES
# ============================================================

# OAuth2 scheme for extracting Bearer tokens from Authorization headers
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/users/login")

# Argon2id password hasher (RFC 9106 recommended parameters)
hasher = PasswordHasher(
    time_cost=3,
    memory_cost=65536,
    parallelism=4
)


# ============================================================
# 3. PASSWORD HASHING AND VERIFICATION
# ============================================================

def hash_password(password: str) -> str:
    """
    Hash a plaintext password using Argon2id.
    """
    if not password:
        raise ValueError("Password cannot be empty.")
    return hasher.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """
    Verify a plaintext password against an Argon2id hash.
    Returns True if valid, False otherwise.
    """
    if not plain_password or not hashed_password:
        return False
    try:
        return hasher.verify(hashed_password, plain_password)
    except (VerifyMismatchError, VerificationError):
        return False
    except Exception:
        return False


# ============================================================
# 4. JWT TOKEN GENERATION AND VALIDATION
# ============================================================

def create_access_token(
    data: Dict[str, Any],
    expires_delta: Optional[timedelta] = None
) -> str:
    """
    Generate a signed JWT access token with expiration.
    """
    to_encode = data.copy()
    now = datetime.now(timezone.utc)

    if expires_delta is not None:
        expire = now + expires_delta
    else:
        expire = now + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)

    to_encode.update({
        "exp": expire,
        "iat": now
    })

    encoded_jwt = jwt.encode(
        to_encode,
        JWT_SECRET_KEY,
        algorithm=JWT_ALGORITHM
    )

    return encoded_jwt


def decode_access_token(token: str) -> Dict[str, Any]:
    """
    Decode and verify a JWT access token.
    Raises HTTPException(401) on expiration or invalid signature.
    """
    try:
        payload = jwt.decode(
            token,
            JWT_SECRET_KEY,
            algorithms=[JWT_ALGORITHM]
        )
        return payload

    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token has expired",
            headers={"WWW-Authenticate": "Bearer"}
        )

    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"}
        )


# ============================================================
# 5. FASTAPI DEPENDENCY: GET CURRENT USER
# ============================================================

def get_current_user(token: str = Depends(oauth2_scheme)) -> Dict[str, Any]:
    """
    FastAPI dependency to authenticate requests using JWT Bearer tokens.
    Retrieves the corresponding user record from PostgreSQL.
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"}
    )

    payload = decode_access_token(token)

    user_id = payload.get("sub")
    if user_id is None:
        raise credentials_exception

    try:
        user_id_int = int(user_id)
    except (ValueError, TypeError):
        raise credentials_exception

    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        cursor.execute(
            """
            SELECT id, name, email, preferred_language, role, created_at
            FROM users
            WHERE id = %s;
            """,
            (user_id_int,)
        )

        user_row = cursor.fetchone()

        if user_row is None:
            raise credentials_exception

        return {
            "id": user_row[0],
            "name": user_row[1],
            "email": user_row[2],
            "preferred_language": user_row[3],
            "role": user_row[4],
            "created_at": user_row[5]
        }

    finally:
        cursor.close()
        connection.close()


# ============================================================
# 6. ROLE-BASED ACCESS CONTROL (RBAC) DEPENDENCIES
# ============================================================

def require_roles(*allowed_roles: str):
    """
    Factory dependency ensuring the authenticated caller possesses
    one of the specified roles, authoritative from PostgreSQL.
    """
    def role_checker(current_user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
        user_role = current_user.get("role")
        if user_role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access forbidden: Requires one of the following roles: {', '.join(allowed_roles)}"
            )
        return current_user

    return role_checker


def get_current_admin_user(
    current_user: Dict[str, Any] = Depends(get_current_user)
) -> Dict[str, Any]:
    """
    Dependency ensuring the authenticated caller possesses the Admin role.
    Raises HTTP 403 Forbidden for non-administrators.
    """
    if current_user.get("role") != "Admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access forbidden: Administrator privileges required."
        )
    return current_user


def get_current_lawyer_user(
    current_user: Dict[str, Any] = Depends(get_current_user)
) -> Dict[str, Any]:
    """
    Dependency ensuring the authenticated caller possesses the Lawyer role.
    Note: Lawyer verification is separate from role assignment.
    Raises HTTP 403 Forbidden for non-lawyers.
    """
    if current_user.get("role") != "Lawyer":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access forbidden: Lawyer privileges required."
        )
    return current_user

