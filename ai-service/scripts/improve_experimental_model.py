"""Phase 2 experimental model improvement: controlled Police/CRITICAL augmentation + calibration.

Preserves data/processed/test.csv and production artifacts/triage_bundle.pkl untouched.
"""

from __future__ import annotations

from collections import Counter
import csv
import json
from pathlib import Path
import pickle
import sys
import time

AI_SERVICE_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(AI_SERVICE_ROOT))

from app.ml.pipeline import PureTfidfLogisticClassifier  # noqa: E402
from app.services.language import detect_language, normalize_complaint_text  # noqa: E402
from app.services.translator import get_translator  # noqa: E402
from scripts.evaluate import compute_classification_metrics, compute_per_language_f1  # noqa: E402

PROCESSED_DIR = AI_SERVICE_ROOT / "data" / "processed"
TRAIN_CSV = PROCESSED_DIR / "train.csv"
TEST_CSV = PROCESSED_DIR / "test.csv"
TRAIN_AUG_CSV = PROCESSED_DIR / "train_augmented.csv"
PROD_BUNDLE = AI_SERVICE_ROOT / "artifacts" / "triage_bundle.pkl"
RESULTS_JSON = PROCESSED_DIR / "improvement_evaluation.json"

# Diverse synthetic Police & CRITICAL training examples (non-overlapping localities/wording vs test.csv)
AUGMENTATION_SAMPLES: list[tuple[str, str, str, str]] = [
    # --- Police: English (16) ---
    ("en", "Police", "CRITICAL", "Two-wheeler riders are being chased and robbed at knifepoint near Kodambakkam flyover late at night; immediate armed patrol needed."),
    ("en", "Police", "CRITICAL", "Armed snatchers attacked a pedestrian outside Guindy Metro exit and fled on an unplated motorbike."),
    ("en", "Police", "CRITICAL", "Repeated stalking and verbal threats against female students outside Perambur railway station gate every evening."),
    ("en", "Police", "CRITICAL", "Group clash with iron rods reported outside Koyambedu wholesale market; urgent police intervention required."),
    ("en", "Police", "HIGH", "Senior citizen received fraudulent bank KYC verification call and lost savings via fake OTP link in Mylapore."),
    ("en", "Police", "HIGH", "Multiple online UPI phishing scams targeting small shopkeepers in Saidapet; cyber crime investigation requested."),
    ("en", "Police", "HIGH", "Traffic signal at Vadapalani four-road junction has stopped working, causing severe gridlock and near-miss collisions; traffic police needed."),
    ("en", "Police", "HIGH", "Evening traffic chaos at Ashok Pillar circle due to signal malfunction and wrong-side driving; deploy traffic constables."),
    ("en", "Police", "HIGH", "House break-in attempted at 2 AM in Nanganallur residential lane; lock broken and CCTV footage available."),
    ("en", "Police", "HIGH", "Two motorcycles stolen from outside Triplicane apartment block overnight; FIR and beat patrol requested."),
    ("en", "Police", "HIGH", "Harassment and eve-teasing near Chromepet bus terminus after 7 PM; women commuters feel unsafe."),
    ("en", "Police", "MEDIUM", "Loudspeaker blaring past midnight near Royapettah residential apartments despite repeated requests."),
    ("en", "Police", "MEDIUM", "Reckless drag racing by youths on East Coast Road stretch at night; speed enforcement patrol needed."),
    ("en", "Police", "MEDIUM", "Illegal double parking blocking ambulance lane outside Kilpauk hospital gate; traffic police action needed."),
    ("en", "Police", "LOW", "Lost driving license and PAN card near Egmore station concourse; requesting lost document CSR certificate."),
    ("en", "Police", "LOW", "Requesting routine police verification status update for passport renewal application in Besant Nagar."),

    # --- Police: Tamil (16) ---
    ("ta", "Police", "CRITICAL", "கோயம்பேடு பேருந்து நிலையம் அருகே இரவு நேரத்தில் கத்தி காட்டி வழிப்பறி நடந்துள்ளது; உடனே காவல்துறை ரோந்து வேண்டும்."),
    ("ta", "Police", "CRITICAL", "பெரம்பூர் கல்லூரி வாசலில் மாணவிகளுக்கு தொடர்ந்து தொல்லை மற்றும் மிரட்டல் விடுக்கப்படுகிறது; உடனடி பாதுகாப்பு தேவை."),
    ("ta", "Police", "CRITICAL", "சைதாப்பேட்டை சந்தை பகுதியில் இரு தரப்பினர் இடையே வன்முறை மோதல் ஏற்பட்டுள்ளது; உடனே போலீசார் வரவும்."),
    ("ta", "Police", "HIGH", "வடபழனி சந்திப்பில் போக்குவரத்து சிக்னல் வேலை செய்யாததால் கடும் போக்குவரத்து நெரிசல் மற்றும் விபத்து அபாயம் உள்ளது; போக்குவரத்து காவல்துறை தேவை."),
    ("ta", "Police", "HIGH", "கிண்டி ரவுண்டானா பகுதியில் சிக்னல் பழுதாகி வாகனங்கள் சிக்கித் தவிக்கின்றன; போக்குவரத்து போலீஸ் உடனே வரவும்."),
    ("ta", "Police", "HIGH", "மயிலாப்பூர் பகுதியில் முதியவரிடம் போலி கேஒய்சி அழைப்பு மூலம் சைபர் மோசடி நடந்துள்ளது; சைபர் கிரைம் புகார்."),
    ("ta", "Police", "HIGH", "அடையாறு கடைகளில் பூட்டு உடைத்து திருட்டு முயற்சி நடந்துள்ளது; இரவு நேர காவல்துறை ரோந்து அதிகரிக்கவும்."),
    ("ta", "Police", "HIGH", "திருவல்லிக்கேணி குடியிருப்பு பகுதியில் நள்ளிரவில் இருசக்கர வாகனங்கள் திருடப்பட்டுள்ளன; சிசிடிவி ஆய்வு தேவை."),
    ("ta", "Police", "HIGH", "தாம்பரம் ரயில் நிலையம் வெளியே பெண்களுக்கு ஈவ்-டீசிங் தொல்லை அதிகமாக உள்ளது; காவலர் பாதுகாப்பு வேண்டும்."),
    ("ta", "Police", "MEDIUM", "ராயப்பேட்டை தெருவில் இரவு 11 மணிக்கு மேல் அதிக சத்தத்துடன் ஒலிபெருக்கி போட்டு தொந்தரவு செய்கிறார்கள்."),
    ("ta", "Police", "MEDIUM", "வேளச்சேரி பிரதான சாலையில் இளைஞர்கள் அதிவேகமாக பைக் ஓட்டுகிறார்கள்; போக்குவரத்து காவல்துறை நடவடிக்கை தேவை."),
    ("ta", "Police", "MEDIUM", "எழும்பூர் மருத்துவமனை வாசலில் சட்டவிரோத பார்க்கிங் காரணமாக ஆம்புலன்ஸ் செல்ல முடியவில்லை; போக்குவரத்து போலீஸ் தேவை."),
    ("ta", "Police", "LOW", "பாரிமுனை அருகே அடையாள அட்டை மற்றும் பர்ஸ் தவறிவிட்டது; காணாமல் போன ஆவண சான்றிதழ் வேண்டும்."),
    ("ta", "Police", "LOW", "அண்ணா நகர் காவல் நிலையத்தில் பாஸ்போர்ட் சரிபார்ப்பு நிலுவை குறித்து தகவல் தேவை."),
    ("ta", "Police", "HIGH", "அம்பத்தூர் தொழிற்பேட்டை அருகே ஆன்லைன் வங்கி மோசடி புகார் பதிவு செய்ய உடனடி சைபர் பிரிவு உதவி தேவை."),
    ("ta", "Police", "MEDIUM", "மடிப்பாக்கம் குடியிருப்பு பகுதியில் சந்தேகத்திற்கிடமான நபர்கள் இரவில் சுற்றித் திரிகிறார்கள்; இரவு ரோந்து வேண்டும்."),

    # --- Police: Tanglish (16) ---
    ("ta-en", "Police", "CRITICAL", "Guindy subway kitta night-la knife kaatti chain snatching nadanthuruku, immediate police patrol anuppunga."),
    ("ta-en", "Police", "CRITICAL", "Perambur college bus stop pakkathula girls-ku daily eve-teasing and harassment iruku, urgent police protection venum."),
    ("ta-en", "Police", "CRITICAL", "Koyambedu market-la violent fight nadakkuthu, weapons use panranga, immediate police squad venum."),
    ("ta-en", "Police", "HIGH", "Vadapalani junction-la traffic signal work aagala, romba traffic jam and accident risk iruku, traffic police venum."),
    ("ta-en", "Police", "HIGH", "Mylapore-la fake KYC call panni senior citizen account-la irundhu panam eduthutanga, cyber fraud complaint podanum."),
    ("ta-en", "Police", "HIGH", "Nanganallur street-la night house lock break panni theft try pannanga, beat police patrol podunga."),
    ("ta-en", "Police", "HIGH", "Triplicane apartment parking-la two bikes stolen aagiduchu, CCTV check panni FIR register pannunga."),
    ("ta-en", "Police", "HIGH", "Tambaram railway gate kitta women commuters-ku harassment problem iruku, evening police constable venum."),
    ("ta-en", "Police", "MEDIUM", "Royapettah area-la midnight-ku mela loudspeaker sound romba athigamaa iruku, police warn pannunga."),
    ("ta-en", "Police", "MEDIUM", "ECR road-la night-la rash bike racing nadakkuthu, traffic police speed check podunga."),
    ("ta-en", "Police", "MEDIUM", "Kilpauk hospital gate munnadi illegal parking-aala ambulance block aaguthu, traffic police action venum."),
    ("ta-en", "Police", "LOW", "Egmore station pakkathula wallet and driving license miss aagiduchu, lost document CSR venum."),
    ("ta-en", "Police", "LOW", "Besant Nagar police station-la passport verification status check panna request."),
    ("ta-en", "Police", "HIGH", "Saidapet-la online UPI scam nadanthuruku, cyber crime police trace panni action edukanum."),
    ("ta-en", "Police", "MEDIUM", "Madipakkam lane-la night time-la suspicious strangers suthuranga, night beat patrol increase pannunga."),
    ("ta-en", "Police", "HIGH", "Ashok Nagar junction-la signal failure-aala heavy traffic jam aaguthu, traffic police control pannunga."),

    # --- Additional CRITICAL Emergencies across Electricity, Health, Roads, Sanitation, Water (36) ---
    ("en", "Electricity", "CRITICAL", "Tilted concrete electricity pole near Nungambakkam school corner is leaning dangerously with live wires sparking."),
    ("en", "Electricity", "CRITICAL", "High-tension feeder cable snapped near Porur junction and is throwing sparks onto wet asphalt; emergency shutdown needed."),
    ("ta", "Electricity", "CRITICAL", "நுங்கம்பாக்கம் பள்ளி அருகே சாய்ந்த மின்கம்பத்தில் இருந்து உயரழுத்த மின் கம்பி தீப்பொறி கக்குகிறது; உடனே மின்சாரம் துண்டிக்கவும்."),
    ("ta-en", "Electricity", "CRITICAL", "Porur school corner-la concrete electric pole tilt aagi live wire spark aaguthu, electrocution danger iruku."),
    ("en", "Health", "CRITICAL", "Suspected food poisoning outbreak in Tondiarpet hostel after contaminated water; 12 students vomiting and needing emergency ambulance."),
    ("en", "Health", "CRITICAL", "Severe dengue cluster in Washermanpet with high fever hospitalizations; urgent medical camp and emergency fogging needed."),
    ("ta", "Health", "CRITICAL", "தண்டையார்பேட்டை விடுதியில் கழிவுநீர் கலந்த குடிநீரால் மாணவர்களுக்கு வாந்தி மயக்கம் ஏற்பட்டுள்ளது; அவசர மருத்துவ முகாம் வேண்டும்."),
    ("ta-en", "Health", "CRITICAL", "Tondiarpet hostel-la contaminated water-aala food poisoning outbreak aagi students hospital admit aaguranga, emergency medical team venum."),
    ("en", "Roads", "CRITICAL", "Massive crater pothole at Pallavaram flyover ramp caused three scooter skids this morning; emergency barricading required."),
    ("en", "Roads", "CRITICAL", "Road asphalt caved in leaving a deep sinkhole across Medavakkam main carriageway; active accident hazard."),
    ("ta", "Roads", "CRITICAL", "பல்லாவரம் பாலம் அருகே சாலையில் உள்ள பெரிய பள்ளத்தால் இருசக்கர வாகனங்கள் விபத்தில் சிக்குகின்றன; உடனே தடுப்பு வைக்கவும்."),
    ("ta-en", "Roads", "CRITICAL", "Pallavaram flyover ramp-la periya pothole iruku, morning three scooters skid aagi accident aachu, immediate repair venum."),
    ("en", "Sanitation", "CRITICAL", "Blocked main sewer line in Royapuram overflowing raw sewage directly onto residential street and school entrance."),
    ("en", "Sanitation", "CRITICAL", "Broken sewage chamber flooding Thiruvottiyur lane with foul human waste creating acute biohazard."),
    ("ta", "Sanitation", "CRITICAL", "ராயபுரம் தெருவில் கழிவுநீர் கால்வாய் அடைத்து சாக்கடை நீர் வீடுகளுக்குள் புகுகிறது; உடனே சுத்தம் செய்யவும்."),
    ("ta-en", "Sanitation", "CRITICAL", "Royapuram street-la main drainage block aagi raw sewage road full-aa overflow aaguthu, severe health hazard."),
    ("en", "Water", "CRITICAL", "Main 18-inch drinking water trunk pipe ruptured at Madhavaram junction flooding homes and cutting off supply."),
    ("en", "Water", "CRITICAL", "Tap water in Adyar block smells strongly of raw sewage and is dark brown; unsafe for children."),
    ("ta", "Water", "CRITICAL", "மாதவரம் சந்திப்பில் பிரதான குடிநீர் குழாய் உடைந்து தண்ணீர் வீணாகிறது; உடனே சரிசெய்யவும்."),
    ("ta-en", "Water", "CRITICAL", "Madhavaram street-la main water pipe udanchi road full-aa thanni oduthu, veetuku drinking water illa."),
    ("en", "Electricity", "CRITICAL", "Transformer exploded with thick smoke and burning oil smell outside Padi residential apartments."),
    ("ta", "Electricity", "CRITICAL", "பாடி குடியிருப்பு அருகே மின்மாற்றி வெடித்து புகை வருகிறது; தீ விபத்து அபாயம் உள்ளது."),
    ("ta-en", "Electricity", "CRITICAL", "Padi transformer blast aagi smoke varuthu, fire accident danger iruku immediate power cut pannunga."),
    ("en", "Health", "CRITICAL", "Primary health centre emergency ward has no oxygen cylinders or standby ambulance during heatstroke surge."),
    ("ta", "Health", "CRITICAL", "ஆரம்ப சுகாதார நிலையத்தில் அவசர ஆக்ஸிஜன் மற்றும் ஆம்புலன்ஸ் வசதி இல்லை; உடனே ஏற்பாடு செய்யவும்."),
    ("ta-en", "Health", "CRITICAL", "PHC hospital-la emergency oxygen cylinder-um ambulance-um illa, critical patients suffer aaguranga."),
    ("en", "Roads", "CRITICAL", "Unmarked open manhole on dark arterial road near Ambattur caused a serious motorcycle crash."),
    ("ta", "Roads", "CRITICAL", "அம்பத்தூர் பிரதான சாலையில் மூடி இல்லாத ஆழமான குழியால் வாகன விபத்து ஏற்பட்டுள்ளது; உடனே மூடவும்."),
    ("ta-en", "Roads", "CRITICAL", "Ambattur main road-la open manhole-la bike vizhunthu accident aagiduchu, immediate barricade venum."),
    ("en", "Sanitation", "CRITICAL", "Biomedical waste dumped beside open drainage canal near hospital compound creating severe infection risk."),
    ("ta", "Sanitation", "CRITICAL", "மருத்துவமனை அருகே திறந்த கால்வாயில் மருத்துவ கழிவுகள் கொட்டப்பட்டுள்ளன; உடனே அகற்றவும்."),
    ("ta-en", "Sanitation", "CRITICAL", "Hospital pakkathula open drain-la medical waste dump pannirukanga, biohazard risk romba athigam."),
    ("en", "Water", "CRITICAL", "Sewage backflow mixed into overhead drinking water sump in Velachery apartments causing acute stomach illness."),
    ("ta", "Water", "CRITICAL", "வேளச்சேரி குடிநீர் தொட்டியில் கழிவுநீர் கலந்துள்ளது; உடனே சுத்தம் செய்து மாற்று குடிநீர் வழங்கவும்."),
    ("ta-en", "Water", "CRITICAL", "Velachery drinking water sump-la sewage mix aagiduchu, children sick aaguranga immediate action venum."),
    ("en", "Police", "CRITICAL", "Hit-and-run speeding car injured pedestrian near Koyambedu signal; urgent ambulance and police interception needed."),
]


