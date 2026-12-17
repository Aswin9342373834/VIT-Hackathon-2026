# JANASETU AI — Flutter Live Android Integration Test Report

**Date:** 2026-12-17  
**Emulator / Device:** `Pixel_9_Pro` (`emulator-5554`, `sdk_gphone16k_x86_64`, `Android 17 (API 37)`)  
**API Base URL:** `http://10.0.2.2:5000/api/v1` (live Express backend on port `5000`, FastAPI AI service on port `8000`, MongoDB Atlas `hackathon_db`)  
**Release APK:** `mobile/build/app/outputs/flutter-apk/app-release.apk` (`50.2 MB`)

---

## Live Android Workflow Results

| Workflow / Screen | Status | Details & Evidence |
| :--- | :--- | :--- |
| **Environment & Emulator Connectivity** | **PASS** | `AppConfig.apiBaseUrl` uses `http://10.0.2.2:5000/api/v1`. Backend (`/api/health` `200`), Atlas (`/api/health/database` `200`, `47ms`), and AI service (`/health` `200`) verified live. |
| **Onboarding** | **PASS** | Opened `JANASETU AI Guide` from `How JANASETU AI Works` on Login screen (`mob_02_onboarding.png`). |
| **Registration** | **PASS** | Registered `Mobile E2E Citizen` (`mob-e2e-1797532043@example.com`) via live `POST /api/v1/auth/register` and navigated to Citizen Dashboard (`mob_03_register_filled.png`, `mob_04_dashboard.png`). |
| **Dashboard** | **PASS** | Displayed live welcome banner, `TOTAL / PENDING / IN PROGRESS / RESOLVED` counters (updated `0` -> `2` after submissions), recent complaints, and unread notification badge (`mob_04_dashboard_after.png`). |
| **Grievance Submission** | **PASS** | Submitted `Contaminated drinking water in Ward 4` (`Water`) via live `POST /api/v1/complaints`, receiving reference ID `JS-2026-5F636E` (`mob_06_ai_result.png`). |
| **Image / Document Attachment** | **PASS (after fix)** | Gallery picker selected `test_evidence.png` (`scaled_86.png` / `scaled_89.png`). Initial upload failed with `400 Unsupported file type. Allowed: JPG, PNG, WEBP, PDF` because `http.MultipartFile.fromPath` defaulted to `application/octet-stream`. Fixed in `mobile/lib/core/services/api_client.dart` + `mobile/pubspec.yaml` (`http_parser`), after which PNG upload succeeded and rendered `scaled_89.png (image/png)` in Complaint Details. |
| **AI Analysis Display** | **PASS** | Complaint Details (`mob_08_details_ai.png`) rendered live backend/FastAPI triage: `Predicted Department: Water (86%)`, `Predicted Urgency: Critical`, extractive summary, `Similar Complaints: JS-2026-C2046F (100%)`, and advisory human-review label. |
| **Complaint Tracking** | **PASS** | `Track Complaint` (`mob_07_track.png`) queried `JS-2026-5F636E` and displayed `Submitted`, `Department: Water`, and `Status Timeline`. |
| **Notifications** | **PASS** | `Alerts` tab (`mob_09_notifications.png`, `mob_09_notifications_read.png`) displayed live notification for `JS-2026-C2046F` and `Mark Read` updated state to `Read`. |
| **Profile & Settings** | **PASS** | `Profile` (`mob_10_profile.png`) and `Settings` (`mob_11_settings.png`) displayed citizen email, `CITIZEN` role, and `http://10.0.2.2:5000/api/v1`. |
| **Logout & Login** | **PASS** | `Sign Out` returned to `Citizen Sign In` (`mob_12_logged_out.png`); logging back in with the registered citizen restored the live Dashboard (`mob_13_login_success.png`). |

---

## Defect Fixed

- **File:** `mobile/lib/core/services/api_client.dart`, `mobile/pubspec.yaml`
- **Issue:** `ApiClient.uploadFiles()` called `http.MultipartFile.fromPath('files', file.path)` without `contentType`, causing Dart `package:http` to send `application/octet-stream`, which the backend Multer filter rejected (`400 Unsupported file type`).
- **Fix:** Added `http_parser: ^4.1.0` and `_mediaTypeForPath()` to set explicit `MediaType` for `.jpg`/`.jpeg`, `.png`, `.webp`, and `.pdf`.

---

## Final Validation & Cleanup

- `flutter pub get`: **PASS** (`exit 0`)
- `flutter analyze`: **PASS** (`No issues found!`)
- `flutter test`: **PASS** (`3/3` passed)
- `flutter build apk --release`: **PASS** (`build/app/outputs/flutter-apk/app-release.apk`, `50.2 MB`)
- **Atlas & Disk Cleanup:** Deleted all temporary mobile test records (`ai_analysis_results: 2`, `complaint_status_history: 2`, `complaints: 2`, `notifications: 2`, `audit_logs: 6`, `users: 1`, `filesDeleted: 1`).
- **Captured Screenshots:** Stored in `C:\Users\aswin\.gemini\antigravity\brain\e38cb363-7617-4650-a89c-2453e3451625\scratch\` (`mob_02_onboarding.png` through `mob_13_login_success.png`).
