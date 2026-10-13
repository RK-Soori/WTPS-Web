# Water Treatment Plant Management System (WTPS) - Monorepo

Welcome to the **Water Treatment Plant Management System (WTPS)** repository. This project is structured as a unified monorepo containing both the Next.js frontend and NestJS backend applications for industrial wastewater monitoring, operational reporting, and automated workforce scheduling.

---

## System Screenshots & Visual Walkthrough

Here is an overview of the key interfaces and functional modules available in the WTPS platform:

### 1. Operational Dashboard & Telemetry
Real-time wastewater telemetry tracking influent and effluent flow rates, pH, COD, BOD, TSS, dynamic removal efficiency charts, and live equipment status.

![Operational Dashboard](docs/screenshots/operational_dashboard.png)

---

### 2. Roster Management & Shift Operations
Industrial workforce scheduling suite featuring dynamic shift rosters, real-time plant time clock (Asia/Colombo), shift calendar filtering, advance leave applications, and monthly working hours telemetry.

![Roster Management](docs/screenshots/roster_management.png)

---

### 3. Chemical & Inventory Control
Live monitoring of treatment chemicals, coagulants, flocculants, and lab reagents with stock level thresholds, usage recording, and reorder alerts.

![Inventory Management](docs/screenshots/inventory_management.png)

---

### 4. Admin Console & User Management
Comprehensive access control suite for managing user roles, reviewing account verification status, and enforcing role-based permissions across plant personnel.

![Admin Console](docs/screenshots/admin_console.png)

---

### 5. Authentication & Security Portal
Secure authentication gateway with Firebase Authentication, role claim verification, password reset, and registration workflows.

![Authentication Portal](docs/screenshots/auth_login.png)

---

## Core System Features & Modules

### 1. Shift Scheduling & Roster Management (`/roster-management`)
* **Dynamic Shift Templates:** Preconfigured shift schedules (Morning, Evening, Night) with minimum operator and supervisor coverage rules.
* **Multi-Tier Leave Workflow:** 
  * Operators submit advance-notice leave requests specifying preferred replacements.
  * Supervisors review requests, assign verified replacement personnel, and forward them for final approval.
  * Consultants review compliance impact and approve or reject leave requests.
* **Attendance & Time Telemetry:** Live plant status verifying on-duty staff, active shift assignments, and scheduled coverage.
* **Working Hours & Overtime Accounting:** Automated monthly and yearly telemetry calculating total days worked, scheduled vs. actual hours, replacement coverage shifts, and approved leave days.
* **Shift Audit Trail:** Tamper-evident logging of all shift assignments, reassignment notes, and administrative modifications.

### 2. Operational Wastewater Telemetry (`/dashboard`)
* **Water Quality Telemetry:** Continuous recording of pH, COD (Chemical Oxygen Demand), BOD, TSS, and flow rates.
* **Interactive COD Removal Analytics:** Dynamic visual charting powered by Chart.js showing treatment efficacy trends over time.
* **Operator & Maintenance Logs:** Digital shift logbooks supporting operator notes, photo proof uploads, and equipment maintenance histories.
* **Inspection Report Generation:** One-click automated wastewater compliance summary generator with print-friendly formatting and PDF export.

### 3. Chemical Inventory Management
* **Inventory Tracking:** Real-time stock counts for plant chemicals (coagulants, polymers, disinfectants) and testing reagents.
* **Threshold Alerts:** Visual warning indicators for low stock items approaching critical minimum operational thresholds.

### 4. Role-Based Access Control (RBAC)
* Supported operational roles:
  * **Operator:** Submits logs, records plant readings, views assigned shifts, and requests leave.
  * **Supervisor:** Reviews operator logs, manages shift assignments, and reviews leave applications.
  * **Utility Engineer:** Oversees plant operations, engineering compliance, and roster rosters.
  * **Consultant:** Reviews environmental compliance, inspects water quality data, and approves leave requests.
  * **Admin:** Manages user accounts, assigns system roles, and accesses audit logs.
  * **Upper Management & Business Owner:** Executive read-only oversight across operational and financial telemetry.

### 5. In-App Notification Center
* Real-time notifications for shift schedule changes, leave request statuses (reviewed, approved, rejected), and plant alerts.
* Header-integrated notification tray with read/unread tracking and badge indicators.

### 6. Modern Theming
* Full system dark and light mode support with seamless theme transitions and persistent user preference.

---

## Architecture Overview

