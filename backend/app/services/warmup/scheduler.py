"""APScheduler Integration - background job scheduler for warmup tasks."""
from datetime import date
import structlog


logger = structlog.get_logger()
_scheduler = None


def get_scheduler():
    global _scheduler
    return _scheduler


def init_scheduler():
    global _scheduler
    try:
        from apscheduler.schedulers.background import BackgroundScheduler
        from apscheduler.triggers.cron import CronTrigger
        from apscheduler.triggers.interval import IntervalTrigger

        _scheduler = BackgroundScheduler(timezone="UTC")

        _scheduler.add_job(job_daily_assessment, CronTrigger(hour=0, minute=5), id="daily_assessment", name="Daily Warmup Assessment", replace_existing=True)
        _scheduler.add_job(job_peer_warmup_cycle, CronTrigger(hour="9-17", minute=0), id="peer_warmup_cycle", name="Peer Warmup Cycle", replace_existing=True)
        _scheduler.add_job(job_auto_reply_cycle, CronTrigger(hour="9-17", minute=30), id="auto_reply_cycle", name="Auto Reply Cycle", replace_existing=True)
        _scheduler.add_job(job_daily_count_reset, CronTrigger(hour=0, minute=0), id="daily_count_reset", name="Daily Count Reset", replace_existing=True)
        _scheduler.add_job(job_dns_checks, IntervalTrigger(hours=12), id="dns_checks", name="DNS Health Checks", replace_existing=True)
        _scheduler.add_job(job_blacklist_checks, IntervalTrigger(hours=12), id="blacklist_checks", name="Blacklist Checks", replace_existing=True)
        _scheduler.add_job(job_daily_log_snapshot, CronTrigger(hour=23, minute=55), id="daily_log_snapshot", name="Daily Log Snapshot", replace_existing=True)
        _scheduler.add_job(job_auto_recovery_check, CronTrigger(hour=6, minute=0), id="auto_recovery_check", name="Auto Recovery Check", replace_existing=True)

        _scheduler.add_job(job_check_outreach_replies, CronTrigger(hour="8-19", minute="*/15"), id="check_outreach_replies", name="Check Outreach Replies", replace_existing=True)

        _scheduler.add_job(job_daily_backup, CronTrigger(hour=2, minute=0), id="daily_backup", name="Daily Database Backup", replace_existing=True)
        _scheduler.add_job(job_backup_cleanup, CronTrigger(hour=2, minute=30), id="backup_cleanup", name="Backup Cleanup", replace_existing=True)
        # Liveness heartbeat read by /ready (any worker) — proves this scheduler still ticks.
        _scheduler.add_job(job_scheduler_heartbeat, IntervalTrigger(minutes=1), id="scheduler_heartbeat", name="Scheduler Heartbeat", replace_existing=True)

        # Configurable lead sourcing frequency (default: 2x/day to preserve API quota)
        _lead_freq = "2x"
        try:
            from app.db.base import SessionLocal as _SchedSessionLocal
            _sched_db = _SchedSessionLocal()
            try:
                from app.core.settings_resolver import get_tenant_setting
                _lead_freq = get_tenant_setting(_sched_db, "lead_sourcing_frequency", default="2x")
            finally:
                _sched_db.close()
        except Exception:
            pass
        _freq_map = {
            "1x": "6",
            "2x": "6,18",
            "4x": "0,6,12,18",
            "6x": "0,4,8,12,16,20",
        }
        _lead_hours = _freq_map.get(_lead_freq, "6,18")
        _scheduler.add_job(job_lead_sourcing_run, CronTrigger(hour=_lead_hours, minute=0), id="lead_sourcing_run", name="Scheduled Lead Sourcing", replace_existing=True)

        _scheduler.add_job(job_campaign_processor, IntervalTrigger(minutes=2), id="campaign_processor", name="Campaign Sequence Processor", replace_existing=True)
        _scheduler.add_job(job_inbox_sync, CronTrigger(hour="8-19", minute="*/5"), id="inbox_sync", name="Inbox Sync", replace_existing=True)
        _scheduler.add_job(job_lead_scoring, CronTrigger(hour=3, minute=0), id="lead_scoring", name="Daily Lead Scoring", replace_existing=True)

        _scheduler.add_job(job_imap_read_cycle, IntervalTrigger(minutes=30), id="imap_read_cycle", name="IMAP Read Emulation", replace_existing=True)
        _scheduler.add_job(job_crm_sync, CronTrigger(hour=4, minute=0), id="crm_sync", name="Nightly CRM Sync", replace_existing=True)
        _scheduler.add_job(job_auto_enrollment, IntervalTrigger(minutes=30), id="auto_enrollment", name="Campaign Auto-Enrollment", replace_existing=True)

        _scheduler.add_job(job_daily_cost_aggregation, CronTrigger(hour=23, minute=45), id="cost_aggregation", name="Daily Cost Aggregation", replace_existing=True)
        _scheduler.add_job(job_monthly_cost_analysis, CronTrigger(day=1, hour=3, minute=30), id="cost_analysis", name="Monthly Cost Analysis", replace_existing=True)

        _scheduler.add_job(job_cleanup_stale_tenants, CronTrigger(hour=3, minute=0), id="cleanup_stale_tenants", name="Cleanup Stale Tenants", replace_existing=True)

        # Data retention — purge soft-deleted records older than DATA_RETENTION_DAYS
        _scheduler.add_job(job_retention_purge, CronTrigger(hour=4, minute=30), id="retention_purge", name="Data Retention Purge", replace_existing=True)

        # Campaign health score recalculation (daily at 4:45 AM UTC)
        _scheduler.add_job(job_campaign_health_scores, CronTrigger(hour=4, minute=45), id="campaign_health_scores", name="Campaign Health Scores", replace_existing=True)

        # A/B test auto-optimization (daily at 5 AM UTC)
        _scheduler.add_job(job_ab_optimize, CronTrigger(hour=5, minute=0), id="ab_optimize", name="A/B Test Auto-Optimize", replace_existing=True)

        # Campaign slow-ramp day increment + auto-pause health check
        _scheduler.add_job(job_slow_ramp_increment, CronTrigger(hour=0, minute=10), id="slow_ramp_increment", name="Slow Ramp Day Increment", replace_existing=True)
        _scheduler.add_job(job_auto_pause_check, CronTrigger(hour="*/1"), id="auto_pause_check", name="Campaign Auto-Pause Check", replace_existing=True)

        # Intent signal monitoring
        _scheduler.add_job(job_intent_signals_daily, CronTrigger(hour=7, minute=0), id="intent_signals_daily", name="Daily Intent Signal Check", replace_existing=True)
        _scheduler.add_job(job_intent_signals_weekly, CronTrigger(day_of_week="mon", hour=5, minute=0), id="intent_signals_weekly", name="Weekly Intent Signal Deep Scan", replace_existing=True)

        # Billing & Invoicing jobs
        _scheduler.add_job(job_generate_monthly_invoices, CronTrigger(day=1, hour=2, minute=0), id="monthly_invoices", name="Monthly Invoice Generation", replace_existing=True)
        _scheduler.add_job(job_check_overdue_invoices, CronTrigger(hour=6, minute=0), id="overdue_check", name="Overdue Invoice Check", replace_existing=True)
        _scheduler.add_job(job_send_overdue_reminders, CronTrigger(hour=9, minute=0), id="overdue_reminders", name="Overdue Invoice Reminders", replace_existing=True)

        # Credits — refill monthly allowances just after midnight on the 1st.
        _scheduler.add_job(job_refill_credit_allowances, CronTrigger(day=1, hour=0, minute=5), id="credit_refill", name="Monthly Credit Refill", replace_existing=True)
        # Credits — lapse top-up lots past their 12-month validity, daily.
        _scheduler.add_job(job_expire_topup_credits, CronTrigger(hour=0, minute=15), id="credit_topup_expiry", name="Daily Top-up Credit Expiry", replace_existing=True)
        # Mailboxes — keep Microsoft OAuth refresh tokens alive (they expire after
        # 90 days unused), weekly on Sunday.
        _scheduler.add_job(job_oauth_keepalive, CronTrigger(day_of_week="sun", hour=3, minute=30), id="oauth_keepalive", name="Weekly OAuth Token Keepalive", replace_existing=True)

        _scheduler.start()
        job_scheduler_heartbeat()  # immediate first beat so /ready is green right after a restart
        logger.info("Warmup scheduler started", jobs=len(_scheduler.get_jobs()))
        return _scheduler
    except ImportError:
        logger.warning("APScheduler not installed - scheduler disabled")
        return None
    except Exception as e:
        logger.error("Failed to start scheduler", error=str(e))
        return None