def load_csv(path: Path) -> list[dict[str, str]]:
    with path.open("r", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def feat_text(r: dict[str, str]) -> str:
    raw = normalize_complaint_text(r["original_text"])
    lang = detect_language(raw)
    if lang == "en":
        return raw
    bridged, _ = get_translator().bridge_to_english(raw, lang)
    return f"{raw} {bridged}".strip()


def predict_urgency_calibrated(model: PureTfidfLogisticClassifier, texts: list[str], critical_thresh: float = 0.28) -> list[str]:
    """Safety-first urgency prediction: flag CRITICAL if P(CRITICAL) >= critical_thresh."""
    classes = list(model.classes_)
    crit_idx = classes.index("CRITICAL") if "CRITICAL" in classes else -1
    preds: list[str] = []
    for probs in model.predict_proba(texts):
        best_idx = max(range(len(probs)), key=lambda i: probs[i])
        if crit_idx != -1 and probs[crit_idx] >= critical_thresh:
            preds.append("CRITICAL")
        else:
            preds.append(classes[best_idx])
    return preds


def main() -> None:
    train_rows = load_csv(TRAIN_CSV)
    test_rows = load_csv(TEST_CSV)

    aug_rows: list[dict[str, str]] = []
    for idx, (lang, dept, urg, text) in enumerate(AUGMENTATION_SAMPLES, start=1):
        aug_rows.append(
            {
                "record_id": f"AUG-{idx:04d}",
                "source": "synthetic_phase2_aug",
                "original_text": text,
                "normalized_text": normalize_complaint_text(text),
                "english_gloss": text if lang == "en" else "",
                "language": lang,
                "intent": "complaint",
                "original_category": dept.lower(),
                "department": dept,
                "urgency": urg,
                "duplicate_group_id": f"AUG-GRP-{idx:04d}",
            }
        )

    combined_train = train_rows + aug_rows
    fieldnames = list(train_rows[0].keys())
    with TRAIN_AUG_CSV.open("w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fieldnames)
        w.writeheader()
        w.writerows(combined_train)

    test_x = [feat_text(r) for r in test_rows]
    y_dept_test = [r["department"] for r in test_rows]
    y_urg_test = [r["urgency"] for r in test_rows]
    dept_labels = sorted(set(y_dept_test))
    urg_labels = ["LOW", "MEDIUM", "HIGH", "CRITICAL"]

    # 1. Existing production model
    with PROD_BUNDLE.open("rb") as f:
        prod = pickle.load(f)
    t0 = time.perf_counter()
    prod_dept_pred = prod["department_model"].predict(test_x)
    prod_urg_pred = prod["urgency_model"].predict(test_x)
    prod_lat = round(((time.perf_counter() - t0) * 1000.0) / len(test_x), 3)

    # 2. Improved experimental model trained on train_augmented.csv
    aug_train_x = [feat_text(r) for r in combined_train]
    imp_dept = PureTfidfLogisticClassifier(epochs=140, lr=0.6, l2=1e-4, seed=2026).fit(
        aug_train_x, [r["department"] for r in combined_train]
    )
    imp_urg = PureTfidfLogisticClassifier(epochs=140, lr=0.6, l2=1e-4, seed=2026).fit(
        aug_train_x, [r["urgency"] for r in combined_train]
    )

    t1 = time.perf_counter()
    imp_dept_pred = imp_dept.predict(test_x)
    imp_urg_pred = predict_urgency_calibrated(imp_urg, test_x, critical_thresh=0.28)
    imp_lat = round(((time.perf_counter() - t1) * 1000.0) / len(test_x), 3)

    prod_dept_m = compute_classification_metrics(y_dept_test, prod_dept_pred, dept_labels)
    prod_urg_m = compute_classification_metrics(y_urg_test, prod_urg_pred, urg_labels)
    imp_dept_m = compute_classification_metrics(y_dept_test, imp_dept_pred, dept_labels)
    imp_urg_m = compute_classification_metrics(y_urg_test, imp_urg_pred, urg_labels)

    prod_lang_f1 = compute_per_language_f1(test_rows, y_dept_test, prod_dept_pred, dept_labels)
    imp_lang_f1 = compute_per_language_f1(test_rows, y_dept_test, imp_dept_pred, dept_labels)

    # Confusion matrix helper
    def conf_matrix(yt: list[str], yp: list[str], labels: list[str]) -> list[list[int]]:
        idx_map = {l: i for i, l in enumerate(labels)}
        cm = [[0] * len(labels) for _ in range(len(labels))]
        for a, b in zip(yt, yp):
            cm[idx_map[a]][idx_map[b]] += 1
        return cm

    promotion_checks = {
        "better_macro_f1": imp_dept_m["macro_f1"] > prod_dept_m["macro_f1"],
        "improved_police_recall": imp_dept_m["per_class_recall"]["Police"] > prod_dept_m["per_class_recall"]["Police"],
        "critical_recall_ge_prod": imp_urg_m["per_class_recall"]["CRITICAL"] >= prod_urg_m["per_class_recall"]["CRITICAL"],
        "no_language_degradation": all(imp_lang_f1[l] >= prod_lang_f1[l] for l in prod_lang_f1),
        "supports_all_5_languages_hi_te": False,  # combined_6dept lacks Hindi/Telugu
    }

    results = {
        "train_augmented_total": len(combined_train),
        "train_augmented_dept_dist": dict(Counter(r["department"] for r in combined_train)),
        "train_augmented_urg_dist": dict(Counter(r["urgency"] for r in combined_train)),
        "untouched_test_total": len(test_rows),
        "production_v2": {
            "department": prod_dept_m,
            "per_language_dept_f1": prod_lang_f1,
            "urgency": prod_urg_m,
            "critical_recall": prod_urg_m["per_class_recall"]["CRITICAL"],
            "latency_ms_per_record": prod_lat,
        },
        "improved_experimental": {
            "department": imp_dept_m,
            "per_language_dept_f1": imp_lang_f1,
            "urgency": imp_urg_m,
            "critical_recall": imp_urg_m["per_class_recall"]["CRITICAL"],
            "latency_ms_per_record": imp_lat,
            "dept_confusion_matrix": {"labels": dept_labels, "matrix": conf_matrix(y_dept_test, imp_dept_pred, dept_labels)},
            "urgency_confusion_matrix": {"labels": urg_labels, "matrix": conf_matrix(y_urg_test, imp_urg_pred, urg_labels)},
        },
        "promotion_checks": promotion_checks,
        "promote_to_production": all(promotion_checks.values()),
    }

    RESULTS_JSON.write_text(json.dumps(results, indent=2), encoding="utf-8")
    print(json.dumps(results, indent=2))


if __name__ == "__main__":
    main()
