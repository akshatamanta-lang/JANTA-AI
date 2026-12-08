import re
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from pydantic import BaseModel

from backend.auth import (
    create_access_token,
    get_current_admin_user,
    get_current_user,
    hash_password,
    verify_password
)
from backend.database import get_db_connection

router = APIRouter(
    prefix="/users",
    tags=["Users"]
)

EMAIL_REGEX = re.compile(r"^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$")


# ============================================================
# REQUEST & RESPONSE MODELS
# ============================================================

class UserCreate(BaseModel):
    name: str
    email: str
    password: str
    preferred_language: str = "Kannada"


class UserProfileUpdate(BaseModel):
    name: Optional[str] = None
    preferred_language: Optional[str] = None


# ============================================================
# 1. USER REGISTRATION
# ============================================================

@router.post("/", status_code=status.HTTP_201_CREATED)
def register_user(user: UserCreate):
    name = user.name.strip()
    email = user.email.strip().lower()
    password = user.password

    if not name or len(name) < 2:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Name must be at least 2 characters long."
        )

    if not email or not EMAIL_REGEX.match(email):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid email address format."
        )

    if not password or len(password) < 8:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must be at least 8 characters long."
        )

    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        # Check if email is already registered
        cursor.execute(
            "SELECT id FROM users WHERE LOWER(email) = %s;",
            (email,)
        )
        if cursor.fetchone() is not None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="A user with this email address already exists."
            )

        # Hash password using Argon2id
        hashed_password = hash_password(password)

        # Registration strictly assigns 'Citizen' role regardless of any client input
        cursor.execute(
            """
            INSERT INTO users
            (name, email, password_hash, preferred_language, role)
            VALUES (%s, %s, %s, %s, 'Citizen')
            RETURNING id, name, email, preferred_language, role, created_at;
            """,
            (
                name,
                email,
                hashed_password,
                user.preferred_language.strip() if user.preferred_language else "Kannada"
            )
        )

        new_user = cursor.fetchone()
        connection.commit()

        return {
            "message": "User created successfully",
            "user": {
                "id": new_user[0],
                "name": new_user[1],
                "email": new_user[2],
                "preferred_language": new_user[3],
                "role": new_user[4],
                "created_at": new_user[5]
            }
        }

    except HTTPException:
        connection.rollback()
        raise

    except Exception as e:
        connection.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Registration failed: {str(e)}"
        )

    finally:
        cursor.close()
        connection.close()


# ============================================================
# 2. USER LOGIN (OAuth2 Form Compatible)
# ============================================================

@router.post("/login")
def login_user(form_data: OAuth2PasswordRequestForm = Depends()):
    email = form_data.username.strip().lower()
    password = form_data.password

    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid email or password",
        headers={"WWW-Authenticate": "Bearer"}
    )

    if not email or not password:
        raise credentials_exception

    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        cursor.execute(
            """
            SELECT id, name, email, password_hash, preferred_language, role
            FROM users
            WHERE LOWER(email) = %s;
            """,
            (email,)
        )

        user_row = cursor.fetchone()

        if user_row is None:
            raise credentials_exception

        user_id = user_row[0]
        user_name = user_row[1]
        user_email = user_row[2]
        stored_hash = user_row[3]
        user_language = user_row[4]
        user_role = user_row[5]

        # Verify password using Argon2id
        if not verify_password(password, stored_hash):
            raise credentials_exception

        # Generate JWT access token
        access_token = create_access_token(
            data={"sub": str(user_id), "email": user_email}
        )

        return {
            "access_token": access_token,
            "token_type": "bearer",
            "user": {
                "id": user_id,
                "name": user_name,
                "email": user_email,
                "preferred_language": user_language,
                "role": user_role
            }
        }

    finally:
        cursor.close()
        connection.close()


# ============================================================
# 3. CURRENT USER PROFILE
# ============================================================

@router.get("/me")
def get_current_user_profile(current_user: dict = Depends(get_current_user)):
    """
    Returns the authenticated user's safe profile.
    """
    return {
        "user": current_user
    }


@router.put("/me")
def update_current_user_profile(
    profile_update: UserProfileUpdate,
    current_user: dict = Depends(get_current_user)
):
    """
    Update permitted profile fields (name, preferred_language).
    Protected fields (id, email, password_hash, created_at) cannot be modified.
    """
    new_name = profile_update.name.strip() if profile_update.name is not None else None
    new_language = (
        profile_update.preferred_language.strip()
        if profile_update.preferred_language is not None
        else None
    )

    if new_name is not None and len(new_name) < 2:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Name must be at least 2 characters long."
        )

    if new_name is None and new_language is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No valid fields provided for update."
        )

    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        cursor.execute(
            """
            UPDATE users
            SET name = COALESCE(%s, name),
                preferred_language = COALESCE(%s, preferred_language)
            WHERE id = %s
            RETURNING id, name, email, preferred_language, role, created_at;
            """,
            (new_name, new_language, current_user["id"])
        )

        updated_user = cursor.fetchone()
        connection.commit()

        return {
            "message": "Profile updated successfully",
            "user": {
                "id": updated_user[0],
                "name": updated_user[1],
                "email": updated_user[2],
                "preferred_language": updated_user[3],
                "role": updated_user[4],
                "created_at": updated_user[5]
            }
        }

    except Exception as e:
        connection.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Profile update failed: {str(e)}"
        )

    finally:
        cursor.close()
        connection.close()


# ============================================================
# 4. RESTRICTED USER LISTING (ADMIN ONLY)
# ============================================================

@router.get("/")
def get_users(current_user: dict = Depends(get_current_admin_user)):
    """
    Protected user listing. Requires Administrator privileges.
    Never exposes password_hash.
    """
    connection = get_db_connection()
    cursor = connection.cursor()

    try:
        cursor.execute(
            """
            SELECT id, name, email, preferred_language, role, created_at
            FROM users
            ORDER BY id;
            """
        )

        users = cursor.fetchall()

        return {
            "users": [
                {
                    "id": user[0],
                    "name": user[1],
                    "email": user[2],
                    "preferred_language": user[3],
                    "role": user[4],
                    "created_at": user[5]
                }
                for user in users
            ]
        }

    finally:
        cursor.close()
        connection.close()