def shutdown_scheduler():
    global _scheduler
    if _scheduler:
        _scheduler.shutdown(wait=False)
        logger.info("Warmup scheduler stopped")
        _scheduler = None


def _get_db():
    from app.db.base import SessionLocal
    return SessionLocal()


def _is_job_enabled(job_id: str) -> bool:
    """Check master + individual automation toggle (global, not per-tenant)."""
    db = _get_db()
    try:
        from app.core.settings_resolver import get_tenant_setting_bool
        if not get_tenant_setting_bool(db, "automation_master_enabled", default=True):
            return False
        return get_tenant_setting_bool(db, f"automation_{job_id}_enabled", default=True)
    except Exception as e:
        logger.warning("Failed to check job toggle, defaulting to enabled", job_id=job_id, error=str(e))
        return True
    finally:
        db.close()


# Warmup jobs that must keep running regardless of master toggle
WARMUP_JOB_IDS = {
    "daily_assessment", "peer_warmup_cycle", "auto_reply_cycle",
    "daily_count_reset", "dns_checks", "blacklist_checks",
    "daily_log_snapshot", "auto_recovery_check", "imap_read_cycle",
}


def _is_warmup_job_enabled(job_id: str) -> bool:
    """Check individual warmup job toggle only — bypasses master automation.

    Warmup engine runs independently to keep mailbox health stable at all times.
    """
    db = _get_db()
    try:
        from app.core.settings_resolver import get_tenant_setting_bool
        return get_tenant_setting_bool(db, f"automation_{job_id}_enabled", default=True)
    except Exception as e:
        logger.warning("Failed to check warmup job toggle, defaulting to enabled", job_id=job_id, error=str(e))
        return True
    finally:
        db.close()


def _get_active_tenant_ids():
    """Return list of active tenant IDs for per-tenant job iteration."""
    db = _get_db()
    try:
        from app.db.models.tenant import Tenant
        rows = db.query(Tenant.tenant_id).filter(Tenant.is_active == True).all()
        return [r[0] for r in rows]
    except Exception as e:
        # Skip this run rather than guess: the old `[1]` fallback ran every per-tenant
        # job (lead sourcing, enrichment, sends) against tenant 1 on a DB hiccup. (ELR-005)
        logger.error("Failed to get active tenants; skipping per-tenant jobs this run", error=str(e))
        return []
    finally:
        db.close()


def _tenant_can_afford(db, tenant_id, pipeline: str) -> bool:
    """Credit pre-flight for a scheduled, per-tenant pipeline run (C4).

    The HTTP run endpoints gate on an estimate of the run's cost; the scheduler used
    to launch the same pipelines for every active tenant with no check at all, so a
    tenant at zero (or deep in debt) kept sourcing and enriching every night. Uses the
    same conservative estimate as the endpoints (`estimate_run_credits`). A no-op
    when credit enforcement is off. Logs a structured skip when the tenant is short.
    """
    from app.core.credit_costs import estimate_run_credits
    from app.services.credit_metering import has_credit_budget

    kwargs = {}
    if pipeline == "contact_enrichment":
        from app.core.config import settings as app_settings
        from app.core.settings_resolver import get_tenant_setting
        _mc = get_tenant_setting(db, "max_contacts_per_company_job", tenant_id=tenant_id, default=None)
        kwargs["per_unit_multiplier"] = int(_mc) if _mc is not None else app_settings.MAX_CONTACTS_PER_COMPANY_PER_JOB
    needed = estimate_run_credits(pipeline, db=db, **kwargs)
    if has_credit_budget(db, tenant_id, credits_needed=needed):
        return True
    logger.warning("scheduled_run_skipped_insufficient_credits",
                   tenant_id=tenant_id, pipeline=pipeline, credits_needed=needed)
    try:
        from app.services.automation_logger import log_automation_event
        log_automation_event(
            db, pipeline,
            f"Skipped scheduled {pipeline.replace('_', ' ')}: not enough credits "
            f"(needs ~{int(needed)})",
            status="skipped", details={"tenant_id": tenant_id, "credits_needed": needed},
            tenant_id=tenant_id,
        )
    except Exception:
        pass
    return False


# ─── Job functions ───────────────────────────────────────────────────────────


def job_daily_assessment():
    if not _is_warmup_job_enabled("daily_assessment"):
        logger.info("Job daily_assessment skipped (disabled)")
        return
    logger.info("Running daily warmup assessment")
    from app.services.pipelines.warmup_engine import run_warmup_assessment
    # One run per tenant: each tenant's mailboxes are assessed under that tenant's
    # warmup settings and get their own JobRun, so the run shows in that tenant's
    # Warmup Assessment History (a single global run was recorded under tenant 1 only).
    for tid in _get_active_tenant_ids():
        try:
            result = run_warmup_assessment(triggered_by="scheduler", tenant_id=tid)
            logger.info("Daily assessment complete", tenant_id=tid, result=result)
        except Exception as e:
            logger.error("Daily assessment failed", tenant_id=tid, error=str(e))


