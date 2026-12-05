"""First-party marketing-site analytics (landing page CRO, CR-002, 2026-12-05).

One row per event from the public marketing pages: page views, CTA clicks (with the
CTA's position), scroll depth and the signup funnel. Feeds the super-admin
conversion report (`GET /marketing/metrics`).

Privacy by construction — nothing here identifies a person:
- no IP address and no user agent are stored (rate limiting uses the IP in memory only)
- `session_id` is a random UUID kept in the visitor's sessionStorage (no cookie); it
  dies with the tab and is only used to count sessions and link a CTA click to the
  signup that follows in the same tab
- the referrer is reduced to its host; free-text fields are length-capped
No tenant column: the marketing site is public and belongs to the platform.
"""
from sqlalchemy import Column, Index, Integer, String

from app.db.base import Base

#: Events the collector accepts; anything else is rejected with 422.
MARKETING_EVENT_TYPES = (
    "page_view",
    "cta_click",
    "scroll_depth",
    "signup_start",
    "signup_complete",
)


class MarketingEvent(Base):
    __tablename__ = "marketing_events"

    # created_at (from Base) is the event time.
    event_id = Column(Integer, primary_key=True, autoincrement=True)
    event = Column(String(32), nullable=False)
    path = Column(String(200), nullable=False)
    # CTA position for cta_click (e.g. "hero", "after-gate", "sticky-mobile")
    position = Column(String(60), nullable=True)
    session_id = Column(String(36), nullable=False)
    referrer_host = Column(String(255), nullable=True)
    utm_source = Column(String(100), nullable=True)
    utm_medium = Column(String(100), nullable=True)
    utm_campaign = Column(String(100), nullable=True)
    device = Column(String(10), nullable=True)  # mobile / tablet / desktop
    # Numeric payload, e.g. scroll depth percentage (25/50/75/100)
    value = Column(Integer, nullable=True)

    __table_args__ = (
        Index("idx_mkt_event_time", "event", "created_at"),
        Index("idx_mkt_session", "session_id"),
    )

    def __repr__(self) -> str:
        return f"<MarketingEvent({self.event_id}, {self.event}, {self.path})>"
