"""First-party analytics for the public marketing site (landing page CRO, CR-002).

`POST /marketing/events` — public, unauthenticated collector the marketing pages call
for page views, CTA clicks, scroll depth and the signup funnel.
`GET /marketing/metrics` — super-admin conversion report built from those events.

Privacy: nothing stored identifies a person (no IP, no user agent; see
`db/models/marketing_event.py`). The client IP is used only by the in-memory rate
limiter. Requests from bots and headless browsers (crawlers, Lighthouse, Playwright)
are accepted with 204 but not stored, so test runs and audits don't skew the numbers.
"""
import re
from datetime import datetime, timedelta
from typing import Literal, Optional
from urllib.parse import urlparse

import structlog
from fastapi import APIRouter, Depends, Query, Request, Response
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import distinct, func
from sqlalchemy.orm import Session

from app.api.deps.auth import UserRole, require_role
from app.api.deps.database import get_db
from app.core.rate_limiter import limiter
from app.db.models.marketing_event import MARKETING_EVENT_TYPES, MarketingEvent

logger = structlog.get_logger()

router = APIRouter(prefix="/marketing", tags=["Marketing analytics"])

super_admin_dep = require_role([UserRole.SUPER_ADMIN])

_BOT_UA = re.compile(r"bot|crawl|spider|slurp|headless|lighthouse|playwright|puppeteer|pingdom|uptime", re.I)
_UUID = re.compile(r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")
_POSITION = re.compile(r"^[a-z0-9][a-z0-9-]{0,59}$")

EventName = Literal["page_view", "cta_click", "scroll_depth", "signup_start", "signup_complete"]
assert set(EventName.__args__) == set(MARKETING_EVENT_TYPES)  # keep model + API in step


class MarketingEventIn(BaseModel):
    event: EventName
    path: str = Field(..., min_length=1, max_length=200)
    session_id: str
    position: Optional[str] = None
    referrer: Optional[str] = Field(None, max_length=2000)
    utm_source: Optional[str] = Field(None, max_length=100)
    utm_medium: Optional[str] = Field(None, max_length=100)
    utm_campaign: Optional[str] = Field(None, max_length=100)
    device: Optional[Literal["mobile", "tablet", "desktop"]] = None
    value: Optional[int] = Field(None, ge=0, le=100)

    @field_validator("path")
    @classmethod
    def _path(cls, v: str) -> str:
        if not v.startswith("/"):
            raise ValueError("path must start with '/'")
        return v.split("?", 1)[0].split("#", 1)[0]  # never store query strings

    @field_validator("session_id")
    @classmethod
    def _session(cls, v: str) -> str:
        if not _UUID.match(v):
            raise ValueError("session_id must be a UUID")
        return v.lower()

    @field_validator("position")
    @classmethod
    def _position(cls, v: Optional[str]) -> Optional[str]:
        if v is not None and not _POSITION.match(v):
            raise ValueError("position must be lowercase letters, digits and '-'")
        return v


def referrer_host(referrer: Optional[str]) -> Optional[str]:
    """Reduce a referrer URL to its host (never store paths or query strings)."""
    if not referrer:
        return None
    try:
        host = urlparse(referrer).hostname
    except ValueError:
        return None
    return host[:255] if host else None


@router.post("/events", status_code=204)
@limiter.limit("120/minute")
def collect_event(request: Request, payload: MarketingEventIn, db: Session = Depends(get_db)) -> Response:
    """Record one marketing-site event. Always 204 for valid input; bots are dropped."""
    if _BOT_UA.search(request.headers.get("user-agent", "")):
        return Response(status_code=204)
    db.add(
        MarketingEvent(
            event=payload.event,
            path=payload.path,
            position=payload.position if payload.event == "cta_click" else None,
            session_id=payload.session_id,
            referrer_host=referrer_host(payload.referrer),
            utm_source=payload.utm_source,
            utm_medium=payload.utm_medium,
            utm_campaign=payload.utm_campaign,
            device=payload.device,
            value=payload.value if payload.event == "scroll_depth" else None,
        )
    )
    try:
        db.commit()
    except Exception as e:  # analytics must never break the page; log and move on
        db.rollback()
        logger.warning("marketing_event_store_failed", error=str(e), event=payload.event)
    return Response(status_code=204)


def _rate(num: int, den: int) -> Optional[float]:
    return round(num / den, 4) if den else None


@router.get("/metrics")
def marketing_metrics(
    days: int = Query(14, ge=1, le=365),
    path: str = Query("/", max_length=200, description="Landing path the page and CTA metrics are for"),
    db: Session = Depends(get_db),
    _user=Depends(super_admin_dep),
) -> dict:
    """Conversion report for one marketing page over the last `days` days.

    Sessions are counted on `page_view`s of `path`. CTR = sessions with at least one
    CTA click / sessions. Signups are counted per session that viewed `path`, so the
    visit-to-signup rate is attributable to this page.
    """
    since = datetime.utcnow() - timedelta(days=days)
    q = db.query(MarketingEvent).filter(MarketingEvent.created_at >= since)

    viewed = q.filter(MarketingEvent.event == "page_view", MarketingEvent.path == path)
    page_views = viewed.count()
    session_ids = viewed.with_entities(MarketingEvent.session_id).distinct().subquery()
    sessions = db.query(func.count()).select_from(session_ids).scalar() or 0

    in_page_sessions = q.filter(MarketingEvent.session_id.in_(db.query(session_ids.c.session_id)))

    clicks = in_page_sessions.filter(MarketingEvent.event == "cta_click", MarketingEvent.path == path)
    by_position = {
        pos or "unknown": n
        for pos, n in clicks.with_entities(MarketingEvent.position, func.count())
        .group_by(MarketingEvent.position)
        .all()
    }
    sessions_with_click = clicks.with_entities(func.count(distinct(MarketingEvent.session_id))).scalar() or 0

    def funnel(event: str) -> int:
        return (
            in_page_sessions.filter(MarketingEvent.event == event)
            .with_entities(func.count(distinct(MarketingEvent.session_id)))
            .scalar()
            or 0
        )

    signup_starts = funnel("signup_start")
    signup_completes = funnel("signup_complete")

    depth = {
        str(pct): in_page_sessions.filter(
            MarketingEvent.event == "scroll_depth", MarketingEvent.path == path, MarketingEvent.value >= pct
        )
        .with_entities(func.count(distinct(MarketingEvent.session_id)))
        .scalar()
        or 0
        for pct in (25, 50, 75, 100)
    }

    devices = {
        d or "unknown": n
        for d, n in viewed.with_entities(MarketingEvent.device, func.count(distinct(MarketingEvent.session_id)))
        .group_by(MarketingEvent.device)
        .all()
    }

    return {
        "path": path,
        "days": days,
        "since": since.isoformat(),
        "page_views": page_views,
        "sessions": sessions,
        "cta_clicks": sum(by_position.values()),
        "cta_clicks_by_position": dict(sorted(by_position.items(), key=lambda kv: -kv[1])),
        "sessions_with_cta_click": sessions_with_click,
        "cta_click_through_rate": _rate(sessions_with_click, sessions),
        "signup_starts": signup_starts,
        "signup_completes": signup_completes,
        "visit_to_signup_rate": _rate(signup_completes, sessions),
        "scroll_depth_sessions": depth,
        "sessions_by_device": devices,
    }
