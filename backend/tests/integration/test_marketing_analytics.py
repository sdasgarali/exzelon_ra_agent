"""First-party marketing analytics: collector validation, privacy, access, funnel maths
(landing page CRO, CR-002, 2026-12-05)."""
import uuid

import pytest

from app.db.models.marketing_event import MarketingEvent

pytestmark = pytest.mark.integration

URL = "/api/v1/marketing/events"


def _sid() -> str:
    return str(uuid.uuid4())


def _post(client, **overrides):
    body = {"event": "page_view", "path": "/", "session_id": _sid(), "device": "desktop"}
    body.update(overrides)
    return client.post(URL, json=body)


def _auth(token):
    return {"Authorization": f"Bearer {token}"}


# ── Collector ────────────────────────────────────────────────────────────────

def test_page_view_is_stored_without_personal_data(client, db_session):
    r = _post(client, path="/?utm_source=x#top", referrer="https://www.linkedin.com/feed/some/post?id=1",
              utm_source="linkedin", utm_campaign="dec-launch")
    assert r.status_code == 204
    row = db_session.query(MarketingEvent).one()
    assert row.event == "page_view"
    assert row.path == "/"  # query string and fragment never stored
    assert row.referrer_host == "www.linkedin.com"  # host only, no path or query
    assert row.utm_source == "linkedin" and row.utm_campaign == "dec-launch"
    # nothing that could identify a person
    assert not hasattr(row, "ip_address") and not hasattr(row, "user_agent")


@pytest.mark.parametrize(
    "overrides",
    [
        {"event": "purchase"},                 # not an allowed event
        {"session_id": "not-a-uuid"},          # session must be a UUID
        {"path": "https://evil.example/"},     # must be a site path
        {"position": "Hero <script>"},         # position is a slug
        {"device": "fridge"},
        {"value": 101},
    ],
)
def test_invalid_events_are_rejected(client, db_session, overrides):
    assert _post(client, **overrides).status_code == 422
    assert db_session.query(MarketingEvent).count() == 0


def test_bots_and_headless_browsers_are_not_stored(client, db_session):
    for ua in ("Googlebot/2.1", "Mozilla/5.0 HeadlessChrome/147", "Chrome-Lighthouse"):
        r = client.post(URL, json={"event": "page_view", "path": "/", "session_id": _sid()},
                        headers={"User-Agent": ua})
        assert r.status_code == 204
    assert db_session.query(MarketingEvent).count() == 0


def test_position_kept_only_for_clicks_and_value_only_for_scroll(client, db_session):
    sid = _sid()
    _post(client, session_id=sid, event="page_view", position="hero", value=50)
    _post(client, session_id=sid, event="cta_click", position="hero", value=50)
    _post(client, session_id=sid, event="scroll_depth", position="hero", value=75)
    rows = {r.event: r for r in db_session.query(MarketingEvent).all()}
    assert rows["page_view"].position is None and rows["page_view"].value is None
    assert rows["cta_click"].position == "hero" and rows["cta_click"].value is None
    assert rows["scroll_depth"].position is None and rows["scroll_depth"].value == 75


# ── Report ───────────────────────────────────────────────────────────────────

def test_metrics_is_super_admin_only(client, admin_token):
    assert client.get("/api/v1/marketing/metrics").status_code == 401
    assert client.get("/api/v1/marketing/metrics", headers=_auth(admin_token)).status_code == 403


def test_metrics_funnel_maths(client, super_admin_token):
    a, b, c, d = (_sid() for _ in range(4))
    for s in (a, b, c, d):
        _post(client, session_id=s)                                   # 4 sessions on "/"
    _post(client, session_id=a, event="cta_click", position="hero")
    _post(client, session_id=a, event="cta_click", position="hero")  # 2 clicks, 1 session
    _post(client, session_id=b, event="cta_click", position="after-gate", device="mobile")
    _post(client, session_id=a, event="signup_start", path="/signup")
    _post(client, session_id=a, event="signup_complete", path="/signup")
    _post(client, session_id=b, event="signup_start", path="/signup")
    _post(client, session_id=c, event="scroll_depth", value=75)
    _post(client, session_id=_sid(), event="signup_complete", path="/signup")  # never saw "/": not attributed
    _post(client, session_id=_sid(), path="/pricing")                          # other page: ignored

    m = client.get("/api/v1/marketing/metrics?days=7", headers=_auth(super_admin_token)).json()
    assert m["page_views"] == 4 and m["sessions"] == 4
    assert m["cta_clicks"] == 3
    assert m["cta_clicks_by_position"] == {"hero": 2, "after-gate": 1}
    assert m["sessions_with_cta_click"] == 2
    assert m["cta_click_through_rate"] == 0.5
    assert m["signup_starts"] == 2 and m["signup_completes"] == 1
    assert m["visit_to_signup_rate"] == 0.25
    assert m["scroll_depth_sessions"] == {"25": 1, "50": 1, "75": 1, "100": 0}


def test_metrics_with_no_data_has_no_rates(client, super_admin_token):
    m = client.get("/api/v1/marketing/metrics", headers=_auth(super_admin_token)).json()
    assert m["sessions"] == 0 and m["cta_click_through_rate"] is None and m["visit_to_signup_rate"] is None