* **Repository:** Unified GitHub Monorepo
* **Frontend:** Next.js 16 (App Router) & React 19 hosted on **Vercel**
* **Backend:** NestJS 11 & Express API hosted on **Render** (Web Service)
* **Authentication:** Firebase Authentication (Email/Password, Custom Claims, Role Guards)
* **Application Database:** Cloud Firestore with Role-Based Security Rules
* **Asset Storage:** Supabase Storage (`wtps-storage` bucket) for photo proofs and attachments
* **Styling & UI:** Tailwind CSS, Lucide Icons, Chart.js

---

## Directory Structure

```text
.
├── .firebaserc                          # Firebase CLI project linkage (wtps-system)
├── firebase.json                        # Firebase deployment configuration
├── firestore.indexes.json               # Firestore composite indexes
├── firestore.rules                      # Firestore security & RBAC rules
├── storage.rules                        # Firebase Storage security rules
├── .gitignore                           # Root ignore file protecting secrets & build artifacts
├── README.md                            # Comprehensive system documentation
├── docs/                                # Project documentation & visual assets
│   └── screenshots/                     # Platform interface screenshots
├── wtps-frontend/                       # Next.js Frontend Application
│   ├── .env.example                     # Frontend environment template
│   ├── package.json                     # Dependencies & scripts
│   ├── next.config.ts                   # Next.js configuration
│   ├── public/                          # Static assets and public screenshots
│   └── src/
│       ├── app/                         # App Router (dashboard, roster-management, admin, auth)
│       ├── components/                  # UI components (Sidebar, CodChart, NotificationCenter, etc.)
│       ├── context/                     # AuthContext, NotificationContext, ThemeContext
│       ├── lib/                         # Firebase & utility configurations
│       └── utils/                       # Supabase client & middleware
└── wtps-backend/                        # NestJS Backend Application
    ├── .env.example                     # Backend environment template
    ├── package.json                     # Dependencies & scripts
    ├── tsconfig.json                    # TypeScript compiler settings
    └── src/
        ├── auth/                        # FirebaseAuthGuard, RolesGuard, CurrentUser decorator
        ├── roster/                      # Shift schedules, assignments, leaves, working hours
        ├── notification/                # Notification services & controllers
        ├── operator-log/                # Wastewater operational logbooks
        ├── inventory/                   # Chemical inventory tracking
        ├── users/                       # User management & custom claims
        └── main.ts                      # Application bootstrap & CORS configuration
```

---

## Local Development Setup

### Prerequisites
* Node.js (v20 or v22 recommended)
* npm (v10+)
* Git

### 1. Setup Backend
```bash
# Navigate to backend directory
cd wtps-backend

# Copy environment template
cp .env.example .env
# (On Windows PowerShell: Copy-Item .env.example .env)

# Install dependencies
npm install

# Start development server
npm run start:dev
```
The backend will run on `http://localhost:5000`. You can test health by visiting `http://localhost:5000/health`.

### 2. Setup Frontend
```bash
# Navigate to frontend directory
cd wtps-frontend

# Copy environment template
cp .env.example .env.local
# (On Windows PowerShell: Copy-Item .env.example .env.local)

# Install dependencies
npm install

# Start development server
npm run dev
```
The frontend will run on `http://localhost:3000`.

---

## Step-by-Step Production Deployment Guide

### STEP 1: Push Monorepo to GitHub
1. Stage all prepared files:
   ```bash
   git add .
   ```
2. Commit your repository:
   ```bash
   git commit -m "feat: updated roster management, notifications, and visual documentation"
   ```
3. Set your target GitHub remote:
   ```bash
   git push origin main
   ```

---

### STEP 2: Deploy Backend to Render