def job_peer_warmup_cycle():
    if not _is_warmup_job_enabled("peer_warmup_cycle"):
        logger.info("Job peer_warmup_cycle skipped (disabled)")
        return
    logger.info("Running peer warmup cycle")
    for tid in _get_active_tenant_ids():
        db = _get_db()
        try:
            from app.services.warmup.peer_warmup import run_peer_warmup_cycle
            # sender_tenant_id: each tenant's mailboxes send once per cycle under their own
            # tenant's settings (without it every mailbox ran once per active tenant).
            result = run_peer_warmup_cycle(db, tenant_id=tid, sender_tenant_id=tid)
            logger.info("Peer warmup cycle complete", tenant_id=tid, result=result)
        except Exception as e:
            logger.error("Peer warmup cycle failed", tenant_id=tid, error=str(e))
        finally:
            db.close()


def job_auto_reply_cycle():
    if not _is_warmup_job_enabled("auto_reply_cycle"):
        logger.info("Job auto_reply_cycle skipped (disabled)")
        return
    logger.info("Running auto-reply cycle")
    for tid in _get_active_tenant_ids():
        db = _get_db()
        try:
            from app.services.warmup.peer_warmup import run_auto_reply_cycle
            result = run_auto_reply_cycle(db, tenant_id=tid, replier_tenant_id=tid)
            logger.info("Auto-reply cycle complete", tenant_id=tid, result=result)
        except Exception as e:
            logger.error("Auto-reply cycle failed", tenant_id=tid, error=str(e))
        finally:
            db.close()


def job_daily_count_reset():
    if not _is_warmup_job_enabled("daily_count_reset"):
        logger.info("Job daily_count_reset skipped (disabled)")
        return
    from app.core.job_lock import advisory_lock
    with advisory_lock("daily_count_reset") as acquired:
        if not acquired:
            return
        logger.info("Resetting daily email counts")
        db = _get_db()
        try:
            from app.db.models.sender_mailbox import SenderMailbox
            db.query(SenderMailbox).update({SenderMailbox.emails_sent_today: 0}, synchronize_session=False)
            db.commit()
            logger.info("Daily count reset complete")
            # Reset campaign auto-enrollment daily counters
            from app.db.models.campaign import Campaign
            db.query(Campaign).update({Campaign.auto_enrolled_today: 0}, synchronize_session=False)
            db.commit()
            logger.info("Campaign auto-enrollment daily counters reset")
        except Exception as e:
            logger.error("Daily count reset failed", error=str(e))
        finally:
            db.close()


def job_dns_checks():
    if not _is_warmup_job_enabled("dns_checks"):
        logger.info("Job dns_checks skipped (disabled)")
        return
    logger.info("Running DNS health checks")
    db = _get_db()
    try:
        from app.db.models.sender_mailbox import SenderMailbox, WarmupStatus
        from app.services.warmup.dns_checker import run_dns_health_check
        mailboxes = db.query(SenderMailbox).filter(
            SenderMailbox.warmup_status.in_([WarmupStatus.WARMING_UP, WarmupStatus.RECOVERING, WarmupStatus.COLD_READY, WarmupStatus.ACTIVE]),
            SenderMailbox.is_active == True,
        ).all()
        for mb in mailboxes:
            try:
                run_dns_health_check(mb.mailbox_id, db, tenant_id=mb.tenant_id)
            except Exception as e:
                logger.error("DNS check failed", mailbox=mb.email, error=str(e))
    except Exception as e:
        logger.error("DNS checks failed", error=str(e))
    finally:
        db.close()


def job_blacklist_checks():
    if not _is_warmup_job_enabled("blacklist_checks"):
        logger.info("Job blacklist_checks skipped (disabled)")
        return
    logger.info("Running blacklist checks")
    db = _get_db()
    try:
        from app.db.models.sender_mailbox import SenderMailbox, WarmupStatus
        from app.services.warmup.blacklist_monitor import run_blacklist_check
        mailboxes = db.query(SenderMailbox).filter(
            SenderMailbox.warmup_status.in_([WarmupStatus.WARMING_UP, WarmupStatus.RECOVERING, WarmupStatus.COLD_READY, WarmupStatus.ACTIVE]),
            SenderMailbox.is_active == True,
        ).all()
        for mb in mailboxes:
            try:
                run_blacklist_check(mb.mailbox_id, db, tenant_id=mb.tenant_id)
            except Exception as e:
                logger.error("Blacklist check failed", mailbox=mb.email, error=str(e))
    except Exception as e:
        logger.error("Blacklist checks failed", error=str(e))
    finally:
        db.close()


def job_daily_log_snapshot():
    if not _is_warmup_job_enabled("daily_log_snapshot"):
        logger.info("Job daily_log_snapshot skipped (disabled)")
        return
    logger.info("Taking daily log snapshot")
    db = _get_db()
    try:
        from app.db.models.sender_mailbox import SenderMailbox
        from app.db.models.warmup_daily_log import WarmupDailyLog
        from app.services.pipelines.warmup_engine import calculate_health_score, load_warmup_config, get_warmup_phase

        today = date.today()
        mailboxes = db.query(SenderMailbox).filter(SenderMailbox.is_active == True).all()
        # Cache warmup config per tenant to avoid repeated DB queries
        _config_cache = {}
        for mb in mailboxes:
            existing = db.query(WarmupDailyLog).filter(WarmupDailyLog.mailbox_id == mb.mailbox_id, WarmupDailyLog.log_date == today).first()
            if existing:
                continue
            tid = mb.tenant_id
            if tid not in _config_cache:
                _config_cache[tid] = load_warmup_config(db, tenant_id=tid)
            config = _config_cache[tid]
            health = calculate_health_score(mb, config)
            total_sent = mb.total_emails_sent or 0
            bounce_rate = (mb.bounce_count / total_sent * 100) if total_sent > 0 else 0
            reply_rate = (mb.reply_count / total_sent * 100) if total_sent > 0 else 0
            day = mb.warmup_days_completed or 0
            phase = 1 if day == 0 else 0
            if day > 0:
                phase, _ = get_warmup_phase(day, config)
            log = WarmupDailyLog(
                mailbox_id=mb.mailbox_id, log_date=today, emails_sent=mb.emails_sent_today,
                emails_received=mb.warmup_emails_received or 0, opens=mb.warmup_opens or 0,
                replies=mb.warmup_replies or 0, bounces=mb.bounce_count,
                health_score=health["health_score"], warmup_day=day, phase=phase,
                daily_limit=mb.daily_send_limit, bounce_rate=round(bounce_rate, 2),
                reply_rate=round(reply_rate, 2), blacklisted=mb.is_blacklisted or False,
            )
            db.add(log)
        db.commit()
        logger.info("Daily log snapshot complete")
    except Exception as e:
        logger.error("Daily log snapshot failed", error=str(e))
    finally:
        db.close()


