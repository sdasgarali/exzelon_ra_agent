"""Authentication endpoints."""
from typing import Optional
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, status, Request, Query
from fastapi.security import OAuth2PasswordRequestForm
from pydantic import BaseModel, EmailStr
from sqlalchemy.orm import Session
from app.api.deps import get_db, get_current_active_user
from app.api.deps.auth import role_value, oauth2_scheme
from app.api.deps.plan_limits import check_plan_limit
from app.core.security import verify_password, get_password_hash, create_access_token, create_refresh_token, decode_access_token
from app.core.config import settings
from app.core.rate_limiter import limiter
from app.db.models.user import User, UserRole
from app.db.models.login_history import LoginHistory
from app.schemas.user import UserCreate, UserResponse, Token, ForgotPasswordRequest, ResetPasswordRequest
from app.schemas.tenant import SignupRequest, SignupResponse, VerifyResponse
from app.services.audit_helper import write_audit_log, get_client_ip
router = APIRouter(prefix="/auth", tags=["Authentication"])

# Lockout constants
MAX_FAILED_ATTEMPTS = 5
LOCKOUT_DURATION_MINUTES = 15

# ── Self-signup abuse guards ─────────────────────────────────────────────────
# Each signup creates a tenant with a fresh credit allowance, so throwaway
# addresses and mailbox aliases are a direct way to farm free credits.
# Extend via the BLOCKED_SIGNUP_DOMAINS setting (comma-separated).
DISPOSABLE_EMAIL_DOMAINS = frozenset({
    "10minutemail.com", "10minutemail.net", "1secmail.com", "1secmail.net", "1secmail.org",
    "burnermail.io", "discard.email", "dispostable.com", "emailondeck.com", "fakeinbox.com",
    "getairmail.com", "getnada.com", "grr.la", "guerrillamail.biz", "guerrillamail.com",
    "guerrillamail.de", "guerrillamail.info", "guerrillamail.net", "guerrillamail.org",
    "guerrillamailblock.com", "mailcatch.com", "maildrop.cc", "mailinator.com",
    "mailinator.net", "mailnesia.com", "mintemail.com", "moakt.com", "mohmal.com",
    "mytemp.email", "nada.email", "sharklasers.com", "spamgourmet.com", "temp-mail.io",
    "temp-mail.org", "tempail.com", "tempmail.com", "tempmail.net", "tempmailo.com",
    "tempr.email", "throwawaymail.com", "trashmail.com", "trashmail.de", "trashmail.net",
    "yopmail.com", "yopmail.fr", "yopmail.net",
})
_GMAIL_DOMAINS = frozenset({"gmail.com", "googlemail.com"})


def _blocked_signup_domains() -> frozenset:
    extra = {d.strip().lower().lstrip("@") for d in (settings.BLOCKED_SIGNUP_DOMAINS or "").split(",") if d.strip()}
    return DISPOSABLE_EMAIL_DOMAINS | extra


def is_disposable_email_domain(email: str) -> bool:
    """True when the address is on a blocked (disposable) domain or a subdomain of one."""
    domain = (email or "").rsplit("@", 1)[-1].strip().lower()
    blocked = _blocked_signup_domains()
    return any(domain == d or domain.endswith("." + d) for d in blocked)


def normalize_mailbox(email: str) -> str:
    """Canonical mailbox for duplicate detection.

    Lowercases, drops a ``+tag`` on every domain, and for Gmail also removes dots
    and folds googlemail.com into gmail.com — so ``J.Doe+x@GoogleMail.com`` and
    ``jdoe@gmail.com`` are the same person.
    """
    local, _, domain = (email or "").strip().lower().rpartition("@")
    local = local.split("+", 1)[0]
    if domain in _GMAIL_DOMAINS:
        local = local.replace(".", "")
        domain = "gmail.com"
    return f"{local}@{domain}"


