"""Reproducible synthetic dataset generator for JANASETU AI (1,200 multilingual grievances).

Supports English (en), Tamil script (ta), Tamil-English code-mixed (ta-en),
Hindi (hi), and Telugu (te) across 6 departments (200 records each = 1,200 total).
All records are strictly synthetic and contain no real personal information.
"""

from __future__ import annotations

import csv
import json
from collections import Counter
from pathlib import Path
import random
import unicodedata

SEED = 2026
DATA_DIR = Path(__file__).resolve().parent
CSV_PATH = DATA_DIR / "complaints.csv"
META_PATH = DATA_DIR / "dataset_metadata.json"

DEPARTMENTS = ("Water", "Roads", "Electricity", "Sanitation", "Health", "Police")
PER_DEPT_TARGET = 200
LANGUAGES = ("en", "ta", "ta-en", "hi", "te")

LOCALITIES = [
    "Ward 1", "Ward 2", "Ward 4", "Ward 7", "Ward 9", "Ward 11", "Ward 14", "Ward 18",
    "Anna Nagar", "Gandhi Market", "Central Bus Stand", "Railway Colony", "Temple Street",
    "Lake View Road", "Velachery", "Tambaram", "T Nagar", "Adyar", "Guindy", "Chromepet",
]

TIME_PHRASES = {
    "en": ["since yesterday", "for 3 days", "since last night", "for over a week", "since this morning"],
    "ta": ["நேற்றிலிருந்து", "மூன்று நாட்களாக", "இன்று காலை முதல்", "ஒரு வாரமாக", "கடந்த இரவு முதல்"],
    "ta-en": ["innaiku morning-la irundhu", "3 days-aa", "yesterday night-la irundhu", "one week-aa", "romba neramaa"],
    "hi": ["कल से", "तीन दिनों से", "आज सुबह से", "पिछले एक हफ्ते से", "कल रात से"],
    "te": ["నిన్నటి నుండి", "మూడు రోజులుగా", "ఈరోజు ఉదయం నుండి", "ఒక వారంగా", "గత రాత్రి నుండి"],
}

