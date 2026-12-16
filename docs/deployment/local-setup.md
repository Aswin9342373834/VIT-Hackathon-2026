# Local Development Setup

## Prerequisites
- **Git**
- **Node.js** (v20+ recommended) & **npm**
- **Flutter SDK** & **Dart** (plus Android SDK / Xcode for device builds)
- **Python** (3.11+ recommended) & `pip` / `venv`
- **MongoDB Atlas** cluster & **Gemini API** key

## Service Run Commands

### 1. Express Backend (`backend/`)
```powershell
cd backend
Copy-Item .env.example .env
npm install
npm run dev
```
Health check: `GET http://localhost:5000/api/health`

### 2. FastAPI AI Service (`ai-service/`)
```powershell
cd ai-service
Copy-Item .env.example .env
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
Health check: `GET http://localhost:8000/health`

### 3. Angular Web (`web/`)
```powershell
cd web
npm install
npm start
```
Production build: `npm run build`

### 4. Flutter Mobile (`mobile/`)
```powershell
cd mobile
Copy-Item .env.example .env
flutter pub get
flutter run --dart-define-from-file=.env
```
Static check & debug APK: `flutter analyze` and `flutter build apk --debug`
