"""Tenant admins can change their business type early (CR-003 A4, owner decision 2026-12-06).

Window: within 7 days of signup AND before the first lead-sourcing run, whichever
comes first. The automatic first intent scan on verification does not count.
"""
import json
from datetime import datetime, timedelta

from app.core.security import get_password_hash
from app.db.models.audit_log import AuditLog
from app.db.models.job_run import JobRun, JobStatus
from app.db.models.line_of_business import LineOfBusiness
from app.db.models.tenant import Tenant
from app.db.models.tenant_lob_assignment import TenantLOBAssignment
from app.db.models.user import User, UserRole
from app.services.tenant_service import create_tenant_for_signup

URL = "/api/v1/lob/business-type"


def _workspace(db, client, name, business_type="staffing", role=UserRole.ADMIN, target=None):
    tenant = create_tenant_for_signup(name, db, business_type=business_type, target_customers=target)
    email = f"{role.value}@{tenant.slug}.com"
    db.add(User(email=email, password_hash=get_password_hash("SecurePass123!"), full_name="Pat",
                role=role, tenant_id=tenant.tenant_id, is_active=True, is_verified=True))
    db.commit()
    token = client.post("/api/v1/auth/login", data={"username": email, "password": "SecurePass123!"}).json()["access_token"]
    return tenant, {"Authorization": f"Bearer {token}"}


def _lobs(db, tenant_id):
    return db.query(LineOfBusiness).filter(LineOfBusiness.tenant_id == tenant_id).all()


def _type(lob):
    return getattr(lob.lob_type, "value", lob.lob_type)


def test_get_reports_type_and_open_window(client, db_session):
    tenant, h = _workspace(db_session, client, "Fresh Co", "rcm")
    resp = client.get(URL, headers=h)
    assert resp.status_code == 200
    body = resp.json()
    assert body["business_type"] == "rcm"
    assert body["can_change"] is True
    assert body["reason"] is None
    assert body["change_deadline"].startswith(str((tenant.created_at + timedelta(days=7)).date()))


def test_admin_changes_type_inside_window(client, db_session):
    tenant, h = _workspace(db_session, client, "Switcher Co", "staffing")
    resp = client.put(URL, json={"business_type": "digital_marketing"}, headers=h)
    assert resp.status_code == 200, resp.text
    assert resp.json()["business_type"] == "digital_marketing"

    db_session.expire_all()
    lobs = _lobs(db_session, tenant.tenant_id)
    assert [_type(l) for l in lobs] == ["digital_marketing"]
    assert json.loads(lobs[0].lead_source_config)["enabled_sources"][:2] == ["google_business", "pagespeed"]
    assigned = [a.lob_type for a in db_session.query(TenantLOBAssignment).filter(
        TenantLOBAssignment.tenant_id == tenant.tenant_id)]
    assert assigned == ["digital_marketing"]
    audit = db_session.query(AuditLog).filter(AuditLog.action == "change_business_type").one()
    assert json.loads(audit.changed_fields) == {"business_type": ["staffing", "digital_marketing"]}


def test_change_to_custom_needs_who_they_sell_to(client, db_session):
    _, h = _workspace(db_session, client, "Custom Co", "staffing")
    assert client.put(URL, json={"business_type": "custom"}, headers=h).status_code == 422
    ok = client.put(URL, json={"business_type": "custom", "target_customers": "Logistics firms"}, headers=h)
    assert ok.status_code == 200
    assert ok.json()["target_customers"] == "Logistics firms"


def test_window_closed_after_seven_days(client, db_session):
    tenant, h = _workspace(db_session, client, "Old Co", "staffing")
    tenant.created_at = datetime.utcnow() - timedelta(days=8)
    db_session.commit()
    resp = client.put(URL, json={"business_type": "rcm"}, headers=h)
    assert resp.status_code == 403
    assert "7-day" in resp.json()["detail"]
    assert client.get(URL, headers=h).json()["can_change"] is False


def test_window_closed_after_first_lead_run(client, db_session):
    tenant, h = _workspace(db_session, client, "Ran Co", "staffing")
    db_session.add(JobRun(tenant_id=tenant.tenant_id, pipeline_name="lead_sourcing", status=JobStatus.COMPLETED))
    db_session.commit()
    resp = client.put(URL, json={"business_type": "rcm"}, headers=h)
    assert resp.status_code == 403
    assert "first lead run" in resp.json()["detail"]


def test_failed_run_or_other_pipeline_does_not_close_window(client, db_session):
    tenant, h = _workspace(db_session, client, "Retry Co", "staffing")
    db_session.add_all([
        JobRun(tenant_id=tenant.tenant_id, pipeline_name="lead_sourcing", status=JobStatus.FAILED),
        JobRun(tenant_id=tenant.tenant_id, pipeline_name="email_validation", status=JobStatus.COMPLETED),
    ])
    db_session.commit()
    assert client.put(URL, json={"business_type": "rcm"}, headers=h).status_code == 200


def test_non_admin_cannot_change(client, db_session):
    _, h = _workspace(db_session, client, "Recruiter Co", "staffing", role=UserRole.RECRUITER)
    assert client.put(URL, json={"business_type": "rcm"}, headers=h).status_code == 403
    assert client.get(URL, headers=h).json()["can_change"] is False


def test_change_is_scoped_to_own_workspace(client, db_session):
    mine, h = _workspace(db_session, client, "Mine Co", "staffing")
    other, _ = _workspace(db_session, client, "Other Co", "rcm")
    assert client.put(URL, json={"business_type": "software_dev"}, headers=h).status_code == 200
    db_session.expire_all()
    assert [_type(l) for l in _lobs(db_session, other.tenant_id)] == ["rcm"]
    assert [_type(l) for l in _lobs(db_session, mine.tenant_id)] == ["software_dev"]


def test_unknown_type_rejected(client, db_session):
    _, h = _workspace(db_session, client, "Typo Co", "staffing")
    assert client.put(URL, json={"business_type": "crypto"}, headers=h).status_code == 422
