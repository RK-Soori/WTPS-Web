# Water Treatment Plant Management System (WTPS) - Monorepo

Welcome to the **Water Treatment Plant Management System (WTPS)** repository. This project is structured as a unified monorepo containing both the Next.js frontend and NestJS backend applications.

---

## Architecture Overview

* **Repository:** Unified GitHub Monorepo
* **Frontend:** Next.js 16 (App Router) & React 19 hosted on **Vercel**
* **Backend:** NestJS 11 & Express API hosted on **Render** (Web Service)
* **Authentication:** Firebase Authentication (Email/Password, OTP, and Custom User Claims)
* **Application Database:** Cloud Firestore with Role-Based Access Control (RBAC)
* **Asset Storage:** Supabase Storage (`wtps-storage` bucket) for photo proofs and attachments

---

## Directory Structure

```text
.
├── .firebaserc                          # Firebase CLI project linkage (wtps-system)
├── firebase.json                        # Firebase deployment rules configuration
├── firestore.indexes.json               # Firestore composite indexes
├── firestore.rules                      # Firestore security & RBAC rules
├── storage.rules                        # Firebase Storage security rules
├── .gitignore                           # Root ignore file protecting secrets & build artifacts
├── README.md                            # Comprehensive deployment & developer guide
├── wtps-frontend/                       # Next.js Frontend Application
│   ├── .env.example                     # Frontend environment template
│   ├── package.json                     # Dependencies & scripts
│   ├── next.config.ts                   # Next.js configuration
│   └── src/                             # Pages, components, hooks, Supabase & Firebase clients
└── wtps-backend/                        # NestJS Backend Application
    ├── .env.example                     # Backend environment template
    ├── package.json                     # Dependencies & scripts
    ├── tsconfig.json                    # TypeScript compiler settings
    └── src/                             # Modules, controllers, services, guards, and decorators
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
   git commit -m "feat: configure monorepo for Vercel and Render deployment"
   ```
3. Set your target GitHub remote:
   ```bash
   git remote add origin https://github.com/YOUR_ORGANIZATION_OR_USERNAME/YOUR_REPOSITORY.git
   git branch -M main
   git push -u origin main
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
* **Render Free Plan Spin-up Delay (Cold Start):**
  * Free instances spin down after 15 minutes of inactivity. The initial request can take 30–50 seconds to warm up. The `/health` endpoint allows pinging or keeping the service active.
* **Firebase Auth "auth/unauthorized-domain":**
  * Your Vercel domain has not been added to Firebase Authentication Authorized Domains list. Follow Step 4.1 above.
* **File Upload Failure:**
  * Ensure the bucket name in Supabase is named `wtps-storage`, and that `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are defined in Vercel.
