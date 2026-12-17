import base64
from fastapi.testclient import TestClient

from app.config import get_settings
from app.main import app
from app.services.vision_service import vision_service


client = TestClient(app)
SAMPLE_PNG_B64 = base64.b64encode(b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR").decode("ascii")


def _auth_headers() -> dict[str, str]:
    token = get_settings().internal_service_token or "test-internal-token-123456"
    return {"X-Internal-Token": token}


def test_vision_endpoints_require_internal_token():
    res = client.post(
        "/triage/visual-analysis",
        json={"complaint_id": "c1", "complaint_description": "Water leak", "department": "Water"},
    )
    assert res.status_code == 401


def test_visual_analysis_insufficient_evidence_triggers_human_review():
    res = client.post(
        "/triage/visual-analysis",
        headers=_auth_headers(),
        json={
            "complaint_id": "c1",
            "complaint_description": "Overflowing storm drain near main road",
            "department": "Sanitation",
            "images": [],
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["evidence_quality"] == "INSUFFICIENT"
    assert body["requires_human_review"] is True


def test_visual_analysis_with_mocked_provider(monkeypatch):
    def fake_invoke(prompt, images):
        return (
            {
                "visual_summary": "Standing water observed next to curb.",
                "observed_issues": ["Blocked stormwater grate"],
                "possible_cause": "Debris accumulation over drain inlet",
                "suggested_actions": ["Clear surface debris and inspect drain line"],
                "visible_safety_concerns": ["Slippery road edge"],
                "evidence_quality": "HIGH",
                "confidence": 0.86,
                "requires_human_review": False,
                "limitations": "Surface view only.",
            },
            "openai:gpt-4o-mini",
        )

    monkeypatch.setattr(vision_service, "_invoke_provider", fake_invoke)

    res = client.post(
        "/triage/visual-analysis",
        headers=_auth_headers(),
        json={
            "complaint_id": "c1",
            "complaint_description": "Blocked drain",
            "department": "Sanitation",
            "images": [
                {
                    "filename": "before1.png",
                    "mime_type": "image/png",
                    "base64_data": SAMPLE_PNG_B64,
                    "label": "BEFORE",
                }
            ],
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["evidence_quality"] == "HIGH"
    assert body["provider"] == "openai:gpt-4o-mini"
    assert "Standing water" in body["visual_summary"]


def test_before_after_comparison_with_mocked_provider_and_missing_after(monkeypatch):
    res_missing = client.post(
        "/triage/before-after-comparison",
        headers=_auth_headers(),
        json={
            "complaint_id": "c1",
            "complaint_description": "Blocked drain",
            "department": "Sanitation",
            "before_images": [
                {
                    "filename": "before1.png",
                    "mime_type": "image/png",
                    "base64_data": SAMPLE_PNG_B64,
                    "label": "BEFORE",
                }
            ],
            "after_images": [],
        },
    )
    assert res_missing.status_code == 200
    assert res_missing.json()["apparent_improvement"] == "INSUFFICIENT_EVIDENCE"
    assert res_missing.json()["requires_admin_verification"] is True

    def fake_compare(prompt, images):
        return (
            {
                "before_observations": ["Debris blocking grate"],
                "after_observations": ["Grate surface appears clear"],
                "visible_changes": ["Surface debris removed"],
                "apparent_improvement": "VISIBLE_IMPROVEMENT",
                "remaining_visible_issues": [],
                "evidence_sufficiency": "SUFFICIENT",
                "confidence": 0.89,
                "requires_admin_verification": True,
                "limitations": "Surface view only.",
            },
            "gemini:gemini-2.5-flash",
        )

    monkeypatch.setattr(vision_service, "_invoke_provider", fake_compare)
    res_ok = client.post(
        "/triage/before-after-comparison",
        headers=_auth_headers(),
        json={
            "complaint_id": "c1",
            "complaint_description": "Blocked drain",
            "department": "Sanitation",
            "work_performed": "Cleared grate and flushed inlet",
            "before_images": [
                {
                    "filename": "before1.png",
                    "mime_type": "image/png",
                    "base64_data": SAMPLE_PNG_B64,
                    "label": "BEFORE",
                }
            ],
            "after_images": [
                {
                    "filename": "after1.png",
                    "mime_type": "image/png",
                    "base64_data": SAMPLE_PNG_B64,
                    "label": "AFTER",
                }
            ],
        },
    )
    assert res_ok.status_code == 200
    body = res_ok.json()
    assert body["apparent_improvement"] == "VISIBLE_IMPROVEMENT"
    assert body["requires_admin_verification"] is True