def job_auto_recovery_check():
    if not _is_warmup_job_enabled("auto_recovery_check"):
        logger.info("Job auto_recovery_check skipped (disabled)")
        return
    logger.info("Running auto-recovery check")
    for tid in _get_active_tenant_ids():
        db = _get_db()
        try:
            from app.services.warmup.auto_recovery import run_auto_recovery_check
            result = run_auto_recovery_check(db, tenant_id=tid)
            logger.info("Auto-recovery check complete", tenant_id=tid, result=result)
        except Exception as e:
            logger.error("Auto-recovery check failed", tenant_id=tid, error=str(e))
        finally:
            db.close()


def job_check_outreach_replies():
    if not _is_job_enabled("check_outreach_replies"):
        logger.info("Job check_outreach_replies skipped (disabled)")
        return
    from app.core.job_lock import advisory_lock
    with advisory_lock("outreach_replies") as acquired:
        if not acquired:
            return
        logger.info("Running outreach reply check")
        db = _get_db()
        try:
            from app.services.reply_tracker import check_all_mailbox_replies
            result = check_all_mailbox_replies(db)
            logger.info("Outreach reply check complete", result=result)
            from app.services.automation_logger import log_automation_event
            replies_found = result.get("replies_found", 0) if isinstance(result, dict) else 0
            if replies_found > 0:
                log_automation_event(db, "reply_detected", f"Detected {replies_found} new replies", details=result)
        except Exception as e:
            logger.error("Outreach reply check failed", error=str(e))
            try:
                from app.services.automation_logger import log_automation_event
                log_automation_event(db, "reply_detected", f"Reply check failed: {str(e)[:100]}", status="error")
            except Exception:
                pass
        finally:
            db.close()


def job_lead_sourcing_run():
    if not _is_job_enabled("lead_sourcing_run"):
        logger.info("Job lead_sourcing_run skipped (disabled)")
        return
    from app.core.job_lock import advisory_lock
    with advisory_lock("lead_sourcing") as acquired:
        if not acquired:
            return
        _job_lead_sourcing_run_inner()


def _job_lead_sourcing_run_inner():
    logger.info("Running scheduled lead sourcing pipeline")
    for tid in _get_active_tenant_ids():
        db = _get_db()
        try:
            if not _tenant_can_afford(db, tid, "lead_sourcing"):
                continue
            from app.services.pipelines.lead_sourcing import run_lead_sourcing_pipeline
            result = run_lead_sourcing_pipeline(sources=["auto"], triggered_by="scheduler", tenant_id=tid)
            logger.info("Scheduled lead sourcing complete",
                        tenant_id=tid,
                        inserted=result.get("inserted", 0),
                        skipped=result.get("skipped", 0),
                        sources=result.get("sources_used", []))
            from app.services.automation_logger import log_automation_event
            inserted = result.get("inserted", 0)
            log_automation_event(db, "lead_sourcing", f"Lead sourcing: {inserted} leads found", details=result)

            # Auto-chain: sourcing → enrichment → validation
            _run_auto_chain(db, inserted, tenant_id=tid)
        except Exception as e:
            logger.error("Scheduled lead sourcing failed", tenant_id=tid, error=str(e))
            try:
                from app.services.automation_logger import log_automation_event
                log_automation_event(db, "lead_sourcing", f"Lead sourcing failed: {str(e)[:100]}", status="error")
            except Exception:
                pass
        finally:
            db.close()


def _run_auto_chain(db, leads_inserted: int, tenant_id: int = None):
    """Auto-chain: each step runs independently based on its own toggle.

    Steps can be enabled/disabled individually — skipping one step does not
    block subsequent steps.  Each pipeline function processes whatever
    qualifying data exists in the DB, not just data from the prior step.
    """
    from app.services.automation_logger import log_automation_event
    from app.core.settings_resolver import get_tenant_setting_bool

    if leads_inserted <= 0:
        return

    # Step 1: Contact Enrichment (independent toggle)
    if not get_tenant_setting_bool(db, "automation_chain_enrichment", tenant_id=tenant_id, default=False):
        logger.info("Auto-chain: contact enrichment skipped (disabled by user)")
    elif not _tenant_can_afford(db, tenant_id, "contact_enrichment"):
        pass  # logged by _tenant_can_afford
    else:
        logger.info("Auto-chain: starting contact enrichment", leads_inserted=leads_inserted, tenant_id=tenant_id)
        try:
            from app.services.pipelines.contact_enrichment import run_contact_enrichment_pipeline
            enrich_result = run_contact_enrichment_pipeline(triggered_by="auto_chain", tenant_id=tenant_id)
            contacts_found = enrich_result.get("contacts_found", 0) if isinstance(enrich_result, dict) else 0
            logger.info("Auto-chain: enrichment complete", contacts_found=contacts_found)
            log_automation_event(
                db, "auto_chain",
                f"Auto-chain enrichment: {contacts_found} contacts found",
                details=enrich_result, source="auto_chain",
            )
        except Exception as e:
            logger.error("Auto-chain enrichment failed", error=str(e))
            log_automation_event(
                db, "auto_chain",
                f"Auto-chain enrichment failed: {str(e)[:100]}",
                status="error", source="auto_chain",
            )

    # Step 2: Email Validation (independent toggle — processes all unvalidated contacts)
    # Skip if feature is disabled for this tenant
    if not get_tenant_setting_bool(db, "feature_email_validation_enabled", tenant_id=tenant_id, default=True):
        logger.info("Auto-chain: email validation skipped (feature disabled for tenant)", tenant_id=tenant_id)
    elif (get_tenant_setting_bool(db, "automation_chain_validation", tenant_id=tenant_id, default=False)
          and _tenant_can_afford(db, tenant_id, "email_validation")):
        logger.info("Auto-chain: starting email validation", tenant_id=tenant_id)
        try:
            from app.services.pipelines.email_validation import run_email_validation_pipeline
            valid_result = run_email_validation_pipeline(triggered_by="auto_chain", tenant_id=tenant_id)
            validated = valid_result.get("validated", 0) if isinstance(valid_result, dict) else 0
            logger.info("Auto-chain: validation complete", validated=validated)
            log_automation_event(
                db, "auto_chain",
                f"Auto-chain validation: {validated} emails validated",
                details=valid_result, source="auto_chain",
            )
        except Exception as e:
            logger.error("Auto-chain validation failed", error=str(e))
            log_automation_event(
                db, "auto_chain",
                f"Auto-chain validation failed: {str(e)[:100]}",
                status="error", source="auto_chain",
            )
    else:
        logger.info("Auto-chain: email validation skipped (disabled by user or out of credits)")

    # Step 3: Campaign Enrollment (independent toggle — processes all validated contacts)
    if get_tenant_setting_bool(db, "automation_chain_enrollment", tenant_id=tenant_id, default=False):
        logger.info("Auto-chain: starting campaign auto-enrollment", tenant_id=tenant_id)
        try:
            from app.services.auto_enrollment import run_auto_enrollment
            enroll_result = run_auto_enrollment(db)
            total_enrolled = enroll_result.get("total_enrolled", 0)
            logger.info("Auto-chain: enrollment complete", total_enrolled=total_enrolled)
            log_automation_event(
                db, "auto_chain",
                f"Auto-chain enrollment: {total_enrolled} contacts enrolled",
                details=enroll_result, source="auto_chain",
            )
        except Exception as e:
            logger.error("Auto-chain enrollment failed", error=str(e))
            log_automation_event(
                db, "auto_chain",
                f"Auto-chain enrollment failed: {str(e)[:100]}",
                status="error", source="auto_chain",
            )
    else:
        logger.info("Auto-chain: campaign enrollment skipped (disabled by user)")


