"""Tenant schemas."""
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator

from app.db.models.line_of_business import LOBType
import re


class TenantResponse(BaseModel):
    """Schema for tenant in API responses."""
    tenant_id: int
    name: str
    slug: str
    plan: str
    is_active: bool
    max_users: int
    max_mailboxes: int
    max_contacts: int
    max_campaigns: int
    max_leads: int
    created_at: datetime

    class Config:
        from_attributes = True


class TenantBrief(BaseModel):
    """Minimal tenant info embedded in user responses."""
    tenant_id: int
    name: str
    slug: str
    plan: str

    class Config:
        from_attributes = True


class SignupRequest(BaseModel):
    """Schema for self-service signup."""
    email: EmailStr = Field(..., description="User email address")
    password: str = Field(..., min_length=8, description="Password (min 8 chars, 1 uppercase, 1 number, 1 special)")
    full_name: str = Field(..., min_length=1, max_length=255, description="Full name")
    company_name: str = Field(..., min_length=1, max_length=255, description="Company/organization name")
    # Must be true. Defaults to False (not required) so a missing value gets the
    # endpoint's clear 400 message instead of a generic 422 validation error.
    accept_terms: bool = Field(False, description="User accepted the Terms of Service and Privacy Policy")
    # What the new workspace sells (CR-003). Picks the default line of business and
    # its lead sources. Omitted -> staffing, so older clients keep working.
    business_type: LOBType = Field(LOBType.STAFFING, description="Business type: staffing, rcm, software_dev, ai_services, digital_marketing or custom")
    # Required for business_type=custom: drives that account's news-signal queries.
    target_customers: Optional[str] = Field(None, max_length=200, description="Who the business sells to (custom type only)")

    @field_validator("email", mode="before")
    @classmethod
    def strip_email(cls, v):
        return v.strip() if isinstance(v, str) else v

    @field_validator("email")
    @classmethod
    def lowercase_email(cls, v: str) -> str:
        # Stored and compared lowercase so case variants can't open a second account.
        return str(v).lower()

    @field_validator("password")
    @classmethod
    def password_strength(cls, v: str) -> str:
        if not any(c.isupper() for c in v):
            raise ValueError("Password must contain at least one uppercase letter")
        if not any(c.isdigit() for c in v):
            raise ValueError("Password must contain at least one number")
        special_chars = set("!@#$%^&*()_+-=[]{}|;:',.<>?/~`")
        if not any(c in special_chars for c in v):
            raise ValueError("Password must contain at least one special character (!@#$%^&*...)")
        return v

    @model_validator(mode="after")
    def custom_needs_target_customers(self):
        if self.business_type == LOBType.CUSTOM:
            from app.core.lob_defaults import normalize_target_customers
            who = normalize_target_customers(self.target_customers or "")
            if len(who) < 3:
                raise ValueError("Tell us who you sell to (at least 3 characters)")
            self.target_customers = who
        else:
            self.target_customers = None  # only meaningful for custom
        return self

    @staticmethod
    def slugify(name: str) -> str:
        """Convert company name to URL-safe slug."""
        slug = name.lower().strip()
        slug = re.sub(r'[^a-z0-9\s-]', '', slug)
        slug = re.sub(r'[\s-]+', '-', slug)
        slug = slug.strip('-')
        return slug[:100] if slug else "org"


class SignupResponse(BaseModel):
    """Response after successful signup."""
    message: str
    user_id: int


class VerifyResponse(BaseModel):
    """Response after email verification."""
    message: str
    verified: bool
