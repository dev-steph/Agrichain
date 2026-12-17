# AgriChain (AgroChain) — FRA Digital Agricultural Platform

**AgriChain** is a full-stack agricultural supply-chain, subsidy management (FISP), produce logistics, and farmer payment platform built for Zambia's **Food Reserve Agency (FRA)**. It connects farmers, field agents, agro-dealers, transporters, and FRA administrators across a unified **Flutter** mobile/desktop application, a **React + Vite** administrative web portal, and a **Node.js / Express** REST API backed by **Firebase Authentication** and **Cloud Firestore**.

---

## Table of Contents

- [System Architecture](#system-architecture)
- [Key Capabilities by Role](#key-capabilities-by-role)
- [Tech Stack](#tech-stack)
- [Repository Structure](#repository-structure)
- [Prerequisites](#prerequisites)
- [Setup & Configuration](#setup--configuration)
- [Running Locally](#running-locally)
- [Building the Android APK (Connected to Local PC Backend)](#building-the-android-apk-connected-to-local-pc-backend)
- [API Overview](#api-overview)
- [Demo Credentials](#demo-credentials)

---

## System Architecture

```text
┌──────────────────────────┐        ┌──────────────────────────┐
│   Flutter Application    │        │    React Admin Portal    │
│ Android / Web / Windows  │        │       Vite (Port 5173)   │
└────────────┬─────────────┘        └────────────┬─────────────┘
             │ HTTPS / HTTP REST (JSON)          │
             └──────────────────┬────────────────┘
                                ▼
                  ┌──────────────────────────┐
                  │  Node.js / Express API   │
                  │       (Port 3001)        │
                  └─────────────┬────────────┘
                                │
                 ┌──────────────┴──────────────┐
                 ▼                             ▼
      ┌────────────────────┐        ┌────────────────────┐
      │   Firebase Auth    │        │  Cloud Firestore   │
      │ (Identity Toolkit) │        │  (Admin SDK Cert)  │
      └────────────────────┘        └────────────────────┘
```

---

## Key Capabilities by Role

### Mobile & Field App (Flutter — `lib/`)
- **Farmer:** Digital producer dashboard, FISP subsidy voucher certificates with QR previews and copyable codes, produce payment history with balance summaries, and adaptive profile management.
- **Field Agent / FISP Officer:** Register farmers, browse searchable farmer directory with quick actions, check FISP eligibility by NRC, issue subsidy vouchers, calculate & initiate intake payments live by weight (`kg`), and schedule grain deliveries.
- **Agro-Dealer:** Verify and redeem farmer FISP input vouchers (`SEEDS`, `FERTILIZER`, `EQUIPMENT`) and inspect voucher claims registry with status filters.
- **Transporter:** Fleet dashboard with vehicle registration details and an interactive 4-step delivery progress stepper (`SCHEDULED` → `COLLECTED` → `IN_TRANSIT` → `DELIVERED`).
- **Administrator (Mobile Overview):** Executive KPI overview (farmers, vouchers redeemed, deliveries in transit, storage utilization) and administrator credentials.

### Web Admin Portal (React + Vite — `admin-portal/`)
- **Role-Based Access Control:** Scoped views for `SUPER_ADMIN`, `FRA_ADMIN`, and `FISP_OFFICER`.
- **Overview & Analytics:** KPI cards, Chart.js provincial/crop visualizations, and FISP summaries.
- **Farmers Registry:** Searchable farmer list, province filtering, farmer registration, farm & production history drawer, and CSV export.
- **FISP Management:** NRC eligibility checker, voucher issuance with generated QR codes, voucher redemption, registry table, and CSV export.
- **Logistics & Tracking:** Delivery status filtering, storage facility capacity utilization monitors, QR delivery timeline tracking, delivery scheduling, and CSV export.
- **Farmer Payments:** Approval queue with multi-select **batch approval**, single approve/reject/complete workflows, market commodity price table, payment initiation, and CSV export.
- **User Management (`SUPER_ADMIN`):** Create system user accounts directly, update roles, delete users, sync farmer logins to the farmers registry, and export users to CSV.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Mobile / Desktop Client** | Flutter (Dart SDK `^3.9.2`), `go_router`, `firebase_core`, `firebase_auth`, `http`, `shared_preferences`, `google_fonts`, `webview_flutter` |
| **Admin Web Portal** | React 19, Vite 8, `react-router-dom`, `axios`, `chart.js`, `react-chartjs-2`, `qrcode.react`, `firebase` |
| **Backend REST API** | Node.js, Express 4, `firebase-admin`, `express-validator`, `qrcode`, `helmet`, `cors`, `morgan`, `dotenv`, `uuid` |
| **Auth & Database** | Firebase Authentication (Identity Toolkit REST + Admin SDK) & Cloud Firestore |

---

## Repository Structure

```text
AgriChain/
├── backend/                     # Express REST API (port 3001)
│   ├── src/
│   │   ├── index.js             # Express server bootstrap & route mounting
│   │   ├── firebase.js          # Firebase Admin SDK & Firestore helpers
│   │   ├── middleware/          # Auth token verification & RBAC middleware
│   │   └── routes/              # auth, farmers, fisp, logistics, payments, analytics, users
│   ├── scripts/
│   │   └── seed-demo-data.js    # Seeds demo FISP cycle, storage depots & market prices
│   ├── .env.example             # Environment variable template
│   └── package.json
├── admin-portal/                # React + Vite Admin Console (port 5173)
│   ├── src/
│   │   ├── components/          # Layout shell, ProtectedRoute, AgroChainLogo
│   │   ├── context/             # AuthContext
│   │   ├── pages/               # Dashboard, Farmers, FISP, Logistics, Payments, Analytics, Users, Login
│   │   ├── services/            # Axios client & domain API services
│   │   └── utils/exportCsv.js   # RFC 4180 CSV export helper
│   ├── CREDENTIALS.md           # Portal test credentials reference
│   └── package.json
├── lib/                         # Flutter Application
│   ├── config/api_config.dart   # API_BASE compile-time / default configuration
│   ├── data/user_store.dart     # Auth state & role-to-route mapping
│   ├── routes/app_router.dart   # GoRouter navigation routes
│   ├── screens/                 # auth, farmer, agent, dealer, transporter, admin screens
│   ├── services/                # api_client, auth_api, agro_api
│   ├── theme/app_theme.dart     # Material theme tokens
│   └── widgets/                 # app_scaffold, farmer_picker, stat_card, status_chip
├── android/                     # Android project (usesCleartextTraffic & INTERNET enabled)
└── pubspec.yaml                 # Flutter dependencies
```

---

## Prerequisites

- **Node.js** (v18+ recommended) and **npm**
- **Flutter SDK** (Dart `^3.9.2`)
- **Firebase Project** with Cloud Firestore & Email/Password Auth enabled
  - Firebase service account JSON (`backend/serviceAccountKey.json`)
  - Firebase Web API Key (`FIREBASE_API_KEY`)

---

## Setup & Configuration

### 1. Backend Environment (`backend/.env`)
Copy `backend/.env.example` to `backend/.env` and configure your values:

```env
PORT=3001
NODE_ENV=development
FIREBASE_API_KEY=your_firebase_web_api_key_here
ALLOWED_ORIGINS=http://localhost:5173,http://localhost:3000,http://127.0.0.1:5173
```

Place your Firebase Admin SDK private key at:
```text
backend/serviceAccountKey.json
```
*(Both `.env` and `serviceAccountKey.json` are excluded via `.gitignore`.)*

Install backend dependencies and optionally seed demo FISP cycles, storage depots, and commodity prices:

```powershell
cd backend
npm install
node scripts/seed-demo-data.js
```

### 2. Admin Portal Environment (`admin-portal/`)
Ensure `admin-portal/.env` points to your backend URL:

```env
VITE_API_BASE_URL=http://localhost:3001
```

Install dependencies:

```powershell
cd admin-portal
npm install
```

### 3. Flutter Dependencies
From the project root:

```powershell
flutter pub get
```

---

## Running Locally

Open **three separate terminals** to run the full stack together:

### Terminal 1 — Backend API (`http://localhost:3001`)
```powershell
cd backend
npm run dev
```
Verify health check at `http://localhost:3001/health`.

### Terminal 2 — Admin Web Portal (`http://localhost:5173`)
```powershell
cd admin-portal
npm run dev
```

### Terminal 3 — Flutter App
Choose your target platform:

- **Windows Desktop or Chrome:**
  ```powershell
  flutter run -d windows
  # or
  flutter run -d chrome
  ```
- **Android Emulator** (`10.0.2.2` maps to host `localhost`):
  ```powershell
  flutter run -d android --dart-define=API_BASE=http://10.0.2.2:3001
  ```

---

## Building the Android APK (Connected to Local PC Backend)

1. Connect your PC and Android phone to the **same Wi-Fi network** and find your PC's Wi-Fi IPv4 address (`ipconfig`, e.g., `192.168.x.x`).
2. Build the release APK with `API_BASE` pointing to your PC's local IP:
   ```powershell
   flutter build apk --dart-define=API_BASE=http://<YOUR_PC_IP>:3001
   ```
3. Keep the backend running on your PC (`cd backend && npm run dev`). If Windows Firewall blocks incoming connections on port `3001`, allow TCP port `3001` inbound.
4. Install the generated APK from:
   ```text
   build/app/outputs/flutter-apk/app-release.apk
   ```

---

## API Overview

| Prefix | Module | Highlights |
|---|---|---|
| `/health` | Health | Server status & timestamp |
| `/auth` | Authentication | Register, login via **email / NRC / phone**, refresh token, logout, `/me` |
| `/api/v1/farmers` | Farmers | List/search farmers, register, profile & farms, production records |
| `/api/v1/fisp` | FISP | Cycles, NRC eligibility check, voucher generation with QR, redemption |
| `/api/v1/logistics` | Logistics | Storage inventory, trucks, delivery scheduling, QR tracking, checkpoints |
| `/api/v1/payments` | Payments | Commodity prices, payout calculation, initiate, queue, single & batch approve, complete |
| `/api/v1/analytics` | Analytics | Dashboard KPIs, farmer stats, FISP summary, regional metrics |
| `/api/v1/users` | User Admin | List users, create accounts, update roles, delete users, sync farmers |

---

## Demo Credentials

For development/demo environments, quick-fill chips are available on both the Admin Portal and Flutter login screens. See [`admin-portal/CREDENTIALS.md`](admin-portal/CREDENTIALS.md) for the web portal test accounts:

| Role | Email | Password |
|---|---|---|
| `SUPER_ADMIN` | `agrochain01@gmail.com` | `agro1234!` |
| `FRA_ADMIN` | `fra.admin@agrochain.com` | `agro1234!` |
| `FISP_OFFICER` | `fisp.officer@agrochain.com` | `agro1234!` |
