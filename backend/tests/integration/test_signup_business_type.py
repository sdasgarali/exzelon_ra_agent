"""Signup picks the workspace's business type (CR-003, 2026-12-06).

Before CR-003 signup created no line of business and the startup seeder gave every
new workspace Staffing, whatever it sold. These tests pin the new contract:
the chosen type is created with the tenant, atomically, with that type's defaults.
"""
import json
from unittest.mock import patch

import pytest

from app.core.lob_defaults import LOB_DEFAULT_CONFIGS
from app.db.models.line_of_business import LineOfBusiness
from app.db.models.tenant_lob_assignment import TenantLOBAssignment
from app.db.models.user import User

BUILT_IN_TYPES = ["staffing", "rcm", "software_dev", "ai_services", "digital_marketing"]


def _signup(client, email, **extra):
    body = {
        "email": email,
        "password": "SecurePass123!",
        "full_name": "Pat Buyer",
        "company_name": f"Co {email.split('@')[0]}",
        "accept_terms": True,
        **extra,
    }
    with patch("app.services.email_verification._send_email", return_value=True):
        return client.post("/api/v1/auth/signup", json=body)


def _tenant_lobs(db_session, user_id):
    user = db_session.query(User).filter(User.user_id == user_id).first()
    lobs = db_session.query(LineOfBusiness).filter(LineOfBusiness.tenant_id == user.tenant_id).all()
    return user, lobs


def _type(lob):
    return getattr(lob.lob_type, "value", lob.lob_type)


class TestSignupBusinessType:
    def test_omitted_type_defaults_to_staffing(self, client, db_session):
        resp = _signup(client, "legacy@acme-old.com")
        assert resp.status_code == 201
        user, lobs = _tenant_lobs(db_session, resp.json()["user_id"])
        assert [_type(l) for l in lobs] == ["staffing"]
        assert lobs[0].is_default is True

    @pytest.mark.parametrize("business_type", BUILT_IN_TYPES)
    def test_each_built_in_type_gets_its_defaults(self, client, db_session, business_type):
        resp = _signup(client, f"{business_type}@buyer-{business_type.replace('_', '')}.com",
                       business_type=business_type)
        assert resp.status_code == 201, resp.text
        user, lobs = _tenant_lobs(db_session, resp.json()["user_id"])

        assert len(lobs) == 1
        lob = lobs[0]
        assert _type(lob) == business_type
        assert lob.is_default is True
        expected_sources = LOB_DEFAULT_CONFIGS[business_type]["lead_source_config"]["enabled_sources"]
        assert json.loads(lob.lead_source_config)["enabled_sources"] == expected_sources
        assert json.loads(lob.icp_config) == LOB_DEFAULT_CONFIGS[business_type]["icp_config"]

        assignments = db_session.query(TenantLOBAssignment).filter(
            TenantLOBAssignment.tenant_id == user.tenant_id).all()
        assert [a.lob_type for a in assignments] == [business_type]
        assert assignments[0].assigned_by == "signup"

    def test_custom_builds_news_queries_from_who_they_sell_to(self, client, db_session):
        resp = _signup(client, "custom@dentalsupply.com", business_type="custom",
                       target_customers="  Dental clinics,   Texas!! ")
        assert resp.status_code == 201, resp.text
        _, lobs = _tenant_lobs(db_session, resp.json()["user_id"])

        assert [_type(l) for l in lobs] == ["custom"]
        config = json.loads(lobs[0].lead_source_config)
        assert config["target_customers"] == "Dental clinics, Texas"
        queries = config["intent_signals"]["news_event"]["queries"]
        assert len(queries) == 4
        assert all(q["query"].startswith("Dental clinics, Texas ") for q in queries)
        assert {q["signal"] for q in queries} == {"expansion", "new_location", "funding", "leadership_change"}
        assert lobs[0].description == "Sells to: Dental clinics, Texas"

    @pytest.mark.parametrize("target", [None, "", "  ", "!!", "ab"])
    def test_custom_requires_who_they_sell_to(self, client, target):
        extra = {"business_type": "custom"}
        if target is not None:
            extra["target_customers"] = target
        resp = _signup(client, "nocustomer@sellsstuff.com", **extra)
        assert resp.status_code == 422

    def test_target_customers_too_long_is_rejected(self, client):
        resp = _signup(client, "long@sellsstuff.com", business_type="custom", target_customers="x" * 201)
        assert resp.status_code == 422

    def test_unknown_type_is_rejected(self, client):
        resp = _signup(client, "bogus@sellsstuff.com", business_type="crypto")
        assert resp.status_code == 422

    def test_target_customers_ignored_for_built_in_types(self, client, db_session):
        resp = _signup(client, "rcmextra@billing-co.com", business_type="rcm", target_customers="hospitals")
        assert resp.status_code == 201
        _, lobs = _tenant_lobs(db_session, resp.json()["user_id"])
        assert "target_customers" not in json.loads(lobs[0].lead_source_config)

    def test_each_signup_gets_only_its_own_line_of_business(self, client, db_session):
        a = _signup(client, "a@first-buyer.com", business_type="rcm")
        b = _signup(client, "b@second-buyer.com", business_type="digital_marketing")
        user_a, lobs_a = _tenant_lobs(db_session, a.json()["user_id"])
        user_b, lobs_b = _tenant_lobs(db_session, b.json()["user_id"])
        assert user_a.tenant_id != user_b.tenant_id
        assert [_type(l) for l in lobs_a] == ["rcm"]
        assert [_type(l) for l in lobs_b] == ["digital_marketing"]


