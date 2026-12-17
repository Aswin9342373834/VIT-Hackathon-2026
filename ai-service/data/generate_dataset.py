"""Reproducible synthetic dataset generator for JANASETU AI (200 varied citizen grievances)."""

from __future__ import annotations

import csv
import json
from collections import Counter
from pathlib import Path
import random

SEED = 2026
DATA_DIR = Path(__file__).resolve().parent
CSV_PATH = DATA_DIR / "complaints.csv"
META_PATH = DATA_DIR / "dataset_metadata.json"

CATEGORY_TARGETS = {
    "Water": 40,
    "Roads": 35,
    "Electricity": 35,
    "Sanitation": 35,
    "Health": 30,
    "Police": 25,
}

# Intentional duplicate/near-duplicate pairs (realistic paraphrased variations)
DUPLICATE_PAIRS: list[tuple[str, tuple[str, str, str, str, str], tuple[str, str, str, str, str]]] = [
    (
        "Water",
        (
            "Main drinking water supply pipe burst near Central Bus Stand, flooding the junction and leaving homes dry.",
            "CRITICAL",
            "en",
            "Major pipeline rupture causing flooding and complete supply loss",
            "Drinking water main burst near Central Bus Stand.",
        ),
        (
            "Huge underground water line broke opposite Central Bus Stand; clean water is gushing onto the road and taps have no supply.",
            "CRITICAL",
            "en",
            "Paraphrased report of Central Bus Stand water main rupture",
            "Underground water line ruptured opposite Central Bus Stand.",
        ),
    ),
    (
        "Water",
        (
            "Tap water in Sector 4 apartments smells strongly of sewage and looks muddy brown since last night.",
            "CRITICAL",
            "en",
            "Suspected sewage contamination in drinking water",
            "Contaminated foul-smelling tap water in Sector 4.",
        ),
        (
            "Sector 4-la tap water romba muddy brown-aa varuthu, drainage smell adikkuthu, drinking water unsafe-aa iruku.",
            "CRITICAL",
            "ta-en",
            "Code-mixed report of sewage-contaminated tap water in Sector 4",
            "Muddy sewage-smelling tap water reported in Sector 4.",
        ),
    ),
    (
        "Roads",
        (
            "Deep crater-like pothole at Market Junction caused two scooter skids this morning; urgent barricading needed.",
            "CRITICAL",
            "en",
            "Active road hazard causing two-wheeler accidents",
            "Deep pothole at Market Junction causing scooter accidents.",
        ),
        (
            "Market Junction signal kitta periya road pothole iruku, morning two bikes slip aagi accident aachu, immediate repair venum.",
            "CRITICAL",
            "ta-en",
            "Code-mixed report of accident-causing pothole at Market Junction",
            "Large pothole near Market Junction causing bike accidents.",
        ),
    ),
    (
        "Electricity",
        (
            "Live high-tension overhead wire snapped near Government School gate and is sparking on wet pavement.",
            "CRITICAL",
            "en",
            "Live downed power line posing electrocution danger",
            "Snapped live overhead wire sparking near school gate.",
        ),
        (
            "Government School gate pakkathula current wire cut aagi spark aaguthu, wet road-la danger iruku, power cut pannunga!",
            "CRITICAL",
            "ta-en",
            "Code-mixed emergency report of sparking live wire near school",
            "Sparking downed electric wire near Government School gate.",
        ),
    ),
    (
        "Sanitation",
        (
            "Open sewage manhole overflowing onto Ward 11 residential street creating severe biohazard and stench.",
            "CRITICAL",
            "en",
            "Raw sewage overflow creating acute public health hazard",
            "Overflowing sewage manhole contaminating street in Ward 11.",
        ),
        (
            "Ward 11 street-la drainage manhole overflow aagi full sewage road-la oduthu, unbearable smell and mosquito problem.",
            "CRITICAL",
            "ta-en",
            "Code-mixed report of overflowing sewage manhole in Ward 11",
            "Sewage manhole overflowing onto street in Ward 11.",
        ),
    ),
    (
        "Health",
        (
            "Five confirmed dengue fever cases reported in Ward 8 this week; emergency fogging and larval inspection needed.",
            "CRITICAL",
            "en",
            "Active vector-borne disease cluster requiring containment",
            "Dengue cluster in Ward 8 requires urgent fogging.",
        ),
        (
            "Ward 8-la 5 perukku dengue fever confirm aayiruku, mosquito fogging team immediate-aa anuppunga.",
            "CRITICAL",
            "ta-en",
            "Code-mixed urgent report of dengue outbreak in Ward 8",
            "Confirmed dengue cases in Ward 8 require immediate fogging.",
        ),
    ),
    (
        "Police",
        (
            "Repeated late-night chain snatching and bike theft incidents near Railway Footbridge; urgent night patrol needed.",
            "HIGH",
            "en",
            "Recurring street crime threatening commuter safety",
            "Chain snatching and theft near Railway Footbridge need night patrol.",
        ),
        (
            "Railway Footbridge kitta night time-la chain snatching and robbery romba athigam aaguthu, police patrol podunga.",
            "HIGH",
            "ta-en",
            "Code-mixed report of late-night chain snatching near Railway Footbridge",
            "Late-night chain snatching near Railway Footbridge requires patrol.",
        ),
    ),
]

