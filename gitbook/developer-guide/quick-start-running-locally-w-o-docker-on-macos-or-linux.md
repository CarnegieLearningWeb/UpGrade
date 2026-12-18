---
description: >-
  This guide walks you through setting up the UpGrade locally using Node.js and
  PostgreSQL, without Docker. The steps are intentionally simple and linear so
  that anyone can complete the setup smoothly.
---

# ⚡ Quick Start: Running locally w/o Docker (on MacOS or Linux)

***

### **1. Install Node.js (via nvm)**

UpGrade pins its Node version in the repository's `.nvmrc` file (currently **Node v26.10.0**). Install nvm by following the [nvm README](https://github.com/nvm-sh/nvm#installing-and-updating), then from the root of your UpGrade clone (step 4):

```bash
# Install and switch to the Node version in .nvmrc
nvm install
nvm use

# Install yarn (classic)
npm install --global yarn

# Verify
node -v     # v26.10.0
yarn -v
```

***

### **2. Install PostgreSQL**

We recommend **Postgres.app** on macOS because it is the simplest and most reliable way to run PostgreSQL locally.

1. Download Postgres from: [https://postgresapp.com/downloads.html](https://postgresapp.com/downloads.html?utm_source=chatgpt.com)
2. Move it to your `Applications` folder
3. Open the app
4. Click **Initialize**

The default server listens on `localhost:5432` with user `postgres` and database `postgres`, which matches the defaults in `packages/backend/.env.example`.

***

### **3. (Optional) DataGrip Setup**

If you want a GUI to inspect the database:

1. Download and install Datagrip from [https://www.jetbrains.com/datagrip/download](https://www.jetbrains.com/datagrip/download)
2. Open Datagrip and click "New Project".
3. Enter "PostgreSQL" as a new project name and click "OK".
4. Click "+" -> "Data Source" -> "PostGreSQL".
5. Enter "postgres" for the "User" field and click "OK".

***

### **4. Clone & Install UpGrade**

```bash
git clone https://github.com/CarnegieLearningWeb/UpGrade.git
cd UpGrade

yarn
```

This installs the dependencies for every workspace package (`packages/backend`, `packages/frontend`, and `packages/types`). The client libraries under `clientlibs/` are not workspaces; use `yarn install:all` if you also need `clientlibs/js`.

***

### **5. Backend Environment Setup**

From the repository root:

```bash
cp packages/backend/.env.example packages/backend/.env
```

Edit `packages/backend/.env` and update:

```env
TYPEORM_SYNCHRONIZE=false
ADMIN_USERS=you@yourcompany.com:admin
```

With `TYPEORM_SYNCHRONIZE=false`, the backend runs any pending database migrations when it starts.

{% hint style="info" %}
Google sign-in is optional for local development. With `GOOGLE_AUTH_TOKEN_REQUIRED=false` (the default in `.env.example`), the backend creates a "Dev User" admin account and the UI signs you in as that user without a Google login. To use Google sign-in instead, set `GOOGLE_AUTH_TOKEN_REQUIRED=true` and `GOOGLE_CLIENT_ID`, and follow [Setting up Google-Auth](reference/setting-up-google-auth.md).
{% endhint %}

***

### **6. Frontend Environment Setup**

From the repository root:

```bash
cp packages/frontend/projects/upgrade/src/environments/environment.local.example.ts \
   packages/frontend/projects/upgrade/src/environments/environment.local.ts
```

If you use Google sign-in, edit `environment.local.ts` and set:

```ts
googleClientId: 'your_google_client_id',
```

This must match the backend's `GOOGLE_CLIENT_ID`. You can leave the placeholder value if Google sign-in is disabled.

***

### **7. Start the Backend**

From the repository root, in its own terminal:

```bash
yarn backend dev
```

Backend will now be live at:

```
http://localhost:3030
```

***

### **8. Start the Frontend**

From the repository root, in a second terminal:

```bash
yarn frontend start
```

Default frontend dev server runs on:

```
http://localhost:4200
```

{% hint style="info" %}
Alternatively, `yarn launch` from the repository root builds `packages/types` and starts the backend and frontend together in one terminal.
{% endhint %}

#### **(Optional) Run the Frontend over HTTPS**

The UpGrade UI's **Documentation** page embeds these GitBook docs, and GitBook only allows its pages to be embedded on `https://` sites. Over plain `http://localhost:4200` that page shows a "refused to connect" error instead of the docs. To see it locally, serve the frontend over HTTPS:

```bash
yarn frontend start:ssl   # frontend only, in place of `yarn frontend start`
yarn launch:ssl           # or: types build, backend, and frontend together
```

The frontend then runs on:

```
https://localhost:4200
```

{% hint style="info" %}
The dev server uses a self-signed certificate, so your browser shows a security warning the first time. In Chrome, click **Advanced → Proceed to localhost**.
{% endhint %}

{% hint style="warning" %}
Google sign-in treats `https://localhost:4200` as a different site from `http://localhost:4200`. Add `https://localhost:4200` to your OAuth client's **Authorized JavaScript origins** in Google Cloud Console, or sign-in fails with an `origin_mismatch` error. The change can take a few minutes to apply.
{% endhint %}

The backend can stay on `http://localhost:3030`. Use Chrome or Firefox, which at the time of writing allow an `https://` page to call `http://localhost` with self-signed certificate. Other browsers may block those calls.

***

### **Setup Complete 🎉**

You now have:

* PostgreSQL running locally
* UpGrade backend running on port 3030
* UpGrade UI running on port 4200
