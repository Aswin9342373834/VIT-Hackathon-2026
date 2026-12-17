# JANASETU AI

**AI-Powered Petition Triage Engine for Citizen Grievances**

> *Your Voice. Our Intelligence. Better Governance.*

![Hackathon](https://img.shields.io/badge/Hackathon-VIT%20Chennai%20HackNorth%20Polar%20Edition-blue)
![Problem Statement](https://img.shields.io/badge/Problem%20Statement-1.3%20Petition%20Triage%20Engine-indigo)
![Domain](https://img.shields.io/badge/Domain-AI%20%26%20Machine%20Learning-purple)
![Frontend](https://img.shields.io/badge/Frontend-Angular%2019%20%7C%20Tailwind%20CSS-dd0031)
![Backend](https://img.shields.io/badge/Backend-Node.js%20%7C%20Express%20%7C%20TypeScript-339933)
![AI Service](https://img.shields.io/badge/AI%20Service-Python%20%7C%20FastAPI%20%7C%20Gemini-009688)
![Database](https://img.shields.io/badge/Database-MongoDB%20Atlas-47A248)
![Mobile](https://img.shields.io/badge/Mobile-Flutter%20(Optional%20%2F%20In%20Development)-02569B)

---

## 1. Project Title and Professional Introduction

**JANASETU AI** is a multilingual, AI-powered citizen grievance intelligence platform designed to bridge the gap between citizens and public administration. By combining modern full-stack web engineering with Natural Language Processing (NLP), semantic embeddings, and LLM-assisted triage, JANASETU AI automates the intake, classification, prioritization, summarization, and deduplication of citizen petitions.

The repository is structured as a modular, multi-service architecture separating the **Angular 19** web client, **Node.js + Express + TypeScript** API gateway, **Python + FastAPI** AI service, and an optional **Flutter** mobile client, backed by **MongoDB Atlas**.

> **Implementation Status Note:** The repository currently provides the verified foundational multi-service workspace, environment configuration, security boundaries, health endpoints, and internal service authentication. Domain-specific UI screens, petition CRUD APIs, and ML/NLP triage pipelines are **In Development / Planned** as clearly marked throughout this document.

---

## 2. Hackathon and Problem Statement Details

| Field | Details |
| :--- | :--- |
| **Project Name** | JANASETU AI |
| **Full Title** | AI-Powered Petition Triage Engine for Citizen Grievances |
| **Tagline** | Your Voice. Our Intelligence. Better Governance. |
| **Hackathon** | VIT Chennai – HackNorth Polar Edition |
| **Problem Statement** | 1.3 – Petition Triage Engine for Citizen Grievances |
| **Domain** | Artificial Intelligence and Machine Learning |
| **Repository** | [github.com/Aswin9342373834/VIT-Hackathon-2026](https://github.com/Aswin9342373834/VIT-Hackathon-2026) |

---

## 3. Project Overview

Public grievance portals frequently receive high volumes of unstructured, multilingual, and repetitive complaints. Manual triage slows down response times, misroutes petitions across departments, and obscures urgent civic issues.

**JANASETU AI** addresses this by introducing an automated triage pipeline between citizen submission and officer resolution:
1. **Citizens** submit complaints in natural language (with planned multilingual support).
2. **Backend Gateway** validates requests, persists records, and orchestrates AI analysis.
3. **AI Service** predicts the responsible government department, assigns an urgency tier, generates a concise officer-ready summary, and flags semantic duplicates.
4. **Department Officers & Administrators** review prioritized queues, update complaint statuses, and track resolution SLAs.

---

## 4. Problem We Are Solving

- **Manual Misrouting:** Citizens often do not know which department handles overlapping civic issues, leading to delayed transfers between departments.
- **Lack of Urgency Prioritization:** Critical emergencies (e.g., live electrical hazards, water contamination, urgent medical/police issues) sit in the same chronological queue as routine requests.
- **Duplicate Overload:** Multiple citizens reporting the same localized issue (e.g., a burst water main or power outage) create redundant tickets that overwhelm officers.
- **Unstructured & Long Narratives:** Officers spend excessive time reading lengthy complaints instead of acting on structured summaries.
- **Language Barriers:** Regional and mixed-language complaints are difficult to index and route consistently.

---

## 5. Our Proposed Solution

JANASETU AI introduces a decoupled four-tier platform:
- **Unified API Gateway (`backend/`):** Centralizes authentication, Zod schema validation, MongoDB Atlas persistence, and authenticated internal calls to the AI engine.
- **Dedicated AI Triage Service (`ai-service/`):** Runs NLP/ML and Gemini-backed pipelines for department routing, urgency scoring, summarization, and vector-based duplicate detection.
- **Role-Based Web Portal (`web/`):** Responsive Angular 19 + Tailwind CSS interface for Citizens, Department Officers, and Administrators.
- **Optional Mobile Companion (`mobile/`):** Cross-platform Flutter (Material 3) client sharing the same backend REST contracts.

---

## 6. Key Features

| Feature | Status | Description |
| :--- | :--- | :--- |
| Modular Multi-Service Workspace | **Implemented** | Independent `web/`, `backend/`, `ai-service/`, and `mobile/` environments |
| Environment & Secret Validation | **Implemented** | Zod (`backend/`) and Pydantic Settings (`ai-service/`) startup validation |
| Backend ↔ AI Internal Auth | **Implemented** | Constant-time `X-Internal-Token` verification (`auth.py` & `aiClient.ts`) |
| Service Health Endpoints | **Implemented** | `GET /api/health`, `GET /api/health/database`, `GET /health`, `GET /internal/verify` |
| MongoDB Atlas Connection Lifecycle | **Implemented** | Reusable `MongoClient` pool, ping check, sanitized errors, graceful shutdown |
| Department Classification | **Planned / In Development** | Automated routing across 6 civic departments |
| Urgency Prediction | **Planned / In Development** | Priority scoring (e.g., Critical, High, Medium, Low) |
| Complaint Summarization | **Planned / In Development** | Concise, actionable summaries for department officers |
| Duplicate Complaint Detection | **Planned / In Development** | Semantic similarity via embeddings & Atlas Vector Search |
| Multilingual Processing | **Planned / In Development** | Normalization/translation for regional & English grievances |
| Role-Based Dashboards & Tracking | **Planned / In Development** | Citizen, Officer, and Admin workflows with status history |
| Geospatial Map View (Leaflet) | **Planned (Optional)** | GeoJSON `2dsphere` clustering of civic complaints |
| Voice-to-Text Complaint Input | **Planned (Optional)** | Speech-to-text intake for accessibility |

---

## 7. User Roles

### Citizen *(Planned / In Development)*
- Register and authenticate securely via JWT.
- Submit grievances with text, category hints, and optional location metadata.
- View AI-assigned department, urgency status, and real-time complaint status history.

### Department Officer *(Planned / In Development)*
- Access department-scoped grievance queues sorted by predicted urgency.
- Review concise AI-generated complaint summaries and linked duplicate clusters.
- Update complaint statuses (e.g., `Submitted` → `In Review` → `In Progress` → `Resolved`) with officer remarks.

### Administrator *(Planned / In Development)*
- Manage department configurations, officer accounts, and routing rules.
- Monitor system-wide grievance volume, SLA bottlenecks, and triage performance.
- Audit AI classification overrides and duplicate-merging actions.

---

## 8. Complete System Architecture

```text
Citizen / Officer / Administrator
        |
        v
Angular 19 Frontend (web/)
        |
        v
Node.js + Express Backend (backend/)
        |
        v
Python FastAPI AI Service (ai-service/)
        |
        v
NLP and Machine Learning Processing
        |
        +--> Department Classification
        |
        +--> Urgency Prediction
        |
        +--> Complaint Summarisation
        |
        +--> Duplicate Detection
        |
        v
MongoDB Atlas (Docs + Vector Search + GeoJSON)
        |
        v
Officer Dashboard and Citizen Tracking
```

```mermaid
flowchart TD
    U["Citizen / Officer / Administrator"] --> W["Angular 19 Frontend (web/)"]
    U -. "Optional / In Development" .-> M["Flutter Mobile App (mobile/)"]
    W -->|"REST + JWT (API_BASE_URL)"| B["Node.js + Express + TS Backend (backend/)"]
    M -. "REST + JWT (API_BASE_URL)" .-> B
    B -->|"MongoDB Driver (MONGODB_URI)"| DB[("MongoDB Atlas<br/>Users, Complaints, Departments, History, Vectors")]
    B -->|"Internal HTTP + X-Internal-Token"| AI["Python FastAPI AI Service (ai-service/)"]
    AI --> NLP["NLP & ML Processing Pipeline"]
    NLP --> C1["Department Classification"]
    NLP --> C2["Urgency Prediction"]
    NLP --> C3["Complaint Summarisation"]
    NLP --> C4["Duplicate Detection (Embeddings)"]
    C1 --> DB
    C2 --> DB
    C3 --> DB
    C4 --> DB
    DB -->|"Prioritized Queues & Status"| B
    B -->|"Dashboard & Tracking Data"| W
```

---

## 9. Architecture Flow

1. **Client Request:** The Angular 19 frontend (`web/`) sends an authenticated REST request (`Authorization: Bearer <JWT>`) to `backend/`. Clients never communicate directly with `ai-service/` or MongoDB Atlas.
2. **Gateway Validation:** `backend/` validates request payloads using **Zod**, verifies JWT identity/role, and persists the raw grievance in MongoDB Atlas.
3. **Internal AI Dispatch:** `backend/` invokes `ai-service/` using `aiClient.ts`, attaching the shared `X-Internal-Token` header.
4. **AI Processing:** `ai-service/` verifies `X-Internal-Token` via `verify_internal_token`, executes NLP/ML and Gemini-backed triage (department, urgency, summary, embedding similarity), and returns structured JSON.
5. **Persistence & Tracking:** `backend/` updates the complaint record and status history in MongoDB Atlas and returns the enriched response to the Citizen or Officer dashboard.

---

## 10. Technology Stack

| Layer | Technologies | Repository Status |
| :--- | :--- | :--- |
| **Frontend (`web/`)** | Angular 19, TypeScript, Angular Router, Angular HttpClient, Tailwind CSS 3 | Standalone app shell & production build verified |
| **Mobile (`mobile/`)** | Flutter, Dart, Material 3, `http` | **Optional / In Development** — Material 3 shell & debug APK verified |
| **Backend (`backend/`)** | Node.js, Express.js, TypeScript, Zod, JWT (`jsonwebtoken`), `bcryptjs`, Helmet, CORS, `mongodb` | Env validation, MongoDB module, health routes & AI client verified |
| **AI Service (`ai-service/`)** | Python, FastAPI, Uvicorn, Pydantic Settings, `google-genai`, `pypdf`, `pymongo` | Service shell, internal token auth & `/health` verified; ML/RAG pipelines **Planned** |
| **Database** | MongoDB Atlas (Document store, Atlas Vector Search, GeoJSON `2dsphere`) | Connection module implemented; live cluster verification pending |
| **Version Control** | Git, GitHub (Feature branches + Pull Requests) | Git initialized on `main` |

> **Optional Integrations:** Leaflet (map visualization) and Voice-to-Text are **not yet implemented** in the repository and are tracked under Future Enhancements.

---

## 11. AI and Machine Learning Workflow

The AI pipeline inside `ai-service/app/` is organized into modular packages (`routers/`, `services/`, `agents/`, `database/`). Once implemented, each incoming grievance will pass through:

1. **Text Ingestion & Normalization:** Unicode cleanup, whitespace normalization, and optional language detection/translation.
2. **Feature & Embedding Generation:** Generating dense vector representations (`GEMINI_EMBEDDING_MODEL`, e.g., `text-embedding-004`, 768 dimensions) alongside structured prompt/classifier features.
3. **Parallel Triage Tasks:** Department classification, urgency scoring, abstractive summarization, and vector similarity lookup.
4. **Structured Output:** Returning calibrated predictions, confidence/similarity metadata, and summary text to `backend/`.

---

## 12. Complaint Classification *(Planned / In Development)*

- **Objective:** Route each complaint to one of the target government departments (`Water`, `Roads`, `Electricity`, `Sanitation`, `Health`, `Police`).
- **Approach:** Hybrid NLP classification combining supervised text classification / zero-shot or few-shot Gemini structured output with domain taxonomy constraints.
- **Output:** Predicted `department`, confidence score, and optional secondary tag for cross-department complaints.

---

## 13. Urgency Detection *(Planned / In Development)*

- **Objective:** Prioritize grievances requiring immediate civic intervention (e.g., `Critical`, `High`, `Medium`, `Low`).
- **Signals:** Hazard keywords (flooding, electrocution, medical emergency, structural collapse), temporal indicators, and semantic severity analysis.
- **Output:** Urgency tier + brief rationale surfaced on the Officer Dashboard.

---

## 14. Complaint Summarisation *(Planned / In Development)*

- **Objective:** Condense verbose citizen narratives into a 1–2 sentence actionable brief for officers.
- **Approach:** Gemini API (`GEMINI_MODEL`, default `gemini-2.5-flash`) generating neutral, fact-preserving summaries highlighting **what** happened, **where**, and **severity**.

---

## 15. Duplicate Complaint Detection *(Planned / In Development)*

- **Objective:** Identify semantically similar or duplicate complaints reporting the same incident.
- **Approach:**
  1. Generate complaint embedding using `GEMINI_EMBEDDING_MODEL`.
  2. Query MongoDB Atlas `$vectorSearch` (cosine similarity) filtered by recent time window and optional GeoJSON proximity.
  3. Flag top-$K$ candidates exceeding a calibrated similarity threshold so officers can link or bulk-resolve duplicates.

---

## 16. Multilingual Processing *(Planned / In Development)*

- **Objective:** Support complaints written in English, regional Indian languages (e.g., Tamil, Hindi), and code-mixed text (e.g., Tanglish/Hinglish).
- **Approach:** Language detection and semantic normalization prior to embedding and classification so multilingual petitions map to the same unified department taxonomy and vector space.

---

## 17. Dataset Description *(Proposed Target)*

No synthetic or production dataset files are committed in the repository yet. Below is the **proposed minimum dataset target** for prototyping and evaluating the triage engine:

| Department | Target Complaint Count | Example Civic Scenarios |
| :--- | :---: | :--- |
| **Water** | 40 | Pipe bursts, contaminated supply, low pressure, irregular schedule |
| **Roads** | 35 | Potholes, damaged bridges, missing signage, waterlogged roads |
| **Electricity** | 35 | Transformer faults, fallen live wires, prolonged outages, streetlight failure |
| **Sanitation** | 35 | Uncollected garbage, overflowing drains, open sewage, public toilet maintenance |
| **Health** | 30 | PHC medicine shortage, vector-borne outbreak alerts, ambulance delays |
| **Police** | 25 | Traffic signal hazards, public safety threats, noise/nuisance complaints |
| **Total Target** | **200** | **200 synthetic complaints** balanced across 6 departments |

---

## 18. Dataset Preparation and Labelling *(Planned)*

1. **Synthetic Generation & Augmentation:** Draft realistic, domain-representative complaints across all 6 departments, varying length, urgency, and phrasing (including paraphrases for duplicate-detection pairs).
2. **Preprocessing & Text Cleaning:** Strip HTML/control characters, normalize Unicode, standardize whitespace, and redact any PII placeholders.
3. **Tokenisation:** Subword/word tokenization aligned with the chosen classifier/embedding model.
4. **Labelling Schema:** Each record annotated with `department`, `urgency` (`Critical`/`High`/`Medium`/`Low`), `duplicate_group_id`, and reference `summary`.
5. **Train / Test Split:** Stratified split (e.g., 80% train / 20% test, or 70/15/15 train/val/test) preserving department and urgency distributions.

---

## 19. Model Training and Evaluation *(Planned)*

- **Department & Urgency Classifiers:** Evaluated on the held-out stratified test split using scikit-learn / Python evaluation scripts.
- **Duplicate Retrieval:** Evaluated using labelled duplicate pairs against a vector index of synthetic complaints.
- **Status:** Model training and evaluation scripts have **not yet been implemented**; no training runs or benchmark numbers exist at this stage.

---

## 20. Performance Metrics *(Target Evaluation Framework)*

The following metrics will be measured once the dataset and models are implemented (no measured results are claimed yet):

| Task | Metric | Purpose |
| :--- | :--- | :--- |
| **Department Classification** | **Accuracy** | Overall proportion of correctly routed complaints |
| **Department Classification** | **Precision & Recall (Per-Class)** | Identifies per-department false positives and missed routes |
| **Department Classification** | **Macro F1-Score** | Balanced performance across all 6 departments regardless of class size |
| **Urgency Prediction** | **Critical Recall** | Ensures life-safety / critical complaints are rarely missed |
| **Duplicate Detection** | **Precision@K & Recall@K** | Measures relevance and coverage of top-$K$ retrieved similar complaints |
| **System Performance** | **Inference Latency (ms)** | End-to-end AI triage response time per complaint |

---

## 21. Application Screenshots

> Screenshots will be added once the domain UI views are implemented and captured.

| Screen | Status | Preview |
| :--- | :--- | :--- |
| **Landing Page** | Pending UI Implementation | *Placeholder — screenshot not yet captured* |
| **Citizen Dashboard** | Pending UI Implementation | *Placeholder — screenshot not yet captured* |
| **Complaint Submission** | Pending UI Implementation | *Placeholder — screenshot not yet captured* |
| **AI Analysis Results** | Pending UI Implementation | *Placeholder — screenshot not yet captured* |
| **Officer Dashboard** | Pending UI Implementation | *Placeholder — screenshot not yet captured* |
| **Admin Dashboard** | Pending UI Implementation | *Placeholder — screenshot not yet captured* |
| **Complaint Tracking** | Pending UI Implementation | *Placeholder — screenshot not yet captured* |

- **Live Demo URL:** `<Add deployed frontend URL here>`
- **Demo Video URL:** `<Add demo video link here>`
- **GitHub Repository:** [https://github.com/Aswin9342373834/VIT-Hackathon-2026](https://github.com/Aswin9342373834/VIT-Hackathon-2026)

---

## 22. Project Folder Structure

```text
VIT-Hackathon-2026/
├── .agents/
│   └── rules/                      # Scoped AI engineering rules per technology
│       ├── ai-agents.md
│       ├── backend.md
│       ├── database.md
│       ├── github.md
│       ├── mobile.md
│       └── web.md
├── ai-service/                     # Python + FastAPI AI & NLP service
│   ├── app/
│   │   ├── agents/                 # Multi-agent orchestration modules
│   │   ├── database/               # MongoDB Atlas & Vector Search helpers
│   │   ├── dependencies/
│   │   │   └── auth.py             # X-Internal-Token verification
│   │   ├── routers/
│   │   │   ├── health.py           # GET /health
│   │   │   └── internal.py         # GET /internal/verify (token-protected)
│   │   ├── services/               # Gemini, embeddings, PDF & NLP services
│   │   ├── config.py               # Pydantic Settings loader (ai-service/.env)
│   │   └── main.py                 # FastAPI app entrypoint
│   ├── .env.example                # AI service environment template
│   └── requirements.txt            # Python dependencies
├── backend/                        # Node.js + Express + TypeScript API gateway
│   ├── src/
│   │   ├── config/
│   │   │   ├── database.ts         # Reusable MongoDB Atlas client & pingDatabase()
│   │   │   └── env.ts              # Zod environment validation (backend/.env)
│   │   ├── routes/
│   │   │   └── health.ts           # GET /api/health & GET /api/health/database
│   │   ├── services/
│   │   │   └── aiClient.ts         # Authenticated HTTP client for ai-service/
│   │   └── server.ts               # Express app, Helmet, CORS, graceful shutdown
│   ├── .env.example                # Backend environment template
│   ├── package.json                # Backend scripts & dependencies
│   └── tsconfig.json               # TypeScript compiler configuration
├── docs/                           # Architecture, API, database, and setup docs
│   ├── api/integration-strategy.md
│   ├── architecture/overview.md
│   ├── database/mongodb-atlas.md
│   └── deployment/local-setup.md
├── mobile/                         # Optional Flutter mobile application
│   ├── lib/
│   │   ├── core/config/app_config.dart
│   │   └── main.dart               # Material 3 HomeScreen shell
│   ├── test/widget_test.dart
│   ├── .env.example                # Mobile runtime define template
│   └── pubspec.yaml                # Flutter dependencies
├── web/                            # Angular 19 + Tailwind CSS web application
│   ├── src/
│   │   ├── app/
│   │   │   ├── app.component.ts/.html/.css/.spec.ts
│   │   │   ├── app.config.ts       # Router + HttpClient providers
│   │   │   └── app.routes.ts       # Angular Router configuration
│   │   ├── environments/
│   │   │   ├── environment.ts
│   │   │   └── environment.development.ts
│   │   └── styles.css              # Tailwind CSS entry
│   ├── angular.json
│   ├── package.json
│   └── tailwind.config.js
├── .env.example                    # Root environment variable reference
├── .gitignore                      # Excludes .env, node_modules, .venv, build outputs
├── AGENTS.md                       # Root project instructions & boundaries
└── README.md                       # Project documentation
```

---

## 23. System Requirements

- **OS:** Windows 10/11 (or macOS/Linux; iOS mobile builds require macOS + Xcode)
- **Node.js:** v20+ recommended (verified on `v24.16.0`) & **npm**
- **Python:** 3.11+ recommended (verified on `3.14.6`) & `pip` / `venv`
- **Flutter SDK & Dart:** Optional, required only for `mobile/` (verified on Flutter `3.47.8`, Dart `3.13.7`)
- **Git:** 2.x+
- **External Services:** MongoDB Atlas cluster URI and Google Gemini API key

---

## 24. Installation and Setup

Clone the repository and inspect the branch:

```powershell
git clone https://github.com/Aswin9342373834/VIT-Hackathon-2026.git
cd VIT-Hackathon-2026
```

Follow the service-specific setup in Sections 25–29 below.

---

## 25. Environment Variable Configuration

Each service reads its own environment configuration. **Never commit `.env` files** (ignored by `.gitignore`).

### Backend (`backend/.env` from `backend/.env.example`)
```env
APP_NAME=JANASETU AI
APP_DOMAIN=civic-grievance-triage
NODE_ENV=development
PORT=5000

CORS_ORIGINS=http://localhost:4200
JWT_SECRET=replace-with-strong-random-secret
JWT_EXPIRES_IN=7d

MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/?retryWrites=true&w=majority
MONGODB_DB_NAME=hackathon_db

AI_SERVICE_URL=http://localhost:8000
INTERNAL_SERVICE_TOKEN=replace-with-internal-shared-secret

GEMINI_API_KEY=replace-with-gemini-api-key
GEMINI_MODEL=gemini-2.5-flash
GEMINI_EMBEDDING_MODEL=text-embedding-004
```

### AI Service (`ai-service/.env` from `ai-service/.env.example`)
```env
APP_NAME=JANASETU AI
APP_DOMAIN=civic-grievance-triage
PORT=8000

GEMINI_API_KEY=replace-with-gemini-api-key
GEMINI_MODEL=gemini-2.5-flash
GEMINI_EMBEDDING_MODEL=text-embedding-004

MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/?retryWrites=true&w=majority
MONGODB_DB_NAME=hackathon_db

INTERNAL_SERVICE_TOKEN=replace-with-internal-shared-secret
```
> **Important:** `INTERNAL_SERVICE_TOKEN` must be identical in `backend/.env` and `ai-service/.env` (at least 16 characters).

### Frontend (`web/src/environments/`)
Configure `environment.development.ts` and `environment.ts`:
```ts
export const environment = {
  production: false,
  appName: 'JANASETU AI',
  appDomain: 'civic-grievance-triage',
  apiBaseUrl: 'http://localhost:5000/api/v1',
};
```

---

## 26. Backend Setup

```powershell
cd backend
Copy-Item .env.example .env
# Edit .env with your real JWT_SECRET, MONGODB_URI, INTERNAL_SERVICE_TOKEN
npm install
npm run typecheck
npm run build
npm run dev
```

Available scripts in `backend/package.json`:
- `npm run dev` — Starts `tsx watch src/server.ts`
- `npm run typecheck` — Runs `tsc --noEmit`
- `npm run build` — Compiles TypeScript to `dist/`
- `npm start` — Runs `node dist/server.js`

---

## 27. Frontend Setup

```powershell
cd web
npm install
npm start
```

Available scripts in `web/package.json`:
- `npm start` — Runs `ng serve` at `http://localhost:4200`
- `npm run build` — Builds production bundle to `web/dist/hackathon-web`
- `npm run watch` — Development watch build
- `npm test` — Runs Karma/Jasmine unit tests

---

## 28. AI Service Setup

```powershell
cd ai-service
Copy-Item .env.example .env
# Edit .env with your GEMINI_API_KEY, MONGODB_URI, INTERNAL_SERVICE_TOKEN
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

---

## 29. Mobile Application Setup *(Optional / In Development)*

```powershell
cd mobile
Copy-Item .env.example .env
flutter pub get
flutter analyze
flutter run --dart-define-from-file=.env
```
> Default `API_BASE_URL` in `mobile/.env.example` uses `http://10.0.2.2:5000/api/v1` for the Android emulator. Build a debug APK with `flutter build apk --debug`.

---

## 30. MongoDB Atlas Configuration

1. Create a cluster in **MongoDB Atlas** and a database user with read/write permissions.
2. Allow your development IP in **Network Access**.
3. Set `MONGODB_URI` and `MONGODB_DB_NAME` in `backend/.env` (and `ai-service/.env` for vector indexing).
4. Planned collections:
   - `users` (citizens, officers, admins)
   - `complaints` (text, AI predictions, summary, GeoJSON `location` with `2dsphere` index, embeddings for `$vectorSearch`)
   - `departments` (department metadata & routing rules)
   - `complaint_history` (status transitions & audit trail)
5. **Current Status:** The reusable connection module (`backend/src/config/database.ts`) and `GET /api/health/database` endpoint are implemented; **live Atlas connection verification is pending** valid cluster credentials in `backend/.env`.

---

## 31. API Documentation

### Implemented Endpoints

| Service | Method & Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| Backend | `GET /api/health` | Public | Returns backend service status |
| Backend | `GET /api/health/database` | Public | Pings MongoDB Atlas and returns status + `latencyMs` (or `503` if disconnected) |
| AI Service | `GET /health` | Public | Returns AI service health status |
| AI Service | `GET /internal/verify` | `X-Internal-Token` | Verifies internal backend-to-AI-service authentication |

### Planned Endpoints *(In Development)*
- `POST /api/v1/auth/register`, `POST /api/v1/auth/login`
- `POST /api/v1/complaints`, `GET /api/v1/complaints`, `GET /api/v1/complaints/:id`, `PATCH /api/v1/complaints/:id/status`
- `POST /triage/analyze` (AI service internal route for classification, urgency, summary, duplicate check)

---

## 32. Authentication and Security

- **Environment Validation:** `backend/src/config/env.ts` enforces minimum secret lengths (`JWT_SECRET` ≥ 16 chars, `INTERNAL_SERVICE_TOKEN` ≥ 16 chars) and valid `MONGODB_URI` schemes at startup.
- **HTTP Security:** `helmet()` and explicit `CORS_ORIGINS` allowlisting are enabled in `backend/src/server.ts`.
- **Internal Service Auth:** `ai-service/app/dependencies/auth.py` validates `X-Internal-Token` using `hmac.compare_digest` (constant-time comparison), rejecting missing/invalid tokens with `401 Unauthorized`.
- **Secret Hygiene:** `.gitignore` excludes all `.env` files, keys, and certificates; database errors are sanitized to redact `mongodb://` / `mongodb+srv://` URIs.
- **Password & Token Security:** `bcryptjs` and `jsonwebtoken` are installed in `backend/` for planned RBAC authentication.

---

## 33. How to Run the Complete Project

Open **three separate PowerShell terminals** from the repository root:

**Terminal 1 — AI Service (Port 8000):**
```powershell
cd ai-service
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --reload --port 8000
```

**Terminal 2 — Express Backend (Port 5000):**
```powershell
cd backend
npm run dev
```

**Terminal 3 — Angular Web (Port 4200):**
```powershell
cd web
npm start
```

Verify health endpoints:
- Web UI: `http://localhost:4200`
- Backend Health: `http://localhost:5000/api/health`
- Database Health: `http://localhost:5000/api/health/database`
- AI Service Health: `http://localhost:8000/health`

---

## 34. Testing and Validation

### Verified Checks in Repository
- **Backend:** `npm run typecheck` (`tsc --noEmit`) and `npm run build` (`tsc`) — **PASS**
- **Frontend:** `npm run build` (`ng build`) — **PASS**
- **AI Service:** Python `py_compile` and FastAPI `TestClient` tests for `/health` (`200`) and `/internal/verify` (`401` on missing/invalid token, `200` on valid token) — **PASS**
- **Mobile (Optional):** `flutter pub get`, `flutter analyze` (`No issues found!`), and `flutter build apk --debug` — **PASS**

### Pending Tests
- Live MongoDB Atlas `GET /api/health/database` (`200 OK`) test with active cluster credentials.
- End-to-end grievance triage integration tests (once petition routes and ML/NLP pipelines are implemented).

---

## 35. Deployment Instructions *(Planned)*

- **Frontend (`web/`):** Build static production bundle (`npm run build`) and deploy `web/dist/hackathon-web/browser` to Vercel, Netlify, or Cloud Storage/CDN with `environment.ts` pointing to the deployed backend URL.
- **Backend (`backend/`):** Compile with `npm run build` and run `npm start` on Render, Railway, Cloud Run, or a Node.js host with production environment variables.
- **AI Service (`ai-service/`):** Deploy FastAPI via `uvicorn app.main:app --host 0.0.0.0 --port $PORT` on Render, Railway, or Cloud Run, reachable privately or secured via `INTERNAL_SERVICE_TOKEN`.
- **Database:** MongoDB Atlas managed cloud cluster with production IP/network rules and Vector Search indexes.

---

## 36. Known Limitations

- Domain-specific complaint submission, officer triage dashboards, and admin workflows are not yet implemented.
- AI classification, urgency scoring, summarization, and duplicate detection pipelines are currently architectural targets (no trained models or synthetic dataset committed yet).
- Live MongoDB Atlas connectivity has not yet been verified against a reachable cluster URI.
- Mobile (`mobile/`) is currently a minimal Material 3 shell.

---

## 37. Future Enhancements

- Interactive geospatial complaint heatmaps using **Leaflet** and MongoDB `2dsphere` queries.
- **Voice-to-text** grievance submission for improved citizen accessibility.
- Automated SLA escalation alerts and department workload balancing.
- Human-in-the-loop officer feedback loop to fine-tune classification and duplicate thresholds.
- Full feature parity in the Flutter mobile application.

---

## 38. Privacy and Responsible AI

- **Data Minimization:** Collect only information necessary for grievance resolution; redact or avoid exposing PII in AI prompts and logs.
- **Human-in-the-Loop:** AI department routing, urgency tiers, and duplicate flags serve as decision-support aids—Department Officers and Administrators retain final override authority.
- **Transparency & Auditability:** Track complaint status changes and triage metadata in audit history rather than opaque black-box state changes.
- **No Fabricated AI:** All AI outputs must come from real model/API inference; never mock or hardcode AI predictions.

---

## 39. Team Members

| Name | Role | Focus Area |
| :--- | :--- | :--- |
| *Add Team Member 1* | *e.g., Full-Stack & Architecture Lead* | *Backend / Frontend* |
| *Add Team Member 2* | *e.g., AI / ML Engineer* | *NLP / Gemini / Dataset* |
| *Add Team Member 3* | *e.g., Frontend / UI Engineer* | *Angular / Tailwind CSS* |
| *Add Team Member 4* | *e.g., Mobile / Cloud Engineer* | *Flutter / MongoDB Atlas* |

---

## 40. Contributors

- **Aswin** — Repository maintainer ([GitHub](https://github.com/Aswin9342373834))
- *Add additional contributors here*

---

## 41. GitHub Repository

- **URL:** [https://github.com/Aswin9342373834/VIT-Hackathon-2026](https://github.com/Aswin9342373834/VIT-Hackathon-2026)
- **Branching Convention:** Develop features on `feat/<scope>-<short-desc>` branches and merge into `main` via Pull Requests (see [.agents/rules/github.md](.agents/rules/github.md)).

---

## 42. Acknowledgements

- **VIT Chennai – HackNorth Polar Edition** organizers and mentors for Problem Statement *1.3 – Petition Triage Engine for Citizen Grievances*.
- Open-source communities behind Angular, Flutter, Express, TypeScript, FastAPI, MongoDB, and Google Gemini.

---

## 43. License

This project is licensed under the **MIT License** — *add a `LICENSE` file to the repository root if you intend to publish under MIT, or update this section with your chosen license*.
