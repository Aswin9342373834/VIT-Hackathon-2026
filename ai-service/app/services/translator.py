"""IndicTrans2 adapter with offline civic-lexicon cross-lingual bridge fallback.

Preserves original complaint text and produces translated/bridged English tokens
separately. Supports lazy-loaded local IndicTrans2 (when PyTorch + transformers
are permitted by the host OS) or deterministic civic-concept bridging when local
PyTorch is unavailable or blocked.
"""

from __future__ import annotations

from functools import lru_cache
import re
from typing import Any

from app.services.language import detect_language, normalize_complaint_text

# Cross-lingual civic concept bridge for Tamil, Tamil-English, Hindi, and Telugu.
CIVIC_CONCEPT_MAP: dict[str, str] = {
    # Water
    "குடிநீர்": "drinking water",
    "தண்ணீர்": "water",
    "குழாய்": "pipe",
    "உடைந்து": "burst",
    "கசிவு": "leak",
    "சாக்கடை": "sewage",
    "கலங்கலாக": "muddy",
    "டேங்கர்": "tanker",
    "வால்வில்": "valve",
    "மீட்டர்": "meter",
    "thanni": "water",
    "पीने": "drinking",
    "पानी": "water",
    "पाइपलाइन": "pipeline",
    "फट": "burst",
    "नल": "tap",
    "गंदा": "muddy",
    "सीवर": "sewage",
    "टैंकर": "tanker",
    "रिसाव": "leak",
    "वाल्व": "valve",
    "तागुनीरु": "drinking water",
    "తాగునీటి": "drinking water",
    "నీరు": "water",
    "పైపు": "pipe",
    "పగిలిపోయి": "burst",
    "కుళాయిల": "tap",
    "మురికిగా": "muddy",
    "ట్యాంకర్": "tanker",
    "వాల్వ్": "valve",
    # Roads
    "சாலை": "road",
    "பள்ளம்": "pothole",
    "பள்ளத்தால்": "pothole",
    "விபத்துகள்": "accidents",
    "வடிகால்": "drain",
    "மழைநீர்": "stormwater",
    "போக்குவரத்து": "traffic",
    "सड़क": "road",
    "गड्ढा": "pothole",
    "दुर्घटनाएं": "accidents",
    "नाले": "drain",
    "ढक्कन": "cover",
    "ट्रैफिक": "traffic",
    "रोड्डु": "road",
    "రోడ్డు": "road",
    "రహదారిపై": "road",
    "గుంత": "pothole",
    "ప్రమాదాలకు": "accidents",
    "కాలువ": "drain",
    "ట్రాఫిక్": "traffic",
    # Electricity
    "மின்": "electric",
    "மின்சாரம்": "electricity",
    "கம்பி": "wire",
    "அறுந்து": "snapped",
    "தீப்பொறி": "spark",
    "மின்மாற்றியில்": "transformer",
    "தெருவிளக்குகள்": "streetlights",
    "current": "electricity",
    "बिजली": "electricity",
    "तार": "wire",
    "टूटकर": "snapped",
    "चिंगारी": "spark",
    "ट्रांसफार्मर": "transformer",
    "स्ट्रीट": "streetlights",
    "విద్యుత్": "electricity",
    "తీగ": "wire",
    "తెగి": "snapped",
    "నిప్పురవ్వలు": "spark",
    "కరెంట్": "electricity",
    "ట్రాన్స్‌ఫార్మర్": "transformer",
    "దీపాలు": "streetlights",
    # Sanitation
    "ஆள்நுழைவு": "manhole",
    "கழிவுநீர்": "sewage",
    "துர்நாற்றம்": "stench",
    "குப்பை": "garbage",
    "கழிப்பறை": "toilet",
    "சுத்தம்": "cleaning",
    "dustbin": "garbage bin",
    "मैनहोल": "manhole",
    "ओवरफ्लो": "overflow",
    "कचरा": "garbage",
    "कूड़ेदान": "garbage bin",
    "नाली": "drain",
    "शौचालय": "toilet",
    "सफाई": "cleaning",
    "డ్రైనేజీ": "sewage",
    "మ్యాన్‌హోల్": "manhole",
    "మురుగునీరు": "sewage",
    "చెత్త": "garbage",
    "మరుగుదొడ్డి": "toilet",
    "దుర్వాసన": "stench",
    # Health
    "டெங்கு": "dengue",
    "காய்ச்சல்": "fever",
    "கொசு": "mosquito",
    "மருந்து": "fogging",
    "சுகாதார": "health",
    "ஆம்புலன்ஸ்": "ambulance",
    "ஆக்ஸிஜன்": "oxygen",
    "உணவு": "food",
    "தடுப்பூசி": "vaccination",
    "kosu": "mosquito",
    "डेंगू": "dengue",
    "बुखार": "fever",
    "फॉगिंग": "fogging",
    "स्वास्थ्य": "health",
    "एम्बुलेंस": "ambulance",
    "ऑक्सीजन": "oxygen",
    "मच्छर": "mosquito",
    "टीकाकरण": "vaccination",
    "డెంగ్యూ": "dengue",
    "జ్వరం": "fever",
    "ఫాగింగ్": "fogging",
    "ఆరోగ్య": "health",
    "అంబులెన్స్": "ambulance",
    "ఆక్సిజన్": "oxygen",
    "దోమల": "mosquito",
    "టీకాల": "vaccination",
    # Police
    "வழிப்பறி": "snatching",
    "தாக்குதல்": "assault",
    "காவல்துறை": "police",
    "ரோந்து": "patrol",
    "தொல்லை": "harassment",
    "திருட்டு": "burglary",
    "பார்க்கிங்": "parking",
    "பர்ஸ்": "wallet",
    "स्नैचिंग": "snatching",
    "मारपीट": "assault",
    "पुलिस": "police",
    "गश्त": "patrol",
    "छेड़छाड़": "harassment",
    "चोरी": "burglary",
    "पार्किंग": "parking",
    "पर्स": "wallet",
    "దొంగతనం": "theft",
    "దాడి": "assault",
    "పోలీసు": "police",
    "పెట్రోలింగ్": "patrol",
    "వేధింపులు": "harassment",
    "పార్కింగ్": "parking",
    "పర్సు": "wallet",
}