def _find_user_with_same_mailbox(db: Session, email: str) -> Optional[User]:
    """Existing user whose address normalises to the same mailbox as ``email``."""
    from sqlalchemy import func, or_
    target = normalize_mailbox(email)
    local, _, domain = target.rpartition("@")
    if not local:
        return None
    domains = _GMAIL_DOMAINS if domain in _GMAIL_DOMAINS else {domain}
    lowered = func.lower(User.email)
    candidates = db.query(User).filter(
        lowered.startswith(local[0], autoescape=True),
        or_(*[lowered.endswith("@" + d, autoescape=True) for d in domains]),
    ).all()
    for u in candidates:
        if normalize_mailbox(u.email) == target:
            return u
    return None


def _record_login(db: Session, *, email: str, success: bool, user: User = None,
                   failure_reason: str = None, ip: str = None, ua: str = None):
    """Record a login attempt in login_history."""
    entry = LoginHistory(
        tenant_id=user.tenant_id if user else None,
        user_id=user.user_id if user else None,
        email_attempted=email,
        success=success,
        failure_reason=failure_reason,
        ip_address=ip,
        user_agent=ua,
    )
    db.add(entry)


@router.post("/login", response_model=Token)
@limiter.limit("5/minute")
async def login(
    request: Request,
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db)
):
    """Authenticate user and return JWT token."""
    ip = get_client_ip(request)
    ua = (request.headers.get("User-Agent") or "")[:500]
    email = form_data.username

    user = db.query(User).filter(User.email == email).first()
    if user is None and email and email.strip().lower() != email:
        # Signup now stores addresses lowercase; accept any casing at login.
        user = db.query(User).filter(User.email == email.strip().lower()).first()

    # Check if account is locked
    if user and user.locked_until and user.locked_until > datetime.utcnow():
        _record_login(db, email=email, success=False, user=user,
                       failure_reason="locked", ip=ip, ua=ua)
        db.commit()
        raise HTTPException(
            status_code=423,
            detail="Account locked due to too many failed attempts. Contact Super Admin to unlock your account.",
        )

    # Check credentials
    if not user or not verify_password(form_data.password, user.password_hash):
        if user:
            user.failed_login_count = (user.failed_login_count or 0) + 1
            if user.failed_login_count >= MAX_FAILED_ATTEMPTS:
                user.locked_until = datetime.utcnow() + timedelta(minutes=LOCKOUT_DURATION_MINUTES)
        _record_login(db, email=email, success=False, user=user,
                       failure_reason="invalid_credentials", ip=ip, ua=ua)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        _record_login(db, email=email, success=False, user=user,
                       failure_reason="inactive", ip=ip, ua=ua)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Inactive user account"
        )

    # Check email verification (skip for pre-existing users without tenant)
    if not user.is_verified and user.tenant_id is not None:
        _record_login(db, email=email, success=False, user=user,
                       failure_reason="unverified", ip=ip, ua=ua)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Email not verified. Check your inbox for the verification link."
        )

    # Success — reset lockout counters
    user.failed_login_count = 0
    user.locked_until = None
    user.last_login_at = datetime.utcnow()

    _record_login(db, email=email, success=True, user=user, ip=ip, ua=ua)
    write_audit_log(db, tenant_id=user.tenant_id or 0, entity_type="auth",
                    entity_id=user.user_id, action="login_success",
                    changed_by=user.email, notes=f"IP: {ip}")
    db.commit()

    # Build token with tenant context
    token_data = {
        "sub": user.email,
        "role": role_value(user) or None,
        "tenant_id": user.tenant_id,
        "plan": user.tenant.plan.value if user.tenant else None,
    }

    access_token = create_access_token(
        data=token_data,
        expires_delta=timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    refresh_token = create_refresh_token(
        data=token_data,
        expires_delta=timedelta(minutes=settings.REFRESH_TOKEN_EXPIRE_MINUTES)
    )

    from app.api.deps.auth import effective_base_role
    user.base_role = effective_base_role(user, None, db)
    return Token(
        access_token=access_token,
        refresh_token=refresh_token,
        user=UserResponse.model_validate(user)
    )


@router.post("/signup", response_model=SignupResponse, status_code=status.HTTP_201_CREATED)
@limiter.limit("5/hour")
async def signup(
    request: Request,
    data: SignupRequest,
    db: Session = Depends(get_db),
):
    """Self-service signup: create tenant + admin user + send verification email."""
    from app.services.tenant_service import create_tenant_for_signup
    from app.services.email_verification import send_verification_email

    if data.accept_terms is not True:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You must accept the Terms of Service and Privacy Policy",
        )

    # data.email is already validated and lowercased by SignupRequest.
    if is_disposable_email_domain(data.email):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please sign up with a permanent work email address.",
        )

    # Check if email already exists — exact match, any case, or the same mailbox
    # behind a +tag / Gmail-dot alias.
    from sqlalchemy import func
    existing = db.query(User).filter(func.lower(User.email) == data.email).first()
    if existing or _find_user_with_same_mailbox(db, data.email):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered"
        )

    # Create tenant
    tenant = create_tenant_for_signup(
        data.company_name, db,
        business_type=data.business_type.value,
        target_customers=data.target_customers,
    )

    # Create user as admin of the new tenant (unverified)
    user = User(
        email=data.email,
        password_hash=get_password_hash(data.password),
        full_name=data.full_name,
        role=UserRole.ADMIN,
        tenant_id=tenant.tenant_id,
        is_active=True,
        is_verified=False,
        terms_accepted_at=datetime.utcnow(),
        terms_version=(settings.TERMS_VERSION or "").strip()[:50] or None,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    ip = get_client_ip(request)
    write_audit_log(db, tenant_id=tenant.tenant_id, entity_type="auth",
                    entity_id=user.user_id, action="signup",
                    changed_by=user.email, notes=f"company={data.company_name}, business_type={data.business_type.value}, IP: {ip}")
    db.commit()

    # Send verification email
    send_verification_email(user, db)

    return SignupResponse(
        message="Verification email sent. Check your inbox.",
        user_id=user.user_id,
    )


@router.get("/verify", response_model=VerifyResponse)
async def verify_email(
    token: str = Query(..., description="Verification token from email"),
    db: Session = Depends(get_db),
):
    """Verify user email address via token link."""
    from app.services.email_verification import verify_user_email

    success = verify_user_email(token, db)
    if not success:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired verification link. Please request a new one."
        )

    return VerifyResponse(message="Email verified successfully!", verified=True)


