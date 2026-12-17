from __future__ import annotations

import os
from pathlib import Path
import sys

from fastapi.testclient import TestClient

AI_SERVICE_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(AI_SERVICE_ROOT))

os.environ["INTERNAL_SERVICE_TOKEN"] = "pytest-internal-token-16-chars"

from app.main import app  # noqa: E402
from app.services.triage_service import TriageService, triage_service  # noqa: E402

client = TestClient(app)
AUTH_HEADERS = {"X-Internal-Token": "pytest-internal-token-16-chars"}


def test_health_endpoint() -> None:
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["data"]["status"] == "ok"


def test_internal_auth_rejects_missing_and_invalid_tokens() -> None:
    payload = {
        "complaint_id": "c-auth-1",
        "complaint_text": "Drinking water pipe burst near Market Road",
    }
    assert client.post("/triage/analyze", json=payload).status_code == 401
    assert (
        client.post(
            "/triage/analyze",
            json=payload,
            headers={"X-Internal-Token": "wrong-token"},
        ).status_code
        == 401
    )


def test_valid_english_triage_analysis() -> None:
    res = client.post(
        "/triage/analyze",
        headers=AUTH_HEADERS,
        json={
            "complaint_id": "JS-2026-TEST01",
            "complaint_text": "Live high-tension overhead electric wire snapped near school gate and is sparking on wet road.",
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["complaint_id"] == "JS-2026-TEST01"
    assert body["predicted_department"] == "Electricity"
    assert body["predicted_urgency"] in {"LOW", "MEDIUM", "HIGH", "CRITICAL"}
    assert 0.0 <= body["department_confidence"] <= 1.0
    assert 0.0 <= body["urgency_confidence"] <= 1.0
    assert len(body["summary"]) > 0
    assert len(body["explanation"]) > 0
    assert body["model_version"]
    assert body["processing_time_ms"] >= 0.0


def test_tamil_and_code_mixed_complaints() -> None:
    ta_res = client.post(
        "/triage/analyze",
        headers=AUTH_HEADERS,
        json={
            "complaint_id": "JS-2026-TA01",
            "complaint_text": "வார்டு 9 பகுதியில் மூன்று நாட்களாக குடிநீர் விநியோகம் முற்றிலும் நிறுத்தப்பட்டுள்ளது.",
        },
    )
    assert ta_res.status_code == 200
    assert ta_res.json()["predicted_department"] == "Water"

    mix_res = client.post(
        "/triage/analyze",
        headers=AUTH_HEADERS,
        json={
            "complaint_id": "JS-2026-MIX01",
            "complaint_text": "Ward 11 lane-la drainage manhole overflow aagi full sewage road-la oduthu, mosquitoes romba iruku.",
        },
    )
    assert mix_res.status_code == 200
    assert mix_res.json()["predicted_department"] == "Sanitation"


def test_duplicate_detection_returns_matches_and_excludes_self() -> None:
    res = client.post(
        "/triage/analyze",
        headers=AUTH_HEADERS,
        json={
            "complaint_id": "JS-2026-NEW",
            "complaint_text": "Tap water in Sector 4 apartments smells strongly of sewage and appears muddy brown.",
            "similarity_threshold": 0.2,
            "existing_complaints": [
                {
                    "complaint_id": "JS-2026-NEW",
                    "text": "Tap water in Sector 4 apartments smells strongly of sewage and appears muddy brown.",
                    "summary": "Self entry should be excluded",
                },
                {
                    "complaint_id": "JS-2026-OLD1",
                    "text": "Sector 4 tap water is muddy brown and smells of sewage since yesterday.",
                    "summary": "Muddy sewage-smelling tap water in Sector 4.",
                },
            ],
        },
    )
    assert res.status_code == 200
    body = res.json()
    match_ids = [m["complaint_id"] for m in body["similar_complaints"]]
    assert "JS-2026-NEW" not in match_ids
    assert "JS-2026-OLD1" in match_ids
    assert body["requires_human_review"] is True


def test_invalid_inputs_and_missing_model_artifacts() -> None:
    empty_res = client.post(
        "/triage/analyze",
        headers=AUTH_HEADERS,
        json={"complaint_id": "c-empty", "complaint_text": "   "},
    )
    assert empty_res.status_code == 422

    too_long_res = client.post(
        "/triage/analyze",
        headers=AUTH_HEADERS,
        json={"complaint_id": "c-long", "complaint_text": "x" * 5001},
    )
    assert too_long_res.status_code == 422

    # Missing model artifacts returns 503
    original_path = triage_service.bundle_path
    original_bundle = triage_service._bundle
    try:
        triage_service.bundle_path = Path("non_existent_bundle.pkl")
        triage_service.reset_bundle()
        missing_res = client.post(
            "/triage/analyze",
            headers=AUTH_HEADERS,
            json={"complaint_id": "c-missing", "complaint_text": "Streetlight out on 4th Cross Road."},
        )
        assert missing_res.status_code == 503
    finally:
        triage_service.bundle_path = original_path
        triage_service._bundle = original_bundle


def test_hindi_telugu_and_cross_lingual_duplicate() -> None:
    hi_res = client.post(
        "/triage/analyze",
        headers=AUTH_HEADERS,
        json={
            "complaint_id": "JS-HI-1",
            "complaint_text": "Ward 4 के पास बिजली का तार टूटकर गीली सड़क पर गिर गया है और चिंगारी निकल रही है।",
            "existing_complaints": [
                {
                    "complaint_id": "JS-EN-1",
                    "text": "Live overhead electric wire snapped near Ward 4 and is sparking on wet road.",
                    "summary": "Snapped live electric wire sparking near Ward 4.",
                    "department": "Electricity",
                    "reference_id": "JS-2026-REF1",
                }
            ],
            "similarity_threshold": 0.20,
        },
    )
    assert hi_res.status_code == 200
    hi_body = hi_res.json()
    assert hi_body["predicted_department"] == "Electricity"
    assert hi_body["detected_language"] == "hi"
    assert hi_body["translated_text"] is not None
    assert any(m["complaint_id"] == "JS-EN-1" for m in hi_body["similar_complaints"])

    te_res = client.post(
        "/triage/analyze",
        headers=AUTH_HEADERS,
        json={
            "complaint_id": "JS-TE-1",
            "complaint_text": "Ward 8 లో డెంగ్యూ జ్వరం కేసులు పెరుగుతున్నాయి, వెంటనే ఫాగింగ్ చేయండి.",
        },
    )
    assert te_res.status_code == 200
    te_body = te_res.json()
    assert te_body["predicted_department"] == "Health"
    assert te_body["detected_language"] == "te"
    assert te_body["translated_text"] is not None