class TestFirstScanOnVerify:
    """A6: verifying the email starts the first intent scan for non-staffing types."""

    def _verify(self, client, db_session, user_id):
        user = db_session.query(User).filter(User.user_id == user_id).first()
        return client.get(f"/api/v1/auth/verify?token={user.verification_token}")

    def test_non_staffing_type_starts_a_scan_for_its_own_lob(self, client, db_session):
        resp = _signup(client, "scan@clinic-billing.com", business_type="rcm")
        user, lobs = _tenant_lobs(db_session, resp.json()["user_id"])

        with patch("app.services.intent_signal_monitor.check_intent_signals",
                   return_value={"leads_created": 0, "errors": 0}) as scan, \
             patch("threading.Thread") as thread:
            thread.return_value.start.side_effect = lambda: thread.call_args.kwargs["target"]()
            verify = self._verify(client, db_session, user.user_id)

        assert verify.status_code == 200
        scan.assert_called_once_with(tenant_id=user.tenant_id, lob_id=lobs[0].lob_id)

    def test_staffing_does_not_scan(self, client, db_session):
        resp = _signup(client, "noscan@staffing-firm.com")
        with patch("app.services.intent_signal_monitor.check_intent_signals") as scan:
            verify = self._verify(client, db_session, resp.json()["user_id"])
        assert verify.status_code == 200
        scan.assert_not_called()

    def test_scan_failure_never_blocks_verification(self, client, db_session):
        resp = _signup(client, "boom@agency-co.com", business_type="digital_marketing")
        with patch("app.services.intent_signal_monitor.start_first_scan_for_tenant",
                   side_effect=RuntimeError("network down")):
            verify = self._verify(client, db_session, resp.json()["user_id"])
        assert verify.status_code == 200
        assert verify.json()["verified"] is True

    def test_no_credits_no_scan(self, client, db_session):
        resp = _signup(client, "broke@dev-shop.com", business_type="software_dev")
        with patch("app.services.credit_metering.has_credit_budget", return_value=False), \
             patch("app.services.intent_signal_monitor.check_intent_signals") as scan:
            verify = self._verify(client, db_session, resp.json()["user_id"])
        assert verify.status_code == 200
        scan.assert_not_called()