def job_daily_backup():
    if not _is_job_enabled("daily_backup"):
        logger.info("Job daily_backup skipped (disabled)")
        return
    logger.info("Running daily database backup")
    try:
        from app.services.backup_service import create_backup
        result = create_backup()
        logger.info("Daily backup complete", filename=result["filename"], size=result["size_human"])
    except Exception as e:
        logger.error("Daily backup failed", error=str(e), exc_info=True)
        try:
            from app.services.backup_service import BackupIntegrityError
            if not isinstance(e, BackupIntegrityError):  # integrity failures already alerted
                from app.services.alerting import send_alert
                send_alert(
                    "backup_failed",
                    "Daily database backup failed",
                    f"{type(e).__name__}: {str(e)[:2000]}\n\n"
                    "No new local or off-site backup was written. /ready will report "
                    "the backup as stale after 26h.",
                )
        except Exception:
            pass


def job_scheduler_heartbeat():
    """Write the shared scheduler heartbeat (Redis + backend/data/backups/.ops file). Never raises."""
    try:
        from app.services.alerting import record_scheduler_heartbeat
        record_scheduler_heartbeat()
    except Exception as e:
        logger.warning("Scheduler heartbeat failed", error=str(e))


def job_backup_cleanup():
    if not _is_job_enabled("backup_cleanup"):
        logger.info("Job backup_cleanup skipped (disabled)")
        return
    logger.info("Running backup cleanup")
    db = _get_db()
    try:
        from app.core.settings_resolver import get_tenant_setting
        configured = get_tenant_setting(db, "backup_retention_days", default=3)
        from app.services.backup_service import cleanup_old_backups, effective_retention_days
        # BACKUP_LOCAL_RETENTION_DAYS is a floor over the admin setting (B1).
        retention = effective_retention_days(configured)
        deleted = cleanup_old_backups(retention)
        logger.info("Backup cleanup complete", deleted_count=deleted, retention_days=retention,
                    configured_setting=configured)
    except Exception as e:
        logger.error("Backup cleanup failed", error=str(e))
    finally:
        db.close()


def job_campaign_processor():
    if not _is_job_enabled("campaign_processor"):
        logger.info("Job campaign_processor skipped (disabled)")
        return
    from app.core.job_lock import advisory_lock
    with advisory_lock("campaign_processor") as acquired:
        if not acquired:
            return
        logger.info("Running campaign sequence processor")
        db = _get_db()
        try:
            from app.services.campaign_engine import process_campaign_queue
            result = process_campaign_queue(db)
            logger.info("Campaign processor complete", result=result)
            from app.services.automation_logger import log_automation_event
            log_automation_event(db, "campaign_send", "Campaign processor ran", details=result)
        except Exception as e:
            logger.error("Campaign processor failed", error=str(e))
            try:
                from app.services.automation_logger import log_automation_event
                log_automation_event(db, "campaign_send", f"Campaign processor failed: {str(e)[:100]}", status="error")
            except Exception:
                pass
        finally:
            db.close()


def job_inbox_sync():
    if not _is_job_enabled("inbox_sync"):
        logger.info("Job inbox_sync skipped (disabled)")
        return
    from app.core.job_lock import advisory_lock
    with advisory_lock("inbox_sync") as acquired:
        if not acquired:
            return
        logger.info("Running inbox sync")
        db = _get_db()
        try:
            from app.services.inbox_syncer import sync_inbox
            result = sync_inbox(db)
            logger.info("Inbox sync complete", result=result)
            from app.services.automation_logger import log_automation_event
            sent = result.get("sent_synced", 0)
            replies = result.get("replies_synced", 0)
            if sent > 0 or replies > 0:
                log_automation_event(db, "inbox_sync", f"Inbox sync: {sent} sent, {replies} replies synced", details=result)
        except Exception as e:
            logger.error("Inbox sync failed", error=str(e))
            try:
                from app.services.automation_logger import log_automation_event
                log_automation_event(db, "inbox_sync", f"Inbox sync failed: {str(e)[:100]}", status="error")
            except Exception:
                pass
        finally:
            db.close()


def job_lead_scoring():
    if not _is_job_enabled("lead_scoring"):
        logger.info("Job lead_scoring skipped (disabled)")
        return
    logger.info("Running daily lead scoring")
    db = _get_db()
    try:
        from app.services.lead_scorer import recalculate_all_scores
        result = recalculate_all_scores(db)
        logger.info("Lead scoring complete", result=result)
    except Exception as e:
        logger.error("Lead scoring failed", error=str(e))
    finally:
        db.close()


def job_imap_read_cycle():
    if not _is_warmup_job_enabled("imap_read_cycle"):
        logger.info("Job imap_read_cycle skipped (disabled)")
        return
    logger.info("Running IMAP read emulation cycle")
    db = _get_db()
    try:
        from app.services.warmup.imap_reader import run_imap_read_cycle
        result = run_imap_read_cycle(db)
        logger.info("IMAP read cycle complete", result=result)
    except Exception as e:
        logger.error("IMAP read cycle failed", error=str(e))
    finally:
        db.close()


