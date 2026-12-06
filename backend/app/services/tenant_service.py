"""Tenant creation and management service."""
import re
from typing import Optional

from sqlalchemy.orm import Session
import structlog

from app.core.plans import PLAN_MATRIX, DEFAULT_PLAN
from app.db.models.tenant import Tenant, TenantPlan

logger = structlog.get_logger()


def generate_unique_slug(company_name: str, db: Session) -> str:
    """Generate a unique slug from a company name.

    Args:
        company_name: The raw company name.
        db: Database session to check for collisions.

    Returns:
        A unique URL-safe slug string.
    """
    slug = company_name.lower().strip()
    slug = re.sub(r'[^a-z0-9\s-]', '', slug)
    slug = re.sub(r'[\s-]+', '-', slug)
    slug = slug.strip('-')[:100]
    if not slug:
        slug = "org"

    base_slug = slug
    counter = 2
    while db.query(Tenant).filter(Tenant.slug == slug).first() is not None:
        slug = f"{base_slug}-{counter}"
        counter += 1

    return slug


def build_default_lob(
    tenant_id: int,
    tenant_slug: str,
    lob_type: str,
    target_customers: Optional[str] = None,
):
    """The tenant's default line of business, with that type's default configs.

    Same configs the startup seeder (main._seed_default_lobs) and the super-admin
    provisioning (admin_tenants) apply. A custom type gets its lead_source_config
    from the "Who do you sell to?" answer (lob_defaults.custom_lead_source_config).
    Returns an unsaved LineOfBusiness; the caller adds and commits it.
    """
    import json
    from app.core.lob_defaults import (
        LOB_DEFAULT_CONFIGS, LOB_TYPE_META, TENANT_PROMPT_PROFILES, custom_lead_source_config,
    )
    from app.db.models.line_of_business import LineOfBusiness, LOBType

    lob_enum = LOBType(lob_type)  # raises ValueError for an unknown type
    lob_type = lob_enum.value
    meta = LOB_TYPE_META.get(lob_type, {})
    defaults = LOB_DEFAULT_CONFIGS.get(lob_type, {})

    if lob_type == LOBType.CUSTOM.value:
        lead_source_config = custom_lead_source_config(target_customers or "")
        description = f"Sells to: {lead_source_config['target_customers']}"
    else:
        lead_source_config = defaults.get("lead_source_config")
        description = meta.get("description", "")

    prompt_profile = TENANT_PROMPT_PROFILES.get(tenant_slug, {}).get(lob_type)

    def _dump(value):
        return json.dumps(value) if value else None

    label = meta.get("label", lob_type.replace("_", " ").title())
    return LineOfBusiness(
        tenant_id=tenant_id,
        name=label,
        slug=re.sub(r"[^a-z0-9]+", "-", label.lower()).strip("-")[:100] or lob_type,
        lob_type=lob_enum,
        description=description,
        is_default=True,
        color=meta.get("default_color"),
        icon=meta.get("default_icon"),
        lead_source_config=_dump(lead_source_config),
        icp_config=_dump(defaults.get("icp_config")),
        business_rules=_dump(defaults.get("business_rules")),
        prompt_profile=_dump(prompt_profile),
    )


def create_tenant_for_signup(
    company_name: str,
    db: Session,
    business_type: str = "staffing",
    target_customers: Optional[str] = None,
) -> Tenant:
    """Create a new Free tenant for self-service signup.

    The tenant, its default line of business (`business_type`) and the matching
    TenantLOBAssignment are committed together, so a new workspace always has the
    business type the visitor picked. (Before CR-003 signup created no line of
    business and the startup seeder later gave every new tenant Staffing.)

    The `max_*` limit columns are left at 0, which `limits_for_tenant` reads as "use
    the plan's number" — so the workspace gets Free's limits now and the paid tier's
    limits the moment it upgrades. (Until 2026-11 this copied Free's numbers into the
    row, and those explicit values kept overriding the plan after a Stripe upgrade: a
    paying Max customer stayed capped at 1 mailbox. Before 2026-09, 0 meant "locked".)

    Args:
        company_name: The company name from the signup form.
        db: Database session.

    Returns:
        The created Tenant record.
    """
    slug = generate_unique_slug(company_name, db)

    free = PLAN_MATRIX[DEFAULT_PLAN]
    tenant = Tenant(
        name=company_name,
        slug=slug,
        plan=TenantPlan(DEFAULT_PLAN),
        # 0 = follow the plan (see limits_for_tenant). Never copy a tier's numbers here.
        max_users=0,
        max_mailboxes=0,
        max_contacts=0,
        max_campaigns=0,
        max_leads=0,
        max_lobs=0,
        monthly_price_cents=free.monthly_price_cents,
    )
    db.add(tenant)
    db.flush()  # assigns tenant_id without committing

    from app.db.models.line_of_business import LOBType
    from app.db.models.tenant_lob_assignment import TenantLOBAssignment
    lob = build_default_lob(tenant.tenant_id, slug, business_type, target_customers)
    db.add(lob)
    db.add(TenantLOBAssignment(tenant_id=tenant.tenant_id, lob_type=LOBType(business_type).value, assigned_by="signup"))
    db.commit()
    db.refresh(tenant)

    # Every tenant gets its own CRM pipeline stages up front.
    try:
        from app.services.deal_automation import ensure_deal_stages
        if ensure_deal_stages(db, tenant.tenant_id):
            db.commit()
    except Exception as e:
        logger.warning("Failed to seed deal stages for new tenant", tenant_id=tenant.tenant_id, error=str(e))

    logger.info("Created tenant", tenant_id=tenant.tenant_id, name=company_name, slug=slug,
                business_type=business_type)
    return tenant