# Diverse scenario building blocks per category (no cross-category leakage)
SCENARIOS: dict[str, list[tuple[str, str, str, str, str]]] = {
    "Water": [
        ("Overhead storage tank valve is jammed in {loc}, preventing morning water release.", "HIGH", "en", "Supply valve failure blocking morning distribution", "Jammed overhead tank valve blocking water release in {loc}."),
        ("Saline borewell water is mixing with municipal supply lines along {loc} east lane.", "HIGH", "en", "Brackish water intrusion degrading potable supply", "Saline water mixing with municipal supply in {loc}."),
        ("Public handpump near {loc} community ground has a broken handle and needs replacement.", "MEDIUM", "en", "Non-functional community handpump", "Broken public handpump handle in {loc}."),
        ("Water pressure drops sharply after 7 AM in {loc} multi-storey tenements.", "MEDIUM", "en", "Low morning pressure on upper floors", "Low water pressure after 7 AM in {loc}."),
        ("Street water meter chamber lid is cracked in {loc} and needs routine replacement.", "LOW", "en", "Minor meter cover maintenance", "Cracked water meter lid in {loc} needs replacement."),
        ("Tanker truck skipped {loc} cul-de-sac for two consecutive scheduled days.", "HIGH", "en", "Missed water tanker deliveries", "Water tanker missed {loc} for two days."),
        ("Chlorination smell is unusually strong in {loc} tap water since this morning.", "MEDIUM", "en", "Excessive chlorine dosing check requested", "Strong chlorine odor in {loc} tap water."),
        ("Pipeline joint weeping near {loc} corner shop wastes treated water daily.", "MEDIUM", "en", "Persistent joint leak", "Leaking water pipe joint near {loc}."),
        ("{loc}-la drinking water supply three days-aa varala, tanker van-um varala.", "HIGH", "ta-en", "Multi-day water cutoff in {loc}", "No drinking water or tanker supply for 3 days in {loc}."),
        ("{loc} street-la water pipe udanchi road full-aa thanni poguthu.", "CRITICAL", "ta-en", "Broken water pipe flooding street", "Broken water pipe flooding street in {loc}."),
        ("{loc} area-la borewell motor switch trip aagite iruku, water supply irregular-aa iruku.", "MEDIUM", "ta-en", "Intermittent borewell pump failure", "Irregular water supply due to pump tripping in {loc}."),
        ("{loc}-la water bill meter reading check panna vendiyathu iruku.", "LOW", "ta-en", "Routine meter inspection request", "Water meter reading check requested in {loc}."),
        ("{loc} பகுதியில் மூன்று நாட்களாக குடிநீர் விநியோகம் நிறுத்தப்பட்டுள்ளது.", "HIGH", "ta", "Three-day drinking water outage", "Drinking water supply halted for 3 days in {loc}."),
        ("{loc} தெருவில் குடிநீர் குழாய் உடைந்து தண்ணீர் வீணாகிறது.", "HIGH", "ta", "Broken pipe wasting drinking water", "Broken drinking water pipe in {loc}."),
        ("{loc} குடிநீர் தொட்டியை சுத்தம் செய்து குளோரின் அளவை சரிபார்க்கவும்.", "MEDIUM", "ta", "Tank cleaning and chlorination check", "Request to clean water tank in {loc}."),
        ("Illegal booster pumps connected directly to main line in {loc} starve tail-end homes.", "HIGH", "en", "Unauthorized suction pumps depriving neighbors", "Illegal booster pumps starving tail-end homes in {loc}."),
        ("Rusty sediment particles appear in {loc} tap water after line flushing.", "MEDIUM", "en", "Sediment residue in distribution line", "Rusty sediment in {loc} tap water."),
        ("Water hydrant cap is missing at {loc} junction, causing continuous trickle.", "LOW", "en", "Minor hydrant cap replacement", "Missing hydrant cap at {loc} junction."),
    ],
    "Roads": [
        ("Bridge expansion joint on {loc} river crossing has widened with exposed iron rods.", "HIGH", "en", "Structural bridge joint hazard", "Damaged bridge expansion joint in {loc}."),
        ("Heavy rain washed away asphalt along {loc} bus route, leaving sharp gravel trenches.", "HIGH", "en", "Washed-out road surface on bus route", "Washed-out asphalt on {loc} bus route."),
        ("Footpath paving slabs are loose and uneven outside {loc} post office.", "MEDIUM", "en", "Pedestrian tripping hazard on footpath", "Uneven footpath slabs in {loc}."),
        ("School zone speed breaker paint has faded completely in {loc}; repainting requested.", "LOW", "en", "Routine road marking maintenance", "Faded speed breaker paint in {loc}."),
        ("Collapsed culvert edge on {loc} approach road narrows traffic to a single lane.", "CRITICAL", "en", "Collapsed culvert narrowing roadway", "Collapsed culvert edge on {loc} road."),
        ("Unmarked excavation trench left open overnight on {loc} main street.", "CRITICAL", "en", "Unbarricaded road trench hazard", "Open unbarricaded road trench in {loc}."),
        ("Roadside retaining wall stones have shifted near {loc} slope.", "HIGH", "en", "Retaining wall instability", "Shifting retaining wall stones in {loc}."),
        ("Reflective cat-eyes are missing along {loc} curve, reducing night visibility.", "LOW", "en", "Routine road safety reflector maintenance", "Missing road reflectors on {loc} curve."),
        ("{loc} road-la storm water drain slab udanji iruku, night-la walk panna bayama iruku.", "HIGH", "ta-en", "Broken drain slab pedestrian hazard", "Broken storm drain slab in {loc}."),
        ("{loc} main road full-aa potholes, two-wheeler ride panna mudiyala.", "HIGH", "ta-en", "Severe potholes on main road", "Severe potholes along {loc} main road."),
        ("{loc} bus stop kitta road tar peel aagi dust romba parakuthu.", "MEDIUM", "ta-en", "Peeling asphalt causing dust", "Peeling road surface near {loc} bus stop."),
        ("{loc} speed breaker height romba athigama iruku, car bottom touch aaguthu.", "LOW", "ta-en", "Oversized speed bump adjustment request", "Speed breaker height adjustment requested in {loc}."),
        ("{loc} சாலையில் மழைநீர் தேங்கி பெரிய பள்ளங்கள் ஏற்பட்டுள்ளன.", "HIGH", "ta", "Waterlogged road potholes", "Waterlogged potholes on {loc} road."),
        ("{loc} பாலத்தின் பக்கவாட்டு தடுப்பு சுவர் சேதமடைந்துள்ளது.", "CRITICAL", "ta", "Damaged bridge guardrail", "Damaged bridge guardrail in {loc}."),
        ("{loc} நடைபாதை கற்கள் பெயர்ந்து நடக்க சிரமமாக உள்ளது.", "MEDIUM", "ta", "Dislodged footpath stones", "Uneven footpath stones in {loc}."),
        ("Gravel shoulder erosion along {loc} bypass forces cyclists into fast traffic.", "HIGH", "en", "Eroded road shoulder endangering cyclists", "Eroded road shoulder on {loc} bypass."),
    ],
    "Electricity": [
        ("Distribution transformer in {loc} caught fire and tripped; entire feeder is blacked out.", "CRITICAL", "en", "Transformer fire and neighborhood blackout", "Transformer fire caused blackout in {loc}."),
        ("Severe voltage surges in {loc} damaged home appliances during evening peak hours.", "HIGH", "en", "Damaging voltage fluctuations", "High voltage surges damaging appliances in {loc}."),
        ("Four LED streetlights on {loc} avenue have stayed dark for over ten days.", "MEDIUM", "en", "Prolonged streetlight outage", "Four streetlights out in {loc}."),
        ("Leaning concrete electric pole near {loc} corner tilts dangerously after gusts.", "CRITICAL", "en", "Tilting utility pole risk", "Leaning electric pole near {loc} corner."),
        ("Low-hanging service cable crosses {loc} lane at truck height.", "HIGH", "en", "Low-clearance overhead power cable", "Low-hanging electric cable in {loc}."),
        ("Feeder trips repeatedly every afternoon for 20 minutes in {loc}.", "MEDIUM", "en", "Recurring afternoon power tripping", "Frequent afternoon power tripping in {loc}."),
        ("Streetlight timer switch in {loc} stays on during daytime hours.", "LOW", "en", "Daytime streetlight timer fault", "Streetlight timer stays on in {loc}."),
        ("Exposed junction box cover on pole 18 in {loc} needs weatherproof sealing.", "MEDIUM", "en", "Open pole junction box", "Exposed junction box on pole 18 in {loc}."),
        ("{loc}-la yesterday night-la irunthu current illa, inverter-um down aayiduchu.", "HIGH", "ta-en", "Overnight power outage in {loc}", "Power outage since last night in {loc}."),
        ("{loc} street-la electric pole spark aaguthu, transformer sound romba varuthu.", "CRITICAL", "ta-en", "Sparking pole and noisy transformer", "Sparking electric pole in {loc}."),
        ("{loc} park kitta streetlight three days-aa eriyala, full dark-aa iruku.", "MEDIUM", "ta-en", "Dark street due to dead streetlights", "Streetlights out near {loc} park."),
        ("{loc} meter box door lock broken-aa iruku, routine-aa fix pannunga.", "LOW", "ta-en", "Minor meter box latch repair", "Broken meter box latch in {loc}."),
        ("{loc} பகுதியில் நேற்று இரவு முதல் தொடர்ந்து மின்சாரம் துண்டிக்கப்பட்டுள்ளது.", "HIGH", "ta", "Prolonged power outage", "Continuous power outage in {loc}."),
        ("{loc} தெருவிளக்குகள் எரியாததால் இரவில் இருட்டாக உள்ளது.", "MEDIUM", "ta", "Non-working streetlights", "Streetlights not working in {loc}."),
        ("{loc} மின்மாற்றி அருகே தீப்பொறி வருகிறது, உடனே சரி செய்யவும்.", "CRITICAL", "ta", "Transformer sparking hazard", "Sparking near transformer in {loc}."),
        ("Phase imbalance on {loc} residential line causes flickering lights.", "MEDIUM", "en", "Phase voltage imbalance", "Phase imbalance causing flickering in {loc}."),
    ],
    "Sanitation": [
        ("Municipal garbage bins near {loc} market have not been cleared for six days.", "HIGH", "en", "Six-day uncollected waste pileup", "Uncollected garbage piling up in {loc}."),
        ("Stormwater drain in {loc} is choked with plastic waste and needs desilting.", "MEDIUM", "en", "Blocked stormwater drain", "Clogged stormwater drain in {loc}."),
        ("Public convenience near {loc} bus stop lacks daily cleaning and water flushing.", "MEDIUM", "en", "Public restroom hygiene issue", "Public toilet in {loc} needs cleaning."),
        ("Dead stray animal needs urgent sanitation removal from {loc} service alley.", "HIGH", "en", "Biohazard carcass removal", "Dead animal removal needed in {loc}."),
        ("Illegal dumping of construction rubble blocks the drainage channel in {loc}.", "HIGH", "en", "Rubble dumping blocking drain", "Construction debris blocking drain in {loc}."),
        ("Compost bin lid at {loc} park is broken and needs replacement.", "LOW", "en", "Minor park bin maintenance", "Broken compost bin lid at {loc} park."),
        ("Open burning of dry leaves and plastic waste in {loc} causes thick smoke.", "HIGH", "en", "Toxic open waste burning", "Open garbage burning in {loc}."),
        ("Sweeping crew has not visited {loc} inner lanes for over a week.", "MEDIUM", "en", "Missed street sweeping schedule", "Missed street sweeping in {loc}."),
        ("{loc} area-la garbage lorry four days-aa varala, kuppai romba sernthuduchu.", "HIGH", "ta-en", "Missed garbage collection truck", "Garbage truck missed {loc} for four days."),
        ("{loc} drainage block aagi dirty water gate munnadi nikkuthu.", "CRITICAL", "ta-en", "Blocked sewage drain flooding entrance", "Blocked drain overflowing in {loc}."),
        ("{loc} park bin-la extra garbage bag vaika request, weekend crowd athigam.", "LOW", "ta-en", "Routine extra waste bin request", "Extra waste bin requested at {loc} park."),
        ("{loc} street-la sweeping daily nadakka maatenguthu, dust and litter athigam.", "MEDIUM", "ta-en", "Irregular street sweeping", "Irregular street sweeping in {loc}."),
        ("{loc} பகுதியில் குப்பைகள் அகற்றப்படாமல் துர்நாற்றம் வீசுகிறது.", "HIGH", "ta", "Uncollected garbage causing odor", "Uncollected garbage causing foul smell in {loc}."),
        ("{loc} கழிவுநீர் கால்வாய் அடைத்து சாக்கடை நீர் தெருவில் ஓடுகிறது.", "CRITICAL", "ta", "Clogged sewer overflowing onto street", "Clogged sewer overflowing in {loc}."),
        ("{loc} பொது கழிப்பறையை தினமும் சுத்தம் செய்ய நடவடிக்கை எடுக்கவும்.", "MEDIUM", "ta", "Public toilet cleaning request", "Daily cleaning requested for {loc} public toilet."),
        ("Overflowing commercial food waste skips behind {loc} plaza attract stray dogs.", "HIGH", "en", "Uncovered food waste attracting pests", "Overflowing food waste skips in {loc}."),
    ],
    "Health": [
        ("Primary Health Centre in {loc} is out of insulin and emergency tetanus vials.", "HIGH", "en", "Essential medicine stockout at PHC", "Medicine stockout at {loc} Primary Health Centre."),
        ("Stagnant rainwater pool behind {loc} community hall is breeding mosquitoes.", "MEDIUM", "en", "Mosquito breeding site", "Stagnant water breeding mosquitoes in {loc}."),
        ("Cold-chain vaccine refrigerator backup battery failed at {loc} clinic.", "CRITICAL", "en", "Vaccine storage temperature risk", "Vaccine fridge backup failed at {loc} clinic."),
        ("Request to display mobile medical camp schedule on {loc} ward notice board.", "LOW", "en", "Informational camp schedule request", "Mobile health camp schedule requested for {loc}."),
        ("Stray dog bite incidents increasing near {loc} playground; anti-rabies stock needed.", "HIGH", "en", "Rising dog-bite cases needing vaccine stock", "Anti-rabies vaccine stock needed in {loc}."),
        ("Food hygiene inspection requested for unrefrigerated dairy stalls in {loc}.", "MEDIUM", "en", "Food safety inspection request", "Food safety inspection requested in {loc}."),
        ("Maternity ward waiting room fan and drinking water cooler not working in {loc} clinic.", "MEDIUM", "en", "Patient facility maintenance at clinic", "Clinic waiting room cooler broken in {loc}."),
        ("{loc} PHC-la fever tablets and ORS packets stock illa nu solranga.", "HIGH", "ta-en", "Medicine shortage at local PHC", "Fever medicine and ORS shortage at {loc} PHC."),
        ("{loc} area-la mosquito romba athigam aayiduchu, fogging machine anuppunga.", "MEDIUM", "ta-en", "Mosquito menace requiring fogging", "Mosquito fogging requested in {loc}."),
        ("{loc} clinic waiting hall-la drinking water filter work aagala.", "LOW", "ta-en", "Clinic drinking water filter repair", "Water filter repair needed at {loc} clinic."),
        ("{loc} அரசு மருத்துவமனையில் மருந்து தட்டுப்பாடு உள்ளது, உடனே வழங்கவும்.", "HIGH", "ta", "Medicine shortage at government clinic", "Medicine shortage at {loc} clinic."),
        ("{loc} பகுதியில் கொசுத் தொல்லை அதிகமாக உள்ளது, மருந்து தெளிக்கவும்.", "MEDIUM", "ta", "Mosquito spraying request", "Mosquito fogging requested in {loc}."),
        ("Suspected food poisoning outbreak after contaminated water in {loc} hostel; medical team needed.", "CRITICAL", "en", "Acute food/waterborne illness cluster", "Suspected poisoning cluster in {loc} requires medical team."),
    ],
    "Police": [
        ("Armed snatching and robbery reported near {loc} ATM kiosk at midnight; immediate patrol needed.", "CRITICAL", "en", "Active violent theft near ATM", "Armed snatching near {loc} ATM requires urgent police patrol."),
        ("Hit-and-run car collision at {loc} highway junction; traffic blocked and eyewitnesses waiting for police.", "CRITICAL", "en", "Hit-and-run traffic crime requiring dispatch", "Hit-and-run collision at {loc} junction requires police."),
        ("Repeated pickpocketing and mobile phone theft in {loc} evening market crowd.", "HIGH", "en", "Recurring theft in crowded market", "Pickpocketing and phone theft in {loc} market."),
        ("Harassment and eve-teasing near {loc} women's college bus stop every evening.", "HIGH", "en", "Public harassment threatening safety", "Harassment reported near {loc} college bus stop."),
        ("Illegal sand lorry movement at night through {loc} residential street violates traffic ban.", "MEDIUM", "en", "Unauthorized heavy vehicle traffic at night", "Illegal night truck movement in {loc}."),
        ("Loudspeaker noise past 10:30 PM near {loc} marriage hall; noise violation check needed.", "MEDIUM", "en", "Late-night noise ordinance violation", "Late-night loudspeaker violation in {loc}."),
        ("Traffic signal controller at {loc} four-way junction is dead, causing severe gridlock.", "HIGH", "en", "Traffic signal failure causing gridlock", "Traffic signal failure at {loc} junction."),
        ("Abandoned suspicious two-wheeler parked locked for five days outside {loc} bank.", "MEDIUM", "en", "Suspicious abandoned vehicle check", "Abandoned two-wheeler outside {loc} bank."),
        ("Cyber fraud complaint regarding fake KYC call targeting senior citizens in {loc}.", "HIGH", "en", "Financial cybercrime targeting seniors", "KYC cyber fraud reported in {loc}."),
        ("Request to update beat constable contact number on {loc} community notice board.", "LOW", "en", "Routine beat contact board update", "Beat officer contact update requested in {loc}."),
        ("{loc} junction-la drunken brawl and shop vandalism nadakkuthu, police immediate-aa varanum.", "CRITICAL", "ta-en", "Active public disorder and vandalism", "Drunken brawl and vandalism at {loc} junction."),
        ("{loc} bus stop kitta mobile theft and pocket maar romba nadakkuthu.", "HIGH", "ta-en", "Frequent mobile theft at bus stop", "Mobile theft reported at {loc} bus stop."),
        ("{loc} area-la night bike racing romba noise and accident risk-aa iruku, patrol podunga.", "HIGH", "ta-en", "Illegal street bike racing at night", "Night bike racing in {loc} requires police patrol."),
        ("{loc} lane-la unauthorized lorry parking traffic-a block pannuthu.", "MEDIUM", "ta-en", "Illegal truck parking blocking lane", "Illegal lorry parking blocking {loc} lane."),
        ("{loc} community police booth board-la phone number update pannunga.", "LOW", "ta-en", "Routine police booth board update", "Police booth contact update requested in {loc}."),
        ("{loc} சந்திப்பில் போக்குவரத்து சிக்னல் வேலை செய்யாததால் கடும் நெரிசல் ஏற்பட்டுள்ளது.", "HIGH", "ta", "Traffic signal failure causing congestion", "Traffic signal failure at {loc} junction."),
        ("{loc} பகுதியில் இரவு நேர ரோந்து காவல் பணியை அதிகரிக்க வேண்டும்.", "HIGH", "ta", "Request for increased night police patrol", "Increased night police patrol requested in {loc}."),
        ("{loc} கடைவீதியில் திருட்டு சம்பவங்கள் அதிகரித்துள்ளன, நடவடிக்கை எடுக்கவும்.", "HIGH", "ta", "Rising theft incidents in market", "Rising theft incidents in {loc} market."),
    ],
}