# Department-specific realistic scenarios across all 4 urgency tiers and 5 languages.
# Each entry: (urgency, urgency_reason, {lang: (text, summary_en)})
SCENARIOS: dict[str, list[tuple[str, str, dict[str, tuple[str, str]]]]] = {
    "Water": [
        (
            "CRITICAL",
            "Main pipeline rupture causing flooding and supply loss",
            {
                "en": ("Main drinking water supply pipe burst near {loc}, flooding the junction and leaving homes dry {time}.", "Main drinking water pipe burst near {loc} causing flooding."),
                "ta": ("{loc} அருகே குடிநீர் பிரதான குழாய் உடைந்து சாலையில் தண்ணீர் பெருக்கெடுத்து ஓடுகிறது; வீடுகளுக்கு குடிநீர் வரவில்லை {time}.", "Drinking water main pipe burst near {loc}."),
                "ta-en": ("{loc} pakkathula main drinking water pipe burst aagi road full-aa thanni oduthu, veetuku water supply illa {time}.", "Drinking water pipe burst near {loc}."),
                "hi": ("{loc} के पास मुख्य पीने के पानी की पाइपलाइन फट गई है, सड़क पर पानी भर गया है और घरों में पानी नहीं आ रहा {time}।", "Main drinking water pipeline burst near {loc}."),
                "te": ("{loc} వద్ద ప్రధాన తాగునీటి పైపు పగిలిపోయి రోడ్డుపై నీరు ప్రవహిస్తోంది, ఇళ్లకు నీటి సరఫరా నిలిచిపోయింది {time}.", "Main drinking water pipeline burst near {loc}."),
            },
        ),
        (
            "CRITICAL",
            "Suspected sewage contamination in drinking water",
            {
                "en": ("Tap water in {loc} smells strongly of sewage and looks muddy brown; unsafe for drinking {time}.", "Sewage-contaminated muddy tap water reported in {loc}."),
                "ta": ("{loc} பகுதியில் குழாயில் வரும் குடிநீர் சாக்கடை நாற்றத்துடன் கலங்கலாக உள்ளது; குடிக்க பாதுகாப்பற்றதாக உள்ளது {time}.", "Contaminated foul-smelling tap water in {loc}."),
                "ta-en": ("{loc}-la tap water romba muddy brown-aa varuthu, drainage smell adikkuthu, drinking water unsafe-aa iruku {time}.", "Muddy sewage-smelling tap water in {loc}."),
                "hi": ("{loc} में नल से आ रहा पानी गंदा और बदबूदार है, इसमें सीवर का पानी मिल गया है {time}।", "Sewage-contaminated tap water in {loc}."),
                "te": ("{loc} లో కుళాయిల నుండి వస్తున్న తాగునీరు మురికిగా మరియు దుర్వాసనతో వస్తోంది {time}.", "Contaminated foul-smelling tap water in {loc}."),
            },
        ),
        (
            "HIGH",
            "Prolonged water supply outage affecting households",
            {
                "en": ("No municipal water supply has reached {loc} households {time}; residents urgently need tanker support.", "Municipal water supply outage in {loc}."),
                "ta": ("{loc} வீடுகளுக்கு மாநகராட்சி குடிநீர் விநியோகம் முற்றிலும் நிறுத்தப்பட்டுள்ளது {time}; உடனே டேங்கர் தண்ணீர் வேண்டும்.", "Municipal water supply cut off in {loc}."),
                "ta-en": ("{loc}-la metro water supply suththamaa varala {time}, tanker lorry immediate-aa anuppunga.", "Water supply disruption in {loc}."),
                "hi": ("{loc} के घरों में नगर निगम का पानी बिल्कुल नहीं आ रहा है {time}, तुरंत टैंकर की व्यवस्था करें।", "No municipal water supply in {loc}."),
                "te": ("{loc} లోని ఇళ్లకు మున్సిపల్ నీటి సరఫరా పూర్తిగా ఆగిపోయింది {time}, వెంటనే ట్యాంకర్ పంపండి.", "Municipal water outage in {loc}."),
            },
        ),
        (
            "MEDIUM",
            "Low water pressure and leaking street valve",
            {
                "en": ("Water pressure in {loc} has dropped severely due to a leaking street valve {time}.", "Low water pressure and valve leak in {loc}."),
                "ta": ("{loc} தெரு வால்வில் தண்ணீர் கசிவு காரணமாக வீடுகளுக்கு குறைந்த அழுத்தத்தில் மட்டுமே குடிநீர் வருகிறது {time}.", "Street water valve leak reducing pressure in {loc}."),
                "ta-en": ("{loc} street valve-la thanni leak aaguthu, pressure romba low-aa iruku {time}.", "Leaking water valve causing low pressure in {loc}."),
                "hi": ("{loc} में सड़क के पानी के वाल्व से रिसाव के कारण पानी का दबाव बहुत कम है {time}।", "Water valve leak causing low pressure in {loc}."),
                "te": ("{loc} వీధి వాల్వ్ లీక్ కావడం వల్ల నీటి ప్రెషర్ చాలా తక్కువగా వస్తోంది {time}.", "Leaking street valve reducing water pressure in {loc}."),
            },
        ),
        (
            "LOW",
            "Routine water meter inspection request",
            {
                "en": ("Requesting routine inspection and calibration of the domestic water meter at {loc} {time}.", "Routine water meter inspection requested at {loc}."),
                "ta": ("{loc} வீட்டு குடிநீர் மீட்டர் சரியாக ஓடுகிறதா என ஆய்வு செய்ய கோரிக்கை {time}.", "Water meter inspection requested at {loc}."),
                "ta-en": ("{loc} house water meter check panni calibrate panna request poduren {time}.", "Water meter calibration request at {loc}."),
                "hi": ("{loc} में घरेलू पानी के मीटर की नियमित जांच और रीडिंग सुधार का अनुरोध है {time}।", "Routine water meter check requested at {loc}."),
                "te": ("{loc} వద్ద ఇంటి నీటి మీటర్ తనిఖీ చేయాలని అభ్యర్థన {time}.", "Routine water meter check requested at {loc}."),
            },
        ),
    ],
    "Roads": [
        (
            "CRITICAL",
            "Deep pothole causing active two-wheeler accidents",
            {
                "en": ("Deep crater-like pothole at {loc} caused two scooter accidents {time}; urgent barricading and patching required.", "Deep pothole at {loc} causing vehicle accidents."),
                "ta": ("{loc} சாலையில் உள்ள பெரிய பள்ளத்தால் இருசக்கர வாகன விபத்துகள் நடக்கின்றன {time}; உடனே சரிசெய்ய வேண்டும்.", "Large pothole at {loc} causing accidents."),
                "ta-en": ("{loc} signal kitta periya road pothole iruku, bikes slip aagi accident aachu {time}, immediate repair venum.", "Dangerous pothole at {loc} causing bike skids."),
                "hi": ("{loc} की सड़क पर बहुत बड़ा गड्ढा है जिससे दोपहिया वाहन दुर्घटनाएं हो रही हैं {time}, तुरंत मरम्मत करें।", "Deep pothole at {loc} causing accidents."),
                "te": ("{loc} రహదారిపై పెద్ద గుంత ఏర్పడి ద్విచక్ర వాహనాలు ప్రమాదాలకు గురవుతున్నాయి {time}.", "Deep pothole at {loc} causing road accidents."),
            },
        ),
        (
            "CRITICAL",
            "Collapsed road shoulder / sinkhole risk",
            {
                "en": ("Part of the asphalt road near {loc} has caved in leaving an open sinkhole across the lane {time}.", "Road cave-in / sinkhole hazard near {loc}."),
                "ta": ("{loc} அருகே தார் சாலை உள்வாங்கி பெரிய பள்ளம் ஏற்பட்டுள்ளது {time}; போக்குவரத்து ஆபத்தாக உள்ளது.", "Road cave-in near {loc} creating traffic hazard."),
                "ta-en": ("{loc} road oram sinkhole maari road cave-in aagiduchu {time}, vehicles poga mudiyala.", "Road cave-in reported near {loc}."),
                "hi": ("{loc} के पास सड़क धंस गई है और बड़ा गड्ढा बन गया है {time}, यातायात के लिए बहुत खतरनाक है।", "Road cave-in near {loc}."),
                "te": ("{loc} వద్ద రోడ్డు కుంగిపోయి పెద్ద గుంత ఏర్పడింది {time}, వాహనాలకు ప్రమాదకరంగా ఉంది.", "Road collapse near {loc}."),
            },
        ),
        (
            "HIGH",
            "Stormwater drain grate missing on busy road",
            {
                "en": ("Heavy stormwater drain cover is missing on {loc} main road {time}, endangering pedestrians and vehicles.", "Missing stormwater drain cover on {loc} road."),
                "ta": ("{loc} பிரதான சாலையில் மழைநீர் வடிகால் மூடி காணவில்லை {time}; பாதசாரிகளுக்கு ஆபத்து.", "Missing stormwater drain cover in {loc}."),
                "ta-en": ("{loc} main road-la stormwater drain slab open-aa iruku {time}, night-la danger-aa irukum.", "Open stormwater drain cover on {loc} road."),
                "hi": ("{loc} मुख्य सड़क पर बरसाती नाले का ढक्कन गायब है {time}, पैदल चलने वालों को खतरा है।", "Missing road drain cover at {loc}."),
                "te": ("{loc} ప్రధాన రహదారిపై వర్షపు నీటి కాలువ మూత లేదు {time}, ప్రమాదకరంగా ఉంది.", "Missing stormwater drain grate on {loc}."),
            },
        ),
        (
            "MEDIUM",
            "Waterlogging and damaged asphalt",
            {
                "en": ("Uneven asphalt and stagnant rainwater on {loc} street slows down traffic {time}.", "Damaged asphalt and waterlogging on {loc}."),
                "ta": ("{loc} தெருவில் சாலை குண்டும் குழியுமாக இருப்பதால் மழைநீர் தேங்கி போக்குவரத்து பாதிக்கப்படுகிறது {time}.", "Damaged road with waterlogging in {loc}."),
                "ta-en": ("{loc} road full-aa uneven-aa iruku, rain water stagnate aagi traffic slow aaguthu {time}.", "Uneven road and waterlogging at {loc}."),
                "hi": ("{loc} की सड़क टूट गई है और पानी जमा होने से ट्रैफिक धीमा हो गया है {time}।", "Broken road and waterlogging at {loc}."),
                "te": ("{loc} రోడ్డు దెబ్బతిని నీరు నిలిచిపోవడం వల్ల ట్రాఫిక్ నెమ్మదిగా నడుస్తోంది {time}.", "Damaged road and waterlogging at {loc}."),
            },
        ),
        (
            "LOW",
            "Faded zebra crossing repainting request",
            {
                "en": ("Requesting repainting of faded zebra crossing and speed-breaker markings near {loc} {time}.", "Zebra crossing repainting requested near {loc}."),
                "ta": ("{loc} அருகே அழிந்து போன பாதசாரி கோடுகள் மற்றும் வேகத்தடை வண்ணம் பூச வேண்டும் {time}.", "Repainting of road markings requested near {loc}."),
                "ta-en": ("{loc} kitta zebra crossing paint fade aagiduchu, pudhusa paint pannunga {time}.", "Faded zebra crossing repainting at {loc}."),
                "hi": ("{loc} के पास धुंधले पड़े ज़ेबरा क्रॉसिंग और स्पीड ब्रेकर की पेंटिंग करने का अनुरोध है {time}।", "Road marking repaint request near {loc}."),
                "te": ("{loc} వద్ద చెరిగిపోయిన జీబ్రా క్రాసింగ్ రంగులు వేయాలని అభ్యర్థన {time}.", "Zebra crossing repainting requested at {loc}."),
            },
        ),
    ],
    "Electricity": [
        (
            "CRITICAL",
            "Snapped live overhead wire sparking",
            {
                "en": ("Live high-tension overhead wire snapped near {loc} and is sparking on wet pavement {time}; urgent power cut needed.", "Snapped live electric wire sparking near {loc}."),
                "ta": ("{loc} அருகே மின் கம்பி அறுந்து ஈரமான சாலையில் தீப்பொறி வருகிறது {time}; உடனே மின்சாரத்தை துண்டிக்கவும்.", "Live electric wire snapped and sparking near {loc}."),
                "ta-en": ("{loc} pakkathula current wire cut aagi spark aaguthu {time}, wet road-la danger iruku, power cut pannunga!", "Sparking live overhead wire near {loc}."),
                "hi": ("{loc} के पास बिजली का तार टूटकर गीली सड़क पर गिर गया है और चिंगारी निकल रही है {time}, तुरंत बिजली बंद करें।", "Live electric wire snapped and sparking near {loc}."),
                "te": ("{loc} వద్ద విద్యుత్ తీగ తెగి తడి రోడ్డుపై నిప్పురవ్వలు వస్తున్నాయి {time}, వెంటనే కరెంట్ ఆపండి.", "Snapped live power wire sparking near {loc}."),
            },
        ),
        (
            "CRITICAL",
            "Transformer fire / short circuit hazard",
            {
                "en": ("Distribution transformer at {loc} emitted loud sparks and heavy smoke {time}; risk of electrical fire.", "Sparking distribution transformer at {loc}."),
                "ta": ("{loc} மின்மாற்றியில் அதிக தீப்பொறியும் புகையும் வருகிறது {time}; தீ விபத்து அபாயம் உள்ளது.", "Transformer sparking and smoking at {loc}."),
                "ta-en": ("{loc} transformer-la periya sound-oda spark and smoke varuthu {time}, fire hazard iruku.", "Transformer short-circuit hazard at {loc}."),
                "hi": ("{loc} के ट्रांसफार्मर से तेज चिंगारी और धुआं निकल रहा है {time}, आग लगने का खतरा है।", "Transformer sparking and smoking at {loc}."),
                "te": ("{loc} వద్ద ట్రాన్స్‌ఫార్మర్ నుండి మంటలు మరియు పొగ వస్తున్నాయి {time}, అగ్నిప్రమాద భయం ఉంది.", "Transformer fire hazard at {loc}."),
            },
        ),
        (
            "HIGH",
            "Prolonged feeder power outage",
            {
                "en": ("Complete electricity blackout across {loc} {time} affecting medical equipment and drinking water pumps.", "Prolonged power blackout in {loc}."),
                "ta": ("{loc} பகுதியில் முழுவதுமாக மின்சாரம் துண்டிக்கப்பட்டுள்ளது {time}; குடிநீர் மோட்டார் கூட ஓடவில்லை.", "Complete power outage in {loc}."),
                "ta-en": ("{loc} area full-aa current illa {time}, voltage fluctuation illama full blackout-aa iruku.", "Area-wide power outage in {loc}."),
                "hi": ("{loc} क्षेत्र में पूरी तरह बिजली गुल है {time}, जिससे आवश्यक सेवाएं प्रभावित हो रही हैं।", "Area-wide electricity outage in {loc}."),
                "te": ("{loc} ప్రాంతంలో పూర్తిగా కరెంట్ లేదు {time}, ప్రజలు ఇబ్బంది పడుతున్నారు.", "Complete power blackout in {loc}."),
            },
        ),
        (
            "MEDIUM",
            "Streetlights not working along residential lane",
            {
                "en": ("Six LED streetlights along {loc} lane have been dark {time}, making evening commutes unsafe.", "Non-functional streetlights along {loc}."),
                "ta": ("{loc} தெருவில் உள்ள தெருவிளக்குகள் எரியவில்லை {time}; இரவில் நடமாட சிரமமாக உள்ளது.", "Streetlights not working in {loc}."),
                "ta-en": ("{loc} street lights ellam off-aa iruku {time}, night time romba dark-aa iruku.", "Dark streetlights in {loc}."),
                "hi": ("{loc} की गली में स्ट्रीट लाइटें खराब पड़ी हैं {time}, रात में अंधेरा रहता है।", "Faulty streetlights in {loc}."),
                "te": ("{loc} వీధిలో వీధి దీపాలు వెలగడం లేదు {time}, రాత్రిపూట చీకటిగా ఉంది.", "Broken streetlights in {loc}."),
            },
        ),
        (
            "LOW",
            "Electricity billing / meter display query",
            {
                "en": ("Digital electricity meter display at {loc} is unreadable and needs scheduled replacement {time}.", "Electricity meter display replacement requested at {loc}."),
                "ta": ("{loc} மின்சார மீட்டர் திரை தெளிவாக தெரியவில்லை; மாற்றம் செய்ய கோரிக்கை {time}.", "Unreadable electric meter replacement requested at {loc}."),
                "ta-en": ("{loc} EB meter display correct-aa theriyala {time}, technician anuppi check pannunga.", "EB meter display check at {loc}."),
                "hi": ("{loc} में बिजली मीटर की स्क्रीन साफ नहीं दिख रही है, जांच का अनुरोध है {time}।", "Electricity meter display check requested at {loc}."),
                "te": ("{loc} వద్ద కరెంట్ మీటర్ డిస్‌ప్లే కనిపించడం లేదు, తనిఖీ చేయండి {time}.", "Electric meter display inspection at {loc}."),
            },
        ),
    ],
    "Sanitation": [
        (
            "CRITICAL",
            "Raw sewage manhole overflowing onto street",
            {
                "en": ("Open sewage manhole is overflowing onto {loc} residential street {time}, creating a severe biohazard.", "Overflowing raw sewage manhole in {loc}."),
                "ta": ("{loc} தெருவில் சாக்கடை ஆள்நுழைவு தொட்டி நிரம்பி கழிவுநீர் சாலையில் ஓடுகிறது {time}; கடும் துர்நாற்றம்.", "Sewage manhole overflowing onto street in {loc}."),
                "ta-en": ("{loc} street-la drainage manhole overflow aagi full sewage road-la oduthu {time}, unbearable smell.", "Overflowing sewage manhole in {loc}."),
                "hi": ("{loc} की गली में सीवर का मैनहोल ओवरफ्लो हो रहा है और गंदा पानी सड़क पर बह रहा है {time}।", "Overflowing sewage manhole in {loc}."),
                "te": ("{loc} వీధిలో డ్రైనేజీ మ్యాన్‌హోల్ పొంగి మురుగునీరు రోడ్డుపై ప్రవహిస్తోంది {time}.", "Overflowing sewage manhole in {loc}."),
            },
        ),
        (
            "HIGH",
            "Uncollected rotting garbage pile attracting pests",
            {
                "en": ("Municipal garbage bins at {loc} have not been cleared {time}; rotting waste is attracting stray dogs and flies.", "Uncollected rotting garbage pile at {loc}."),
                "ta": ("{loc} குப்பை தொட்டிகள் அள்ளப்படாமல் குப்பைகள் மலைபோல் குவிந்து துர்நாற்றம் வீசுகிறது {time}.", "Uncollected garbage piling up at {loc}."),
                "ta-en": ("{loc}-la dustbin garbage collect pannama {time} waste overflow aagi smell varuthu.", "Uncollected garbage overflow at {loc}."),
                "hi": ("{loc} में कूड़ेदान से कचरा नहीं उठाया गया है {time}, जिससे सड़े कचरे की बदबू फैल रही है।", "Uncollected garbage bins at {loc}."),
                "te": ("{loc} వద్ద చెత్త కుండీలు ఖాళీ చేయకపోవడం వల్ల చెత్త కుళ్లి దుర్వాసన వస్తోంది {time}.", "Uncollected rotting garbage at {loc}."),
            },
        ),
        (
            "HIGH",
            "Blocked stormwater and sewage drain",
            {
                "en": ("Blocked roadside drain near {loc} is backing up dirty sludge onto shopfronts {time}.", "Blocked roadside drain backing up at {loc}."),
                "ta": ("{loc} சாலையோர கழிவுநீர் கால்வாய் அடைபட்டு கழிவுநீர் கடைகள் முன் தேங்குகிறது {time}.", "Blocked drain backing up at {loc}."),
                "ta-en": ("{loc} drainage canal block aagi dirty water shops munnadi stagnate aaguthu {time}.", "Blocked roadside drain at {loc}."),
                "hi": ("{loc} में नाली जाम होने से गंदा कीचड़ दुकानों के सामने भर रहा है {time}।", "Blocked drain backing up at {loc}."),
                "te": ("{loc} వద్ద కాలువ పూడిపోయి మురికినీరు దుకాణాల ముందు నిలుస్తోంది {time}.", "Blocked drain at {loc}."),
            },
        ),
        (
            "MEDIUM",
            "Public toilet cleaning and maintenance",
            {
                "en": ("Public toilet facility near {loc} needs deep cleaning and water supply restoration {time}.", "Public toilet maintenance needed at {loc}."),
                "ta": ("{loc} அருகே உள்ள பொது கழிப்பறை சுத்தம் செய்யப்படாமல் அசுத்தமாக உள்ளது {time}.", "Public toilet cleaning needed at {loc}."),
                "ta-en": ("{loc} public toilet clean pannama romba unhygienic-aa iruku {time}, maintenance venum.", "Public toilet cleaning required at {loc}."),
                "hi": ("{loc} के पास सार्वजनिक शौचालय की सफाई और पानी की व्यवस्था की आवश्यकता है {time}।", "Public toilet cleaning needed at {loc}."),
                "te": ("{loc} వద్ద ప్రజా మరుగుదొడ్డి శుభ్రపరచడం లేదు {time}, నిర్వహణ అవసరం.", "Public toilet maintenance needed at {loc}."),
            },
        ),
        (
            "LOW",
            "Request for additional street dustbin",
            {
                "en": ("Requesting placement of an extra covered waste bin near {loc} market corner {time}.", "Additional waste bin requested at {loc}."),
                "ta": ("{loc} சந்தை முனையில் கூடுதல் மூடிய குப்பை தொட்டி வைக்க வேண்டுகோள் {time}.", "Extra waste bin requested at {loc}."),
                "ta-en": ("{loc} corner-la oru extra covered dustbin vaika request panren {time}.", "Extra dustbin requested at {loc}."),
                "hi": ("{loc} बाजार के कोने पर एक अतिरिक्त ढक्कन वाला कूड़ेदान रखने का अनुरोध है {time}।", "Extra waste bin requested at {loc}."),
                "te": ("{loc} మార్కెట్ వద్ద అదనపు చెత్త డబ్బా ఏర్పాటు చేయాలని అభ్యర్థన {time}.", "Extra waste bin requested at {loc}."),
            },
        ),
    ],
    "Health": [
        (
            "CRITICAL",
            "Dengue / vector-borne disease cluster",
            {
                "en": ("Five confirmed dengue fever cases reported in {loc} {time}; emergency mosquito fogging and medical camp needed.", "Dengue cluster in {loc} requires urgent fogging."),
                "ta": ("{loc} பகுதியில் டெங்கு காய்ச்சல் பாதிப்பு அதிகரித்துள்ளது {time}; உடனே கொசு மருந்து அடிக்கவும் மருத்துவ முகாம் நடத்தவும்.", "Dengue outbreak in {loc} needs emergency fogging."),
                "ta-en": ("{loc}-la dengue fever cases increase aaguthu {time}, immediate mosquito fogging and health camp venum.", "Dengue cases reported in {loc}."),
                "hi": ("{loc} में डेंगू बुखार के कई मामले सामने आए हैं {time}, तुरंत फॉगिंग और स्वास्थ्य शिविर की जरूरत है।", "Dengue fever cluster in {loc}."),
                "te": ("{loc} లో డెంగ్యూ జ్వరం కేసులు పెరుగుతున్నాయి {time}, వెంటనే ఫాగింగ్ మరియు వైద్య శిబిరం ఏర్పాటు చేయండి.", "Dengue cluster in {loc} requires urgent action."),
            },
        ),
        (
            "CRITICAL",
            "Primary Health Centre ambulance / oxygen shortage",
            {
                "en": ("Primary Health Centre at {loc} has no standby ambulance or emergency oxygen cylinder {time}.", "PHC ambulance and oxygen shortage at {loc}."),
                "ta": ("{loc} ஆரம்ப சுகாதார நிலையத்தில் அவசர ஆம்புலன்ஸ் மற்றும் ஆக்ஸிஜன் வசதி இல்லை {time}.", "PHC emergency ambulance shortage at {loc}."),
                "ta-en": ("{loc} PHC hospital-la emergency ambulance-um oxygen-um illa {time}, immediate help venum.", "PHC ambulance shortage at {loc}."),
                "hi": ("{loc} के प्राथमिक स्वास्थ्य केंद्र में एम्बुलेंस और ऑक्सीजन की कमी है {time}, तुरंत व्यवस्था करें।", "PHC ambulance and oxygen shortage at {loc}."),
                "te": ("{loc} ప్రాథమిక ఆరోగ్య కేంద్రంలో అత్యవసర అంబులెన్స్ మరియు ఆక్సిజన్ కొరता ఉంది {time}.", "PHC emergency shortage at {loc}."),
            },
        ),
        (
            "HIGH",
            "Food poisoning / contaminated eatery inspection",
            {
                "en": ("Multiple residents fell ill with vomiting and fever after eating near {loc} {time}; food safety inspection required.", "Food poisoning cluster near {loc} needs inspection."),
                "ta": ("{loc} பகுதியில் உணவு நச்சுத்தன்மையால் பலருக்கு வாந்தி காய்ச்சல் ஏற்பட்டுள்ளது {time}; உணவு பாதுகாப்பு ஆய்வு தேவை.", "Food safety inspection needed near {loc}."),
                "ta-en": ("{loc} kitta food poisoning-aala naraya perukku fever vomiting vanthuruku {time}, food inspector check pannanum.", "Food poisoning incident near {loc}."),
                "hi": ("{loc} के पास दूषित भोजन खाने से कई लोग बीमार पड़ गए हैं {time}, खाद्य सुरक्षा जांच आवश्यक है।", "Food poisoning inspection needed at {loc}."),
                "te": ("{loc} వద్ద కలుషిత ఆహారం వల్ల పలువురు అస్వస్థతకు గురయ్యారు {time}, ఆహార తనిఖీ అవసరం.", "Food poisoning inspection needed at {loc}."),
            },
        ),
        (
            "MEDIUM",
            "Mosquito breeding and anti-larval spraying",
            {
                "en": ("Heavy mosquito breeding near {loc} vacant plots {time}; requesting anti-larval spraying.", "Mosquito breeding control requested at {loc}."),
                "ta": ("{loc} காலி மனைகளில் கொசு உற்பத்தி அதிகமாக உள்ளது {time}; மருந்து தெளிக்கவும்.", "Mosquito spraying requested at {loc}."),
                "ta-en": ("{loc} empty plot-la kosu tholla romba athigamaa iruku {time}, fogging pannunga.", "Mosquito fogging requested at {loc}."),
                "hi": ("{loc} के खाली प्लॉट के पास मच्छर बहुत बढ़ गए हैं {time}, लार्वा रोधी छिड़काव करें।", "Anti-larval spraying requested at {loc}."),
                "te": ("{loc} ఖాళీ స్థలాల వద్ద దోమల బెడద ఎక్కువగా ఉంది {time}, స్ప్రే చేయండి.", "Mosquito spraying requested at {loc}."),
            },
        ),
        (
            "LOW",
            "Immunization schedule inquiry at clinic",
            {
                "en": ("Requesting updated child immunization schedule timings for {loc} urban health clinic {time}.", "Clinic immunization schedule inquiry at {loc}."),
                "ta": ("{loc} நகர்ப்புற சுகாதார நிலையத்தில் குழந்தை தடுப்பூசி நேர அட்டவணை தேவை {time}.", "Child immunization timing inquiry at {loc}."),
                "ta-en": ("{loc} health clinic-la child vaccination timings eppo nu details venum {time}.", "Vaccination schedule inquiry at {loc}."),
                "hi": ("{loc} शहरी स्वास्थ्य क्लिनिक में बच्चों के टीकाकरण के समय की जानकारी चाहिए {time}।", "Clinic vaccination schedule inquiry at {loc}."),
                "te": ("{loc} ఆరోగ్య కేంద్రంలో పిల్లల టీకాల సమయాల వివరాలు కావాలి {time}.", "Immunization schedule inquiry at {loc}."),
            },
        ),
    ],
    "Police": [
        (
            "CRITICAL",
            "Violent assault / street mugging emergency",
            {
                "en": ("Armed chain-snatching and assault occurred near {loc} {time}; urgent police patrol and CCTV check required.", "Assault and snatching near {loc} needs urgent patrol."),
                "ta": ("{loc} அருகே வழிப்பறி மற்றும் தாக்குதல் சம்பவம் நடந்துள்ளது {time}; உடனே காவல்துறை ரோந்து நடவடிக்கை எடுக்கவும்.", "Snatching and assault near {loc}."),
                "ta-en": ("{loc} pakkathula chain snatching-um assault-um nadanthuruku {time}, immediate police patrol anuppunga!", "Snatching and assault reported near {loc}."),
                "hi": ("{loc} के पास चेन स्नैचिंग और मारपीट की घटना हुई है {time}, तुरंत पुलिस गश्त और कार्रवाई करें।", "Snatching and assault near {loc}."),
                "te": ("{loc} వద్ద గొలుసు దొంగతనం మరియు దాడి జరిగింది {time}, వెంటనే పోలీసు పెట్రోలింగ్ పంపండి.", "Snatching and assault near {loc}."),
            },
        ),
        (
            "CRITICAL",
            "Harassment / stalking threat near transit hub",
            {
                "en": ("Women commuters are facing severe harassment and intimidation near {loc} bus stop {time}; immediate police intervention needed.", "Commuter harassment near {loc} requires urgent police action."),
                "ta": ("{loc} பேருந்து நிறுத்தம் அருகே பெண்களுக்கு தொல்லை மற்றும் அச்சுறுத்தல் உள்ளது {time}; உடனே காவல்துறை பாதுகாப்பு வேண்டும்.", "Harassment near {loc} requires police protection."),
                "ta-en": ("{loc} bus stop kitta women commuters-ku harassment problem iruku {time}, police action immediate-aa venum.", "Harassment reported near {loc} bus stop."),
                "hi": ("{loc} बस स्टॉप के पास महिलाओं के साथ छेड़छाड़ और धमकी की घटनाएं हो रही हैं {time}, तुरंत पुलिस कार्रवाई करें।", "Harassment near {loc} requires police intervention."),
                "te": ("{loc} బస్ స్టాప్ వద్ద మహిళలపై వేధింపులు జరుగుతున్నాయి {time}, వెంటనే పోలీసు చర్య తీసుకోండి.", "Harassment near {loc} requires police action."),
            },
        ),
        (
            "HIGH",
            "Nighttime burglary / shop break-in",
            {
                "en": ("Two retail shops near {loc} reported lock tampering and attempted burglary {time}; requesting night beat patrol.", "Attempted burglary near {loc} needs night patrol."),
                "ta": ("{loc} கடைகளில் பூட்டு உடைத்து திருட்டு முயற்சி நடந்துள்ளது {time}; இரவு ரோந்து அதிகரிக்க வேண்டும்.", "Attempted shop burglary near {loc}."),
                "ta-en": ("{loc} shops-la night lock break panni theft try pannirukanga {time}, night beat patrol podunga.", "Attempted burglary near {loc}."),
                "hi": ("{loc} के पास दुकानों के ताले तोड़कर चोरी का प्रयास हुआ है {time}, रात्रि गश्त बढ़ाएं।", "Attempted burglary near {loc}."),
                "te": ("{loc} వద్ద దుకాణాల తాళాలు పగలగొట్టి దొంగతనం ప్రయత్నం జరిగింది {time}, రాత్రి గస్తీ పెంచండి.", "Attempted burglary near {loc}."),
            },
        ),
        (
            "MEDIUM",
            "Rash driving and illegal parking",
            {
                "en": ("Reckless speeding bikes and illegal double-parking near {loc} school zone {time}; traffic police enforcement needed.", "Rash driving and illegal parking near {loc}."),
                "ta": ("{loc} பள்ளி அருகே அதிவேக இருசக்கர வாகன ஓட்டம் மற்றும் சட்டவிரோத பார்க்கிங் உள்ளது {time}; போக்குவரத்து காவல்துறை நடவடிக்கை தேவை.", "Rash driving near {loc} school zone."),
                "ta-en": ("{loc} school kitta rash bike driving-um illegal parking-um athigamaa iruku {time}, traffic police check pannanum.", "Rash driving near {loc}."),
                "hi": ("{loc} स्कूल के पास तेज रफ्तार बाइक और अवैध पार्किंग से खतरा है {time}, ट्रैफिक पुलिस कार्रवाई करे।", "Rash driving and illegal parking near {loc}."),
                "te": ("{loc} పాఠశాల వద్ద అతివేగపు డ్రైవింగ్ మరియు అక్రమ పార్కింగ్ ఉంది {time}, ట్రాఫిక్ పోలీసు చర్య అవసరం.", "Rash driving near {loc}."),
            },
        ),
        (
            "LOW",
            "Lost wallet / non-emergency document report",
            {
                "en": ("Reporting a lost wallet with transit ID near {loc} {time} and requesting lost-property acknowledgement.", "Lost property report near {loc}."),
                "ta": ("{loc} அருகே பர்ஸ் மற்றும் அடையாள அட்டை தவறிவிட்டது {time}; காணாமல் போன பொருள் புகார் பதிவு செய்ய வேண்டும்.", "Lost property report near {loc}."),
                "ta-en": ("{loc} pakkathula wallet miss aagiduchu {time}, lost property CSR acknowledgement venum.", "Lost wallet CSR request near {loc}."),
                "hi": ("{loc} के पास पर्स और पहचान पत्र खो गया है {time}, गुमशुदगी की रसीद के लिए आवेदन है।", "Lost property report near {loc}."),
                "te": ("{loc} వద్ద పర్సు మరియు గుర్తింపు కార్డు పోయింది {time}, ఫిర్యాదు నమోదు చేయాలి.", "Lost property report near {loc}."),
            },
        ),
    ],
}


