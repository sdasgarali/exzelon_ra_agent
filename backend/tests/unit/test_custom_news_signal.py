"""Custom business type: news queries from "Who do you sell to?" (CR-003)."""
from unittest.mock import patch

from app.core.lob_defaults import (
    TARGET_CUSTOMERS_MAX_LEN,
    build_custom_news_queries,
    custom_lead_source_config,
    normalize_target_customers,
)
from app.services.adapters.lead_sources.news_signal import NEWS_QUERIES, NewsSignalAdapter
from app.services.intent_signal_monitor import SIGNAL_TYPES


def test_normalize_keeps_words_and_safe_punctuation():
    assert normalize_target_customers("  B2B SaaS / fintech  ") == "B2B SaaS / fintech"
    assert normalize_target_customers("Dental clinics, Texas!!") == "Dental clinics, Texas"
    assert normalize_target_customers("Tom's & Co.") == "Tom's & Co"


def test_normalize_strips_query_operators_and_caps_length():
    assert normalize_target_customers('"hospitals" OR site:evil.com') == "hospitals OR site evil.com"
    assert normalize_target_customers("<script>") == "script"
    assert len(normalize_target_customers("a" * 500)) == TARGET_CUSTOMERS_MAX_LEN
    assert normalize_target_customers("!!! ??") == ""
    assert normalize_target_customers(None) == ""


def test_build_queries_one_per_event():
    queries = build_custom_news_queries("restaurants")
    assert [q["query"] for q in queries] == [
        "restaurants expansion",
        "restaurants opens new location",
        "restaurants raises funding",
        "restaurants appoints new",
    ]
    assert build_custom_news_queries("   ") == []


def test_custom_config_feeds_the_intent_scan():
    config = custom_lead_source_config("logistics companies")
    news = config["intent_signals"]["news_event"]
    assert news["lob_type"] == "custom"
    assert len(news["queries"]) == 4
    assert config["enabled_sources"] == []  # job boards run for custom via the pipeline


def test_news_event_signal_allowed_for_custom():
    assert "custom" in SIGNAL_TYPES["news_event"]["lob_types"]
    # hiring_signal stays off for custom: no way to know which titles signal a need
    assert "custom" not in SIGNAL_TYPES["hiring_signal"]["lob_types"]


def test_adapter_runs_custom_queries():
    adapter = NewsSignalAdapter()
    items = [{"title": "Acme Logistics announces expansion into Ohio", "link": "https://n.example/1", "pub_date": ""}]
    with patch.object(adapter, "_fetch_rss", return_value=items) as rss:
        leads = adapter.fetch_leads(lob_type="custom", queries=build_custom_news_queries("logistics"))
    assert rss.call_count == 4
    assert rss.call_args_list[0].args[0] == "logistics expansion"
    assert leads and leads[0]["metadata"]["lob_type"] == "custom"


def test_adapter_custom_without_queries_returns_nothing():
    adapter = NewsSignalAdapter()
    with patch.object(adapter, "_fetch_rss") as rss:
        assert adapter.fetch_leads(lob_type="custom") == []
        assert adapter.fetch_leads(lob_type="custom", queries=[{"query": " ", "signal": "x"}, "junk"]) == []
    rss.assert_not_called()


def test_built_in_types_unchanged():
    adapter = NewsSignalAdapter()
    with patch.object(adapter, "_fetch_rss", return_value=[]) as rss:
        adapter.fetch_leads(lob_type="rcm")
    assert [c.args[0] for c in rss.call_args_list] == [q["query"] for q in NEWS_QUERIES["rcm"]]
