# JANASETU AI — Production Flutter APK Update Report

**Date:** 2026-12-18  
**Project:** JANASETU AI (`VIT-Hackathon-2026`)  
**Repository:** `https://github.com/Aswin9342373834/VIT-Hackathon-2026` (`main`)

---

## 1. Production API Configuration

- **Configuration Mechanism (`mobile/lib/core/config/app_config.dart`):** Uses compile-time `String.fromEnvironment('API_BASE_URL', defaultValue: 'http://10.0.2.2:5000/api/v1')`. Development emulator default remains untouched.
- **Production API Base URL (injected via `--dart-define`):** `https://janasetu-backend.onrender.com/api/v1`
- **Cold-Start Resilience (`mobile/lib/core/services/api_client.dart`):** Updated request timeout from `15s` to `45s` and added `TimeoutException` handling (`"Server is taking too long to respond (cold start). Please try again."`) to accommodate Render Free spin-up delays.

---

## 2. Validation & Build Results

| Check | Command | Result | Details |
| :--- | :--- | :--- | :--- |
| Dependencies | `flutter pub get` | **PASS** | Resolved cleanly |
| Static Analysis | `flutter analyze` | **PASS** | `No issues found!` |
| Unit & Widget Tests | `flutter test` | **PASS** | `6/6` passed (`widget_test.dart`) |
| Production Release APK | `flutter build apk --release --dart-define=API_BASE_URL=https://janasetu-backend.onrender.com/api/v1` | **PASS** | Built in `111.1s` |

---

## 3. APK Artifact Details

- **Exact Path:** `mobile/build/app/outputs/flutter-apk/app-release.apk`
- **Size:** `53,554,545` bytes (`51.1 MB`)
- **Package Name (`applicationId`):** `com.hackathon.app.hackathon_mobile`
- **Version Name / Code (`mobile/pubspec.yaml`):** `0.1.0` / `1` (`0.1.0+1`)
- **Signing Status:** Debug-signed (`signingConfig = signingConfigs.getByName("debug")` in `mobile/android/app/build.gradle.kts`). **Not Play Store release-signed** (no release keystore configured).

---

## 4. Emulator / Physical Device QA & Known Production Blockers

1. **Android Emulator / Physical Device QA:** **NOT RUN** (`adb devices -l` showed no attached emulator or physical device).
2. **MongoDB Atlas Connectivity on Render:** Database-dependent live flows (registration, login, grievance submission, tracking) remain **BLOCKED** until MongoDB Atlas Network Access allows Render's outbound IPs so `https://janasetu-backend.onrender.com/api/health/database` returns `HTTP 200`.