class ResendRequest(BaseModel):
    email: EmailStr


@router.post("/resend-verification")
@limiter.limit("3/hour")
async def resend_verification(
    request: Request,
    data: ResendRequest,
    db: Session = Depends(get_db),
):
    """Resend verification email. Returns 200 regardless to prevent email enumeration."""
    from app.services.email_verification import send_verification_email

    user = db.query(User).filter(User.email == data.email, User.is_verified == False).first()
    if user:
        send_verification_email(user, db)

    return {"message": "If that email is registered and unverified, a new verification link has been sent."}


@router.post("/register", response_model=UserResponse)
async def register(
    user_in: UserCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    """Create a new user within the current tenant (admin use only).

    NOTE: This is NOT for self-service signup. Use /auth/signup for that.
    This endpoint requires authentication and creates users within the
    caller's tenant with the lowest (recruiter) role.
    """
    # Team seats are not sold: only a super admin may add users to a tenant.
    if current_user.role != UserRole.SUPER_ADMIN:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only a super admin can add users")

    check_plan_limit(db, current_user.tenant_id, "users")

    # Check if email exists
    existing_user = db.query(User).filter(User.email == user_in.email).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered"
        )

    # SECURITY FIX: Ignore role from request body -- always create as recruiter (lowest role)
    user = User(
        email=user_in.email,
        password_hash=get_password_hash(user_in.password),
        full_name=user_in.full_name,
        role=UserRole.RECRUITER,
        tenant_id=current_user.tenant_id,
        is_active=True,
        is_verified=True,  # Admin-created users are pre-verified
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    return UserResponse.model_validate(user)


@router.get("/me", response_model=UserResponse)
async def get_me(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Get current authenticated user."""
    from app.api.deps.auth import effective_base_role
    current_user.base_role = effective_base_role(current_user, None, db)
    return UserResponse.model_validate(current_user)


class NotificationPreferencesUpdate(BaseModel):
    """Self-service notification master toggles. Only fields provided are changed."""
    notify_inapp_enabled: Optional[bool] = None
    notify_email_enabled: Optional[bool] = None


@router.patch("/me/notification-preferences", response_model=UserResponse)
async def update_my_notification_preferences(
    body: NotificationPreferencesUpdate,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Update the CURRENT user's own notification preferences (in-app bell / email).

    Self-service: any active user may toggle only their own two master switches.
    """
    if body.notify_inapp_enabled is not None:
        current_user.notify_inapp_enabled = body.notify_inapp_enabled
    if body.notify_email_enabled is not None:
        current_user.notify_email_enabled = body.notify_email_enabled
    db.commit()
    db.refresh(current_user)
    from app.api.deps.auth import effective_base_role
    current_user.base_role = effective_base_role(current_user, None, db)
    return UserResponse.model_validate(current_user)


class RefreshRequest(BaseModel):
    refresh_token: str


@router.post("/refresh", response_model=Token)
async def refresh_token(
    data: RefreshRequest,
    db: Session = Depends(get_db),
):
    """Exchange a valid refresh token for a new access + refresh token pair."""
    payload = decode_access_token(data.refresh_token)
    if not payload or payload.get("type") != "refresh":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token",
        )

    email = payload.get("sub")
    if not email:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid refresh token",
        )

    user = db.query(User).filter(User.email == email).first()
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found or inactive",
        )

    token_data = {
        "sub": user.email,
        "role": role_value(user) or None,
        "tenant_id": user.tenant_id,
        "plan": user.tenant.plan.value if user.tenant else None,
    }
    new_access = create_access_token(
        data=token_data,
        expires_delta=timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES),
    )
    new_refresh = create_refresh_token(
        data=token_data,
        expires_delta=timedelta(minutes=settings.REFRESH_TOKEN_EXPIRE_MINUTES),
    )

    return Token(
        access_token=new_access,
        refresh_token=new_refresh,
        user=UserResponse.model_validate(user),
    )