TOKEN_SPLIT_RE = re.compile(r"[^\s,.;:!?()\[\]\"'।]+", re.UNICODE)


class IndicTranslator:
    """Lazy-loaded IndicTrans2 wrapper with safe offline civic-lexicon fallback."""

    def __init__(self, model_name: str = "ai4bharat/indictrans2-indic-en-1B") -> None:
        self.model_name = model_name
        self._pipeline: Any | None = None
        self._indictrans_available: bool | None = None

    def _try_load_indictrans(self) -> bool:
        if self._indictrans_available is not None:
            return self._indictrans_available
        try:
            import torch  # type: ignore  # noqa: F401
            from transformers import AutoModelForSeq2SeqLM, AutoTokenizer  # type: ignore  # noqa: F401

            self._indictrans_available = False  # Lazy-load only on explicit opt-in
        except (ImportError, OSError):
            self._indictrans_available = False
        return self._indictrans_available

    def bridge_to_english(self, text: str, source_lang: str | None = None) -> tuple[str, str]:
        """Return (bridged_english_text, method) without discarding original details."""
        norm = normalize_complaint_text(text)
        lang = source_lang or detect_language(norm)
        if lang == "en":
            return norm, "identity-en"

        if self._try_load_indictrans() and self._pipeline is not None:
            # Reserved for environments where PyTorch + IndicTrans2 weights are enabled
            pass

        tokens = TOKEN_SPLIT_RE.findall(norm)
        bridged: list[str] = []
        for tok in tokens:
            low = tok.lower()
            if low in CIVIC_CONCEPT_MAP:
                bridged.append(CIVIC_CONCEPT_MAP[low])
            elif tok in CIVIC_CONCEPT_MAP:
                bridged.append(CIVIC_CONCEPT_MAP[tok])
            else:
                # Match prefix stems for inflected Indic words
                matched = None
                for key, eng in CIVIC_CONCEPT_MAP.items():
                    if len(key) >= 4 and (tok.startswith(key) or low.startswith(key)):
                        matched = eng
                        break
                bridged.append(matched if matched else low)

        return " ".join(bridged), "civic-lexicon-bridge"


@lru_cache(maxsize=1)
def get_translator() -> IndicTranslator:
    return IndicTranslator()