LOCATIONS = [
    "Ward 2",
    "Ward 5",
    "Ward 7",
    "Ward 10",
    "Ward 12",
    "Ward 15",
    "Sector 3",
    "Sector 8",
    "North Avenue",
    "South Colony",
    "East Market",
    "West Extension",
    "Gandhi Nagar",
    "Station Road",
]


def build_dataset() -> list[dict[str, str]]:
    rng = random.Random(SEED)
    records: list[dict[str, str]] = []
    idx = 1

    # Add intentional duplicate pairs first
    dups_by_cat: dict[str, list[tuple[tuple[str, str, str, str, str], tuple[str, str, str, str, str]]]] = {}
    for cat, a, b in DUPLICATE_PAIRS:
        dups_by_cat.setdefault(cat, []).append((a, b))

    for category, target_count in CATEGORY_TARGETS.items():
        cat_count = 0

        # 1. Duplicate pairs
        for pair_idx, (rec_a, rec_b) in enumerate(dups_by_cat.get(category, []), start=1):
            group_id = f"{category.lower()}_dup_{pair_idx}"
            for text, urgency, lang, reason, summary in (rec_a, rec_b):
                if cat_count >= target_count:
                    break
                records.append(
                    {
                        "complaint_id": f"SYN-{idx:04d}",
                        "complaint_text": text,
                        "category": category,
                        "urgency": urgency,
                        "language": lang,
                        "urgency_reason": reason,
                        "summary_reference": summary,
                        "duplicate_group_id": group_id,
                    }
                )
                idx += 1
                cat_count += 1

        # 2. Unique varied scenarios (shuffled locations so each record is distinct)
        scenarios = list(SCENARIOS[category])
        loc_pool = list(LOCATIONS)
        rng.shuffle(loc_pool)
        scenario_cursor = 0
        pass_num = 0

        while cat_count < target_count:
            tmpl, urgency, lang, reason, sum_tmpl = scenarios[scenario_cursor % len(scenarios)]
            loc = loc_pool[(scenario_cursor + pass_num * 3) % len(loc_pool)]
            if pass_num > 0:
                loc = f"{loc} Block {pass_num + 1}"

            text = tmpl.format(loc=loc)
            summary = sum_tmpl.format(loc=loc)
            records.append(
                {
                    "complaint_id": f"SYN-{idx:04d}",
                    "complaint_text": text,
                    "category": category,
                    "urgency": urgency,
                    "language": lang,
                    "urgency_reason": reason,
                    "summary_reference": summary,
                    "duplicate_group_id": f"unique_{idx:03d}",
                }
            )
            idx += 1
            cat_count += 1
            scenario_cursor += 1
            if scenario_cursor % len(scenarios) == 0:
                pass_num += 1

    return records


def main() -> None:
    records = build_dataset()
    fieldnames = [
        "complaint_id",
        "complaint_text",
        "category",
        "urgency",
        "language",
        "urgency_reason",
        "summary_reference",
        "duplicate_group_id",
    ]

    with CSV_PATH.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(records)

    metadata = {
        "dataset_type": "synthetic",
        "seed": SEED,
        "total_records": len(records),
        "category_distribution": dict(Counter(r["category"] for r in records)),
        "urgency_distribution": dict(Counter(r["urgency"] for r in records)),
        "language_distribution": dict(Counter(r["language"] for r in records)),
        "unique_duplicate_groups": len({r["duplicate_group_id"] for r in records}),
        "privacy_notice": "100% synthetic data; contains no real citizen personal information.",
    }
    META_PATH.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    print(json.dumps(metadata, indent=2))


if __name__ == "__main__":
    main()