def normalize_text(text: str) -> str:
    return " ".join(unicodedata.normalize("NFKC", text).strip().split()).lower()


def generate_records() -> list[dict[str, str]]:
    rng = random.Random(SEED)
    records: list[dict[str, str]] = []
    comp_idx = 1
    dup_group_idx = 1

    for dept in DEPARTMENTS:
        dept_scenarios = SCENARIOS[dept]
        dept_records: list[dict[str, str]] = []

        # 1) Create 25 cross-lingual / paraphrased duplicate pairs (= 50 records per dept)
        for pair_i in range(25):
            scen = dept_scenarios[pair_i % len(dept_scenarios)]
            urgency, urg_reason, lang_map = scen
            loc = LOCALITIES[(pair_i + DEPARTMENTS.index(dept) * 3) % len(LOCALITIES)]
            gid = f"DUP-{dept[:3].upper()}-{dup_group_idx:04d}"
            dup_group_idx += 1

            lang_a = LANGUAGES[pair_i % len(LANGUAGES)]
            lang_b = LANGUAGES[(pair_i + 1) % len(LANGUAGES)]
            for lang in (lang_a, lang_b):
                t_phrase = rng.choice(TIME_PHRASES[lang])
                tmpl, sum_tmpl = lang_map[lang]
                orig = tmpl.format(loc=loc, time=t_phrase)
                summ = sum_tmpl.format(loc=loc)
                dept_records.append(
                    {
                        "complaint_id": f"SYN-{comp_idx:04d}",
                        "original_complaint": orig,
                        "complaint_text": orig,
                        "language": lang,
                        "normalised_text": normalize_text(orig),
                        "department": dept,
                        "category": dept,
                        "urgency": urgency,
                        "summary": summ,
                        "summary_reference": summ,
                        "duplicate_group_id": gid,
                        "urgency_reason": urg_reason,
                    }
                )
                comp_idx += 1

        # 2) Fill remaining 150 unique records per dept (= 200 total per dept)
        remaining = PER_DEPT_TARGET - len(dept_records)
        for i in range(remaining):
            scen = dept_scenarios[i % len(dept_scenarios)]
            urgency, urg_reason, lang_map = scen
            lang = LANGUAGES[i % len(LANGUAGES)]
            loc = LOCALITIES[(i * 7 + pair_i + DEPARTMENTS.index(dept)) % len(LOCALITIES)]
            t_phrase = TIME_PHRASES[lang][(i + DEPARTMENTS.index(dept)) % len(TIME_PHRASES[lang])]
            tmpl, sum_tmpl = lang_map[lang]
            orig = tmpl.format(loc=loc, time=t_phrase)
            summ = sum_tmpl.format(loc=loc)
            gid = f"UNQ-{dept[:3].upper()}-{comp_idx:04d}"
            dept_records.append(
                {
                    "complaint_id": f"SYN-{comp_idx:04d}",
                    "original_complaint": orig,
                    "complaint_text": orig,
                    "language": lang,
                    "normalised_text": normalize_text(orig),
                    "department": dept,
                    "category": dept,
                    "urgency": urgency,
                    "summary": summ,
                    "summary_reference": summ,
                    "duplicate_group_id": gid,
                    "urgency_reason": urg_reason,
                }
            )
            comp_idx += 1

        records.extend(dept_records)

    return records


def main() -> None:
    records = generate_records()
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    fieldnames = [
        "complaint_id",
        "original_complaint",
        "complaint_text",
        "language",
        "normalised_text",
        "department",
        "category",
        "urgency",
        "summary",
        "summary_reference",
        "duplicate_group_id",
        "urgency_reason",
    ]
    with CSV_PATH.open("w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(records)

    dept_counts = dict(Counter(r["department"] for r in records))
    lang_counts = dict(Counter(r["language"] for r in records))
    urg_counts = dict(Counter(r["urgency"] for r in records))
    grp_counts = Counter(r["duplicate_group_id"] for r in records)
    dup_groups = sum(1 for c in grp_counts.values() if c > 1)

    meta = {
        "dataset_type": "synthetic",
        "seed": SEED,
        "total_records": len(records),
        "department_distribution": dept_counts,
        "language_distribution": lang_counts,
        "urgency_distribution": urg_counts,
        "duplicate_groups": dup_groups,
        "duplicate_records": sum(c for c in grp_counts.values() if c > 1),
        "pii_present": False,
    }
    META_PATH.write_text(json.dumps(meta, indent=2), encoding="utf-8")
    print(json.dumps(meta, indent=2))


if __name__ == "__main__":
    main()
