"""Add marketing_events: first-party analytics for the public marketing site.

Revision ID: 0008_marketing_events
Revises: 0007_system_log_rows
Create Date: 2026-12-05

Landing page CRO (CR-002): page views, CTA clicks by position, scroll depth and the
signup funnel, so CTA changes can be measured. A new table only — no existing table is
touched, so the old code runs fine against the new schema during the deploy window.
Stores no IP address, user agent or other personal data (see the model docstring).
Idempotent: skipped when the table already exists (dev databases get it from the
app's create_all on startup).
"""
import sqlalchemy as sa
from alembic import op

# revision identifiers
revision = "0008_marketing_events"
down_revision = "0007_system_log_rows"
branch_labels = None
depends_on = None

TABLE = "marketing_events"


def upgrade() -> None:
    if TABLE in sa.inspect(op.get_bind()).get_table_names():
        return
    op.create_table(
        TABLE,
        sa.Column("event_id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("event", sa.String(32), nullable=False),
        sa.Column("path", sa.String(200), nullable=False),
        sa.Column("position", sa.String(60), nullable=True),
        sa.Column("session_id", sa.String(36), nullable=False),
        sa.Column("referrer_host", sa.String(255), nullable=True),
        sa.Column("utm_source", sa.String(100), nullable=True),
        sa.Column("utm_medium", sa.String(100), nullable=True),
        sa.Column("utm_campaign", sa.String(100), nullable=True),
        sa.Column("device", sa.String(10), nullable=True),
        sa.Column("value", sa.Integer(), nullable=True),
        # Columns every model inherits from app.db.base.Base
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.Column("is_archived", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.create_index("idx_mkt_event_time", TABLE, ["event", "created_at"])
    op.create_index("idx_mkt_session", TABLE, ["session_id"])
    op.create_index(op.f("ix_marketing_events_is_archived"), TABLE, ["is_archived"])


def downgrade() -> None:
    if TABLE not in sa.inspect(op.get_bind()).get_table_names():
        return
    op.drop_index(op.f("ix_marketing_events_is_archived"), table_name=TABLE)
    op.drop_index("idx_mkt_session", table_name=TABLE)
    op.drop_index("idx_mkt_event_time", table_name=TABLE)
    op.drop_table(TABLE)
