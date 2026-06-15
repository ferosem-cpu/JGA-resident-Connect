# JGA Resident Connect

JGA Resident Connect is a premium, high-performance community management platform designed for a 700-flat apartment society. The platform is architected for **minimum infrastructure cost** and **maximum reliability**, featuring zero SMS overhead, a self-hosted lightweight database, and direct notification integrations.

---

## 🚀 Core Principles

- **No SMS Costs:** Zero reliance on SMS. All verification OTPs and alerts are delivered via the **WhatsApp Cloud API** (Meta direct) and a custom **Telegram Bot** (`ResidentConnectBot`).
- **Zero-Configuration Offline Mocking:** If no PostgreSQL or Redis instances are configured, the backend automatically falls back to local JSON-based repositories (`backend/data/*.json`) and in-memory caching. You can run and test the complete app out-of-the-box with no DB setup.
- **Single-VPS Ready:** Engineered to run comfortably on a low-cost, self-hosted VPS (e.g., Hetzner CX22 with 2 vCPUs and 4GB RAM) hosting NestJS, Next.js, PostgreSQL, and Redis.
- **Convenience Charge Model:** Razorpay gateway fees (2%) are computed dynamically and passed to the resident as a convenience charge, resulting in zero net transaction costs for the society.
- **Mobile PWA:** Built as a Next.js Progressive Web App (PWA) to cover all mobile use cases at zero app store distribution cost.

---

## 🏗️ Project Architecture

This repository is structured as a monorepo containing:
- **`backend/`**: A NestJS API service running on port `5000` utilizing Prisma ORM. It implements a repository pattern allowing seamless switching between Postgres and local JSON DB.
- **`frontend/`**: A Next.js PWA frontend running on port `3000` styled with vanilla CSS and custom typography, including offline sync support.

---

## 🛠️ Main Modules

1. **Authentication:**
   - Future-ready **Email OTP** login and verification.
   - Mobile login with 6-digit OTP delivery (WhatsApp or Telegram Bot webhook).
   - Dynamic Suggester: Automatically suggests flat owners during registration based on block and flat selection.
2. **Incident Management & Auto-Routing:**
   - **P1 (Critical):** Broadcasts immediate WhatsApp/Telegram alerts to the President, Secretary, and Joint Secretary. Dispatches once approved.
   - **P2 (High):** Routes to the Block Representative. Automatically escalates to the Secretary if not approved within 2 hours.
   - **P3/P4 (Medium/Low):** Bypasses approval flows and auto-assigns jobs.
   - **Auto-routing by category:**
     - `SECURITY` -> Security Team (`SECURITY_STAFF`)
     - `PEST_CONTROL` / `COMMON_AREA` -> Housekeeping/Gardening Team (`HOUSEKEEPING_STAFF`)
     - `OTHER` / Admin -> Admin/Secretary
     - Plumbing, Electrical, Civil, Lift -> Maintenance Team (`MAINTENANCE`)
3. **Meetings & Minutes:**
   - Section to upload, store, and view Executive Committee (EC) and General Body Meeting (GBM) minutes.
   - Automatically broadcasts minutes summaries and download links to all approved residents via Telegram/WhatsApp on upload.
4. **Payments & Clubhouse:**
   - Computes dues, clubhouse rental charges, and Razorpay convenience fees.
   - Real-time double-booking prevention calendar for party halls/conference spaces.
5. **Marketplace & Parking:**
   - Commission-free community classifieds with strict bidding validations and increment filters.
   - Space for ad board posts and spare parking space sublets.
6. **Audience-Targeted Broadcasts:**
   - Compose and send alerts targeting specific blocks, flat groups, roles, or the entire community.
   - Real-time previews showing how messages look on WhatsApp and Telegram.
7. **Reports & Physical Print:**
   - Pre-applied A4 print stylesheets for exporting neat invoices, ledgers, and incident lists directly to PDF.

---

## ⚡ Getting Started (Local Setup)

### Prerequisites
- Node.js (v18+)
- npm

### Step 1: Run the NestJS Backend
1. Navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the development server (runs on `http://localhost:5000`):
   ```bash
   npm run start:dev
   ```

### Step 2: Run the Next.js Frontend
1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the development server (runs on `http://localhost:3000`):
   ```bash
   npm run dev
   ```

---

## 🧪 Testing Credentials (Local Mock Database)

Open `http://localhost:3000` in your browser. Since the mock database is active by default, you can log in using these pre-seeded credentials:
- **Admin/Secretary Portal:** Log in using mobile `9999999999` (or email `admin@jgaconnect.com`) and verification code `123456`.
- **Resident Portal:** Log in using mobile `9876543210` and verification code `123456`.