def job_crm_sync():
    if not _is_job_enabled("crm_sync"):
        logger.info("Job crm_sync skipped (disabled)")
        return
    logger.info("Running nightly CRM sync")
    for tid in _get_active_tenant_ids():
        db = _get_db()
        try:
            from app.services.crm_sync_engine import run_crm_sync
            result = run_crm_sync(db, tenant_id=tid)
            logger.info("CRM sync complete", tenant_id=tid, result=result)
            from app.services.automation_logger import log_automation_event
            log_automation_event(db, "crm_sync", "Nightly CRM sync completed", details=result,
                                 tenant_id=tid)
        except Exception as e:
            logger.error("CRM sync failed", tenant_id=tid, error=str(e))
        finally:
            db.close()


def job_auto_enrollment():
    if not _is_job_enabled("auto_enrollment"):
        logger.info("Job auto_enrollment skipped (disabled)")
        return
    from app.core.job_lock import advisory_lock
    with advisory_lock("auto_enrollment") as acquired:
        if not acquired:
            return
        logger.info("Running campaign auto-enrollment")
        db = _get_db()
        try:
            from app.services.auto_enrollment import run_auto_enrollment
            result = run_auto_enrollment(db)
            logger.info("Auto-enrollment complete", result=result)
            from app.services.automation_logger import log_automation_event
            total = result.get("total_enrolled", 0)
            if total > 0:
                log_automation_event(db, "auto_enrollment", f"Auto-enrollment: {total} contacts enrolled", details=result)
        except Exception as e:
            logger.error("Auto-enrollment failed", error=str(e))
            try:
                from app.services.automation_logger import log_automation_event
                log_automation_event(db, "auto_enrollment", f"Auto-enrollment failed: {str(e)[:100]}", status="error")
            except Exception:
                pass
        finally:
            db.close()


def job_daily_cost_aggregation():
    if not _is_job_enabled("cost_aggregation"):
        logger.info("Job cost_aggregation skipped (disabled)")
        return
    logger.info("Running daily cost aggregation")
    db = _get_db()
    try:
        from app.services.cost_tracker import aggregate_daily_costs
        result = aggregate_daily_costs(db)
        logger.info("Daily cost aggregation complete", total_cost=result.get("total_cost", 0))
    except Exception as e:
        logger.error("Daily cost aggregation failed", error=str(e))
    finally:
        db.close()


def job_monthly_cost_analysis():
    if not _is_job_enabled("cost_analysis"):
        logger.info("Job cost_analysis skipped (disabled)")
        return
    logger.info("Running monthly cost analysis")
    db = _get_db()
    try:
        from app.services.cost_tracker import generate_monthly_analysis
        result = generate_monthly_analysis(db)
        suggestions = result.get("suggestions", [])
        logger.info("Monthly cost analysis complete", suggestions=len(suggestions))
    except Exception as e:
        logger.error("Monthly cost analysis failed", error=str(e))
    finally:
        db.close()


def job_cleanup_stale_tenants():
    """Delete unverified users and empty tenants older than 72 hours. Runs daily at 3 AM UTC."""
    if not _is_job_enabled("cleanup_stale_tenants"):
        logger.info("Job cleanup_stale_tenants skipped (disabled)")
        return
    logger.info("Running stale tenant cleanup")
    from app.db.session import SessionLocal
    from app.db.models.user import User
    from app.db.models.tenant import Tenant
    from datetime import datetime, timedelta

    db = SessionLocal()
    try:
        cutoff = datetime.utcnow() - timedelta(hours=72)

        # Delete unverified users older than 72 hours
        stale_users = db.query(User).filter(
            User.is_verified == False,
            User.created_at < cutoff,
        ).all()

        deleted_users = 0
        for user in stale_users:
            db.delete(user)
            deleted_users += 1

        # Find and deactivate empty tenants (no active users) older than 72 hours
        # Skip Tenant #1 (system tenant)
        tenants_with_users = db.query(User.tenant_id).filter(User.is_active == True).distinct().subquery()
        empty_tenants = db.query(Tenant).filter(
            Tenant.tenant_id != 1,
            Tenant.is_active == True,
            ~Tenant.tenant_id.in_(db.query(tenants_with_users)),
        ).all()

        deactivated_tenants = 0
        for tenant in empty_tenants:
            tenant.is_active = False
            deactivated_tenants += 1

        db.commit()

        if deleted_users or deactivated_tenants:
            logger.info("Tenant cleanup complete",
                       deleted_users=deleted_users,
                       deactivated_tenants=deactivated_tenants)
    except Exception as e:
        logger.error("Tenant cleanup failed", error=str(e))
        db.rollback()
    finally:
        db.close()


def job_oauth_keepalive():
    """Refresh every active Microsoft OAuth mailbox so idle ones don't expire."""
    if not _is_job_enabled("oauth_keepalive"):
        logger.info("Job oauth_keepalive skipped (disabled)")
        return
    from app.core.job_lock import advisory_lock
    with advisory_lock("oauth_keepalive") as acquired:
        if not acquired:
            return
        db = _get_db()
        try:
            from app.services.oauth_helper import refresh_idle_oauth_tokens
            refresh_idle_oauth_tokens(db)
        except Exception as e:
            logger.error("OAuth keepalive failed", error=str(e))
        finally:
            db.close()


def job_refill_credit_allowances():
    """Reset every tenant's monthly credit allowance on the 1st.

    Balances also refill lazily whenever they are read, so an active tenant is
    correct even if this never runs. This sweep exists so DORMANT tenants and the
    usage screens agree with the calendar without someone having to hit an endpoint
    first — and so a month boundary is a single logged event rather than a thousand
    scattered lazy refills.
    """
    if not _is_job_enabled("credit_refill"):
        logger.info("Job credit_refill skipped (disabled)")
        return
    from app.core.job_lock import advisory_lock
    with advisory_lock("credit_refill") as acquired:
        if not acquired:
            return
        _job_refill_credit_allowances_inner()


def _job_refill_credit_allowances_inner():
    logger.info("Running monthly credit refill")
    db = _get_db()
    try:
        from app.services.credit_metering import refill_all_balances
        refilled = refill_all_balances(db)
        logger.info("Monthly credit refill complete", tenants_refilled=refilled)
    except Exception as e:
        logger.error("Monthly credit refill failed", error=str(e))
    finally:
        db.close()


def job_expire_topup_credits():
    """Lapse top-up credit lots past their validity (daily).

    A spend already expires a tenant's due lots before drawing on them; this keeps
    dormant tenants' balances and usage screens correct too.
    """
    if not _is_job_enabled("credit_topup_expiry"):
        logger.info("Job credit_topup_expiry skipped (disabled)")
        return
    from app.core.job_lock import advisory_lock
    with advisory_lock("credit_topup_expiry") as acquired:
        if not acquired:
            return
        db = _get_db()
        try:
            from app.services.credit_metering import expire_topup_lots
            lapsed = expire_topup_lots(db)
            logger.info("Top-up credit expiry complete", credits_lapsed=lapsed)
        except Exception as e:
            logger.error("Top-up credit expiry failed", error=str(e))
        finally:
            db.close()