@router.post("/forgot-password")
@limiter.limit("5/hour")
async def forgot_password(
    request: Request,
    data: ForgotPasswordRequest,
    db: Session = Depends(get_db),
):
    """Request a password reset email. Always returns 200 to prevent email enumeration."""
    from app.services.password_reset import generate_and_send_reset

    generate_and_send_reset(data.email, db)
    return {"message": "If an account exists with that email, a password reset link has been sent."}


@router.post("/reset-password")
@limiter.limit("10/hour")
async def reset_password_endpoint(
    request: Request,
    data: ResetPasswordRequest,
    db: Session = Depends(get_db),
):
    """Reset password using token from email link."""
    from app.services.password_reset import reset_password

    success, message = reset_password(data.token, data.new_password, db)
    if not success:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=message)
    return {"message": message}


@router.post("/logout")
async def logout(
    current_user: User = Depends(get_current_active_user),
    token: str = Depends(oauth2_scheme),
):
    """Logout: revoke this access token so it can't be replayed (ELR-027)."""
    from datetime import datetime, timezone
    from app.core.token_blacklist import revoke
    payload = decode_access_token(token) or {}
    jti = payload.get("jti")
    exp = payload.get("exp")
    if jti and exp:
        ttl = int(exp - datetime.now(timezone.utc).timestamp())
        revoke(jti, ttl)
    return {"message": "Successfully logged out"}
