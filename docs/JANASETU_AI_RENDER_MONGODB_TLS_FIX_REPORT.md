# JANASETU AI — Render MongoDB Atlas TLS Connection Fix Report

**Date:** 2026-12-18  
**Backend URL:** `https://janasetu-backend.onrender.com`  
**Repository:** `https://github.com/Aswin9342373834/VIT-Hackathon-2026` (`main`)

---

## 1. Evidence & Live Diagnosis

Probed `https://janasetu-backend.onrender.com`:
- `GET /api/health` → **HTTP 200** (`status: "ok"`)
- `GET /api/health/database` → **HTTP 503** (`database: "hackathon_db"`, `status: "disconnected"`, `error: "C0BCC67BF9720000:error:0A000438:SSL routines:ssl3_read_bytes:tlsv1 alert internal error:../deps/openssl/openssl/ssl/record/rec_layer_s3.c:918:SSL alert number 80\n"`)

### Root Cause
1. `MONGODB_URI` is valid SRV format and `MONGODB_DB_NAME=hackathon_db` is configured.
2. DNS SRV lookup and TCP connection to the Atlas cluster succeeded (otherwise DNS `EBADNAME`/`ECONNREFUSED` would occur before OpenSSL).
3. During the TLS handshake, **MongoDB Atlas terminated the connection with OpenSSL `SSL alert number 80` (`tlsv1 alert internal error`)**, which occurs when **Render's outbound IP addresses are not permitted in MongoDB Atlas → Network Access (IP Access List)** (or the Atlas cluster is paused).
4. **Runtime & Driver Compatibility:** `mongodb` `^6.12.0` on Node.js `22` (`backend/.node-version`) fully supports Atlas TLS 1.2/1.3 without weakening certificate validation.

---

## 2. Code Changes Made (Strict TLS Preserved)

- `backend/src/config/database.ts`:
  - Added safe, credential-free connection diagnostics (`extractSafeClusterHost`, `classifyMongoFailure` distinguishing `dns`, `tls_handshake`, `authentication`, `timeout`, and `server_selection`, plus SRV record count logging).
  - Increased `serverSelectionTimeoutMS` and `connectTimeoutMS` from `5000` to `10000` ms for Render Free reliability.
  - **Did NOT** weaken TLS (`tlsAllowInvalidCertificates` or insecure TLS flags are NOT used).

---

## 3. Backend Validation Results

| Check | Command | Result |
| :--- | :--- | :--- |
| TypeScript Typecheck | `npm run typecheck` | **PASS** (exited `0`) |
| Production Build | `npm run build` | **PASS** (exited `0`) |
| Backend API & GridFS Tests | `npm test` | **PASS** (`8/8` passed) |

---

## 4. Required Manual MongoDB Atlas Configuration

1. Open **MongoDB Atlas** → **Security** → **Network Access** → **IP Access List**.
2. Add **Render's outbound IPs** (listed in your Render `janasetu-backend` service → **Connect / Outbound** settings), **OR** for temporary hackathon testing only, add `0.0.0.0/0` (*Allow Access from Anywhere*)—noting that `0.0.0.0/0` exposes the cluster endpoint to public connection attempts and still relies on strong SCRAM database user credentials and TLS; restrict back to specific outbound IPs after the hackathon.
3. Verify the cluster is **Active** (not paused) and the database user has `readWrite` permission on `hackathon_db`.
4. After updating Atlas Network Access, verify `https://janasetu-backend.onrender.com/api/health/database` returns **HTTP 200**.
