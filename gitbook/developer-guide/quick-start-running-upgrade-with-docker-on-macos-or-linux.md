---
description: >-
  This guide walks you through running UpGrade locally using Docker. The steps
  are simple and consistent so you can set up the backend, frontend, and
  database quickly.
---

# ⚡ Quick Start: Running UpGrade with Docker (on macOS or Linux)

### **1. (Optional) Install Node.js (via nvm)**

Docker installs and runs everything inside the container, so Node.js on your machine is only needed for local tooling such as editor type-checking and the pre-commit hooks. UpGrade pins its Node version in the repository's `.nvmrc` file (currently **Node v26.10.0**). Install nvm by following the [nvm README](https://github.com/nvm-sh/nvm#installing-and-updating), then from the root of your UpGrade clone (step 3):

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

### **2. Install Docker**

UpGrade’s Docker environment requires Docker Engine and Docker Compose.

**macOS (Docker Desktop)**

1. Download Docker Desktop:\
   [https://www.docker.com/products/docker-desktop/](https://www.docker.com/products/docker-desktop/)
2. Install the `.dmg` and move **Docker.app** into Applications
3. Open **Docker.app**

**Linux (Ubuntu/Debian)**

```bash
sudo apt-get update
sudo apt-get install -y docker.io
sudo apt-get install -y docker-compose-plugin   # or docker-compose-v2, depending on your package source
sudo systemctl enable docker
sudo systemctl start docker

# Verify
docker --version
docker compose version
```

If your distribution's packages don't provide Compose v2 (`docker compose`), follow Docker's [Install Docker Engine](https://docs.docker.com/engine/install/) guide instead.

***

### **3. Clone & Install UpGrade**

```bash
git clone https://github.com/CarnegieLearningWeb/UpGrade.git
cd UpGrade
yarn
```

This installs the workspace dependencies on your machine for editor support and pre-commit hooks. The container runs its own `yarn install` when the image is built.

***

### **4. Backend Environment Setup**

From the repository root:

```bash
cp packages/backend/.env.docker.local.example packages/backend/.env.docker.local
```

Edit `packages/backend/.env.docker.local` and update:

```env
TYPEORM_HOST=postgres
ADMIN_USERS=you@yourcompany.com:admin
```

`postgres` is the database service name in `singleContainerApp-docker-compose.yml`.

{% hint style="info" %}
Google sign-in is optional for local development. With `GOOGLE_AUTH_TOKEN_REQUIRED=false` (the default in the example file), the backend creates a "Dev User" admin account and the UI signs you in as that user without a Google login. To use Google sign-in instead, set `GOOGLE_AUTH_TOKEN_REQUIRED=true` and `GOOGLE_CLIENT_ID`, and follow [Setting up Google-Auth](reference/setting-up-google-auth.md).
{% endhint %}

***

### **5. Frontend Environment Setup**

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

### **6. Start the App (Docker)**

From the repository root, to launch the backend API, frontend UI, and PostgreSQL database:

```bash
# Start containers
docker compose -f singleContainerApp-docker-compose.yml up -d

# View logs
docker compose -f singleContainerApp-docker-compose.yml logs -f

# Stop containers
docker compose -f singleContainerApp-docker-compose.yml down

# Stop containers and delete the database volume (full reset)
docker compose -f singleContainerApp-docker-compose.yml down -v
```

***

### **7. Access the Services**

Backend API:

```
http://localhost:3030
```

Frontend UI:

```
http://localhost:4200
```

***

### **Setup Complete 🎉**

You now have UpGrade running with Docker:

* PostgreSQL (inside Docker)
* UpGrade backend API (Node.js)
* UpGrade frontend UI (Angular)
* All running together in isolated containers