1. Log in to your [Render Dashboard](https://dashboard.render.com/).
2. Click **New +** -> **Web Service**.
3. Connect your GitHub repository.
4. Configure the Web Service settings exactly as follows:

| Setting | Value |
| :--- | :--- |
| **Name** | `wtps-backend` (or your preferred name) |
| **Region** | Singapore / Oregon / Frankfurt (choose closest to users) |
| **Branch** | `main` |
| **Root Directory** | `wtps-backend` |
| **Environment** | `Node` |
| **Build Command** | `npm install && npm run build` |
| **Start Command** | `npm run start:prod` |
| **Health Check Path** | `/health` |

5. Under **Environment Variables**, add the following:

| Variable Name | Description / Example Value |
| :--- | :--- |
| `NODE_ENV` | `production` |
| `PORT` | `10000` (Render assigns this automatically, but you can set 5000 or 10000) |
| `FRONTEND_URL` | `https://your-wtps-frontend.vercel.app` *(Add after deploying Vercel, or use placeholder first)* |
| `ALLOWED_ORIGINS` | `https://your-wtps-frontend.vercel.app,http://localhost:3000` |
| `FIREBASE_PROJECT_ID` | `wtps-system` (your Firebase Project ID) |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Single-line JSON string of your Firebase Service Account private key |
| `SMTP_HOST` | `smtp.gmail.com` |
| `SMTP_PORT` | `465` |
| `SMTP_USER` | `your.alert.system@gmail.com` |
| `SMTP_PASS` | Your 16-character Gmail App Password |

> **Note on Firebase Credentials:** You can either set `FIREBASE_SERVICE_ACCOUNT_JSON` containing the entire JSON string, OR provide `FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY` individually.

6. Click **Deploy Web Service**.
7. Once deployed, Render will provide a public URL (e.g., `https://wtps-backend.onrender.com`). Verify it by opening `https://wtps-backend.onrender.com/health` in your browser.

---

### STEP 3: Deploy Frontend to Vercel

1. Log in to your [Vercel Dashboard](https://vercel.com/dashboard).
2. Click **Add New...** -> **Project**.
3. Import your GitHub repository.
4. In the **Configure Project** screen:
   * **Framework Preset:** `Next.js`
   * **Root Directory:** Click **Edit** and select `wtps-frontend`.
   * **Build and Output Settings:** Keep default (`next build`).
5. Under **Environment Variables**, configure:

| Variable Name | Type | Value |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_API_URL` | Public | `https://wtps-backend.onrender.com` *(Your Render backend URL)* |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Public | Your Firebase Web API Key |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Public | `wtps-system.firebaseapp.com` |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Public | `wtps-system` |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | Public | `wtps-system.firebasestorage.app` |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`| Public | Your Firebase Messaging Sender ID |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Public | Your Firebase Web App ID |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | `https://your-supabase-project.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public | Your Supabase publishable / anon key |

6. Click **Deploy**.
7. Once finished, Vercel will provide your production URL (e.g., `https://wtps-frontend.vercel.app`).

---

### STEP 4: Post-Deployment Security & Linkage

#### 1. Add Vercel Domain to Firebase Authorized Domains
1. Open the [Firebase Console](https://console.firebase.google.com/).
2. Navigate to **Authentication** -> **Settings** -> **Authorized domains**.
3. Click **Add domain**.
4. Enter your deployed Vercel domain (e.g., `wtps-frontend.vercel.app` without `https://`).
5. Click **Save**.

#### 2. Update Backend CORS on Render
1. Open your Render dashboard for `wtps-backend`.
2. Go to **Environment** tab.
3. Update `FRONTEND_URL` and `ALLOWED_ORIGINS` with your actual Vercel domain:
   * `FRONTEND_URL`: `https://wtps-frontend.vercel.app`
   * `ALLOWED_ORIGINS`: `https://wtps-frontend.vercel.app,http://localhost:3000`
4. Render will automatically redeploy the service with the new origin allowed.

#### 3. Supabase Storage Bucket Configuration
1. Open the [Supabase Dashboard](https://supabase.com/dashboard).
2. Navigate to **Storage** -> **Buckets**.
3. Ensure the bucket `wtps-storage` exists.
4. Verify Public Access:
   * If photo proofs should be visible across operator reports and logs, toggle bucket to **Public**, or create an RLS policy granting `SELECT` and `INSERT` access.

---

## Troubleshooting & FAQ

* **CORS Error in Browser Console:**
  * Ensure `FRONTEND_URL` in Render matches your Vercel URL without a trailing slash (`https://wtps-frontend.vercel.app`).
* **Browser Extension "TypeError: Failed to fetch":**
  * Certain browser proxy or VPN extensions (e.g., Urban VPN Proxy) intercept `window.fetch` calls and cannot route to `localhost:5000`. Pause or whitelist localhost in your VPN extension when developing locally.
* **Render Free Plan Spin-up Delay (Cold Start):**
  * Free instances spin down after 15 minutes of inactivity. The initial request can take 30–50 seconds to warm up. The `/health` endpoint allows pinging or keeping the service active.
* **Firebase Auth "auth/unauthorized-domain":**
  * Your Vercel domain has not been added to Firebase Authentication Authorized Domains list. Follow Step 4.1 above.
* **File Upload Failure:**
  * Ensure the bucket name in Supabase is named `wtps-storage`, and that `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are defined in Vercel.