def job_generate_monthly_invoices():
    """Generate invoices for all active tenants on the 1st of each month."""
    from app.core.config import settings as app_settings
    if not app_settings.BILLING_ENABLED:
        logger.info("Job monthly_invoices skipped (BILLING_ENABLED=false)")
        return
    if not _is_job_enabled("monthly_invoices"):
        logger.info("Job monthly_invoices skipped (disabled)")
        return
    from app.core.job_lock import advisory_lock
    with advisory_lock("monthly_invoices") as acquired:
        if not acquired:
            return
        _job_generate_monthly_invoices_inner()


def _job_generate_monthly_invoices_inner():
    logger.info("Running monthly invoice generation")
    db = _get_db()
    try:
        from app.db.models.tenant import Tenant
        from app.services.billing.invoice_generator import bulk_generate_invoices, get_billing_period
        period_start, period_end = get_billing_period()
        # Get all active tenants with monthly_price_cents > 0
        tenants = db.query(Tenant).filter(
            Tenant.is_active == True,
            Tenant.monthly_price_cents > 0,
        ).all()
        tenant_ids = [t.tenant_id for t in tenants]
        if not tenant_ids:
            logger.info("No billable tenants found")
            return
        result = bulk_generate_invoices(db, tenant_ids, period_start, period_end, created_by="scheduler")
        logger.info("Monthly invoice generation complete",
                    generated=result["generated"], skipped=result["skipped"], errors=result["errors"])
        from app.services.automation_logger import log_automation_event
        log_automation_event(db, "billing", f"Monthly invoices: {result['generated']} generated", details=result)
    except Exception as e:
        logger.error("Monthly invoice generation failed", error=str(e))
    finally:
        db.close()


def job_check_overdue_invoices():
    """Mark sent invoices as overdue where due_date < today. Runs daily."""
    from app.core.config import settings as app_settings
    if not app_settings.BILLING_ENABLED:
        return
    if not _is_job_enabled("overdue_check"):
        logger.info("Job overdue_check skipped (disabled)")
        return
    logger.info("Running overdue invoice check")
    db = _get_db()
    try:
        from app.db.models.invoice import Invoice, InvoiceStatus
        today = date.today()
        overdue = db.query(Invoice).filter(
            Invoice.status == InvoiceStatus.SENT,
            Invoice.due_date < today,
            Invoice.is_archived == False,
        ).all()
        count = 0
        for inv in overdue:
            inv.status = InvoiceStatus.OVERDUE
            count += 1
        if count:
            db.commit()
            logger.info("Marked invoices as overdue", count=count)

        # Suspend tenants past the grace window; un-suspend those with no unpaid
        # overdue invoices left (ELR-023).
        grace = app_settings.BILLING_SUSPEND_AFTER_DAYS_OVERDUE
        if grace and grace > 0:
            from app.db.models.tenant import Tenant
            from datetime import timedelta
            cutoff = today - timedelta(days=grace)
            unpaid = (InvoiceStatus.SENT, InvoiceStatus.OVERDUE)
            suspended_n = unsuspended_n = 0
            for tenant in db.query(Tenant).all():
                has_stale = db.query(Invoice.invoice_id).filter(
                    Invoice.tenant_id == tenant.tenant_id,
                    Invoice.status == InvoiceStatus.OVERDUE,
                    Invoice.due_date < cutoff,
                    Invoice.is_archived == False,
                ).first() is not None
                has_any_unpaid = db.query(Invoice.invoice_id).filter(
                    Invoice.tenant_id == tenant.tenant_id,
                    Invoice.status.in_(unpaid),
                    Invoice.is_archived == False,
                ).first() is not None
                if has_stale and not tenant.billing_suspended:
                    tenant.billing_suspended = True
                    suspended_n += 1
                elif tenant.billing_suspended and not has_any_unpaid:
                    tenant.billing_suspended = False
                    unsuspended_n += 1
            if suspended_n or unsuspended_n:
                db.commit()
                logger.info("Billing suspension sync",
                            suspended=suspended_n, unsuspended=unsuspended_n)
    except Exception as e:
        logger.error("Overdue invoice check failed", error=str(e))
    finally:
        db.close()


def job_send_overdue_reminders():
    """Send reminders for overdue invoices. Respects interval and max reminders."""
    from app.core.config import settings as app_settings
    if not app_settings.BILLING_ENABLED:
        return
    if not _is_job_enabled("overdue_reminders"):
        logger.info("Job overdue_reminders skipped (disabled)")
        return
    logger.info("Running overdue invoice reminders")
    db = _get_db()
    try:
        from datetime import datetime, timedelta
        from app.db.models.invoice import Invoice, InvoiceStatus
        from app.db.models.tenant import Tenant
        from app.services.billing.billing_mailer import send_reminder_email

        today = date.today()
        interval = app_settings.INVOICE_REMINDER_INTERVAL_DAYS
        max_reminders = app_settings.INVOICE_MAX_REMINDERS

        overdue_invoices = db.query(Invoice).filter(
            Invoice.status == InvoiceStatus.OVERDUE,
            Invoice.is_archived == False,
            Invoice.reminder_count < max_reminders,
        ).all()

        sent = 0
        for inv in overdue_invoices:
            # Check interval since last reminder
            if inv.last_reminder_at:
                next_reminder = inv.last_reminder_at + timedelta(days=interval)
                if datetime.utcnow() < next_reminder:
                    continue

            tenant = db.query(Tenant).filter(Tenant.tenant_id == inv.tenant_id).first()
            if not tenant:
                continue

            days_overdue = (today - inv.due_date).days
            if send_reminder_email(inv, tenant, days_overdue):
                inv.reminder_count += 1
                inv.last_reminder_at = datetime.utcnow()
                sent += 1

        if sent:
            db.commit()
            logger.info("Overdue reminders sent", count=sent)
    except Exception as e:
        logger.error("Overdue reminder sending failed", error=str(e))
    finally:
        db.close()


def job_campaign_health_scores():
    """Recalculate campaign health scores for all active campaigns. Daily at 4:45 AM UTC."""
    if not _is_job_enabled("campaign_health_scores"):
        logger.info("Job campaign_health_scores skipped (disabled)")
        return
    logger.info("Running campaign health score recalculation")
    db = _get_db()
    try:
        from app.services.campaign_health import recalculate_all_health_scores
        result = recalculate_all_health_scores(db)
        logger.info("Campaign health scores complete", result=result)
    except Exception as e:
        logger.error("Campaign health scores failed", error=str(e))
    finally:
        db.close()


