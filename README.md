# FinBridge: AI-Assisted Customer Onboarding

**Team:** Stack Surge

> Extract with OCR, evaluate with deterministic backend logic, explain with Claude, and decide with a human.

FinBridge Financial Services is a fictional Indian fintech company. This repository contains a MERN + Claude API prototype of its digital customer onboarding and document review platform. All documents, customers and data in this repository are synthetic.

---

## Team Members

| Member | Role |
|---|---|
| Sonakshi | Frontend: customer portal, login, application form, upload, status tracking |
| Somil | Backend: Express APIs, auth, MongoDB, application workflow, Cloudinary document storage |
| Sourabh | Document processing: OCR, parsing, field-level confidence, validation, privacy filtering |
| Krishna | AI and employee dashboard: Claude integration, dashboard, AI response validation |

---

## Solution Summary

Customers register, submit an application and upload synthetic Aadhaar and PAN images. The backend runs OCR, parses each document with a layout-specific parser, stores the media securely in Cloudinary, and scores OCR confidence **separately for every extracted field**. Deterministic backend rules then check formats, required fields and consistency between documents and the application.

A privacy filter builds an allowlisted, non-identifying payload of findings. Claude turns these findings into an employee-facing summary, explains uncertain fields and recommends next steps. Claude never sees documents, names, ID numbers or raw OCR text, and its output is schema-validated before it is stored.

---

## Setup and Run

### 1. Backend

```bash
cd server
npm install
cp .env.example .env
npm run seed
npm run dev
```

### 2. Frontend

```bash
cd client
npm install
cp .env.example .env
npm run dev
```

### 3. Run the tests

```bash
cd server
npm test
```

### 4. Demo accounts

| Role | Email | Password |
|---|---|---|
| Employee | `employee@finbridge.test` | `Employee@123` |
| Customer | `customer@finbridge.test` | `Customer@123` |