def job_ab_optimize():
    """Run A/B test auto-optimization across all active campaigns. Daily at 5 AM UTC."""
    if not _is_job_enabled("ab_optimize"):
        logger.info("Job ab_optimize skipped (disabled)")
        return
    logger.info("Running A/B test auto-optimization")
    db = _get_db()
    try:
        from app.services.ab_optimizer import auto_optimize_all_campaigns
        result = auto_optimize_all_campaigns(db)
        logger.info("A/B optimization complete", result=result)
    except Exception as e:
        logger.error("A/B optimization failed", error=str(e))
    finally:
        db.close()


def job_slow_ramp_increment():
    """Increment slow_ramp_current_day for active campaigns with slow ramp. Daily at 00:10 UTC."""
    if not _is_job_enabled("slow_ramp_increment"):
        logger.info("Job slow_ramp_increment skipped (disabled)")
        return
    logger.info("Running slow ramp day increment")
    db = _get_db()
    try:
        from app.db.models.campaign import Campaign, CampaignStatus
        campaigns = db.query(Campaign).filter(
            Campaign.status == CampaignStatus.ACTIVE,
            Campaign.slow_ramp_enabled == True,
        ).all()
        updated = 0
        for c in campaigns:
            c.slow_ramp_current_day = (c.slow_ramp_current_day or 0) + 1
            updated += 1
        if updated:
            db.commit()
        logger.info("Slow ramp increment complete", updated=updated)
    except Exception as e:
        logger.error("Slow ramp increment failed", error=str(e))
    finally:
        db.close()


def job_auto_pause_check():
    """Hourly campaign health check — auto-pause on bounce/spam threshold breach."""
    if not _is_job_enabled("auto_pause_check"):
        logger.info("Job auto_pause_check skipped (disabled)")
        return
    logger.info("Running campaign auto-pause health check")
    db = _get_db()
    try:
        from app.services.auto_pause_monitor import check_campaign_health
        result = check_campaign_health(db)
        logger.info("Auto-pause check complete", result=result)
    except Exception as e:
        logger.error("Auto-pause check failed", error=str(e))
    finally:
        db.close()


def job_retention_purge():
    """Purge archived records older than DATA_RETENTION_DAYS. Daily at 4:30 AM UTC."""
    if not _is_job_enabled("retention_purge"):
        logger.info("Job retention_purge skipped (disabled)")
        return
    from app.core.job_lock import advisory_lock
    with advisory_lock("retention_purge") as acquired:
        if not acquired:
            return
        from app.services.retention import purge_archived_records
        purge_archived_records()


def job_intent_signals_daily():
    """Daily intent signal check — runs fast/free sources (NPI, Crunchbase, GitHub, Hiring Signal)."""
    if not _is_job_enabled("intent_signals"):
        logger.info("Job intent_signals_daily skipped (disabled)")
        return
    from app.core.job_lock import advisory_lock
    with advisory_lock("intent_signals_daily") as acquired:
        if not acquired:
            return
        logger.info("Running daily intent signal check")
        for tid in _get_active_tenant_ids():
            try:
                _db = _get_db()
                try:
                    if not _tenant_can_afford(_db, tid, "intent_scan"):
                        continue
                finally:
                    _db.close()
                from app.services.intent_engine import run_intent_engine
                result = run_intent_engine(tenant_id=tid, schedule_type="daily")
                logger.info(
                    "Daily intent signals complete",
                    tenant_id=tid,
                    signals_checked=result.get("signals_checked", 0),
                    leads_created=result.get("leads_created", 0),
                    scores_updated=result.get("scores_updated", 0),
                )
                db = _get_db()
                try:
                    from app.services.automation_logger import log_automation_event
                    log_automation_event(
                        db, "intent_signals",
                        f"Daily intent signals: {result.get('leads_created', 0)} leads, {result.get('scores_updated', 0)} scores updated",
                        details=result,
                    )
                finally:
                    db.close()
            except Exception as e:
                logger.error("Daily intent signals failed", tenant_id=tid, error=str(e))


def job_intent_signals_weekly():
    """Weekly deep scan — runs heavier sources (BuiltWith, PageSpeed, News Signal)."""
    if not _is_job_enabled("intent_signals"):
        logger.info("Job intent_signals_weekly skipped (disabled)")
        return
    from app.core.job_lock import advisory_lock
    with advisory_lock("intent_signals_weekly") as acquired:
        if not acquired:
            return
        logger.info("Running weekly intent signal deep scan")
        for tid in _get_active_tenant_ids():
            try:
                _db = _get_db()
                try:
                    if not _tenant_can_afford(_db, tid, "intent_scan"):
                        continue
                finally:
                    _db.close()
                from app.services.intent_engine import run_intent_engine
                result = run_intent_engine(tenant_id=tid, schedule_type="weekly")
                logger.info(
                    "Weekly intent signals complete",
                    tenant_id=tid,
                    signals_checked=result.get("signals_checked", 0),
                    leads_created=result.get("leads_created", 0),
                    scores_updated=result.get("scores_updated", 0),
                )
                db = _get_db()
                try:
                    from app.services.automation_logger import log_automation_event
                    log_automation_event(
                        db, "intent_signals",
                        f"Weekly intent deep scan: {result.get('leads_created', 0)} leads, {result.get('scores_updated', 0)} scores updated",
                        details=result,
                    )
                finally:
                    db.close()
            except Exception as e:
                logger.error("Weekly intent signals failed", tenant_id=tid, error=str(e))


def _is_scheduler_running_in_another_worker() -> bool:
    """Check if another uvicorn worker owns the scheduler lock."""
    import sys
    if sys.platform == "win32":
        return False
    try:
        import fcntl
        lock_path = "/tmp/neuraforz-scheduler.lock"
        fd = open(lock_path, "r")
        try:
            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
            # Lock acquired — no other worker holds it, so scheduler is NOT running
            fcntl.flock(fd, fcntl.LOCK_UN)
            fd.close()
            return False
        except OSError:
            # Lock held by another process — scheduler IS running there
            fd.close()
            return True
    except FileNotFoundError:
        return False
    except Exception:
        return False


def get_scheduler_status() -> dict:
    if _scheduler:
        jobs = []
        for job in _scheduler.get_jobs():
            jobs.append({"id": job.id, "name": job.name, "next_run": str(job.next_run_time) if job.next_run_time else None})
        return {"running": _scheduler.running, "jobs": jobs}

    # This worker doesn't own the scheduler — check if another worker does
    running_elsewhere = _is_scheduler_running_in_another_worker()
    return {"running": running_elsewhere, "jobs": []}
