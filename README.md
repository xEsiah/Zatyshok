# Zatyshok

> A cozy, minimalist moodboard and productivity suite built with Electron, React, and TypeScript.

[![Framework](https://img.shields.io/badge/Framework-Electron-blue)](https://www.electronjs.org/)
[![Library](https://img.shields.io/badge/Library-React-61dafb)](https://reactjs.org/)
[![Language](https://img.shields.io/badge/Language-TypeScript-blue)](https://www.typescriptlang.org/)

**Zatyshok** (Ukrainian for _Cozy/Comfort_) is a personal desktop application designed to create a warm, organized digital space. It combines emotional tracking (moodboard) with functional productivity tools.

---

## ✨ Features

- 🎭 **Dynamic User Profiles**: Manage your identity with a dedicated profile view.
- 📊 **Real-time Statistics**: Visualize your productivity at a glance (Moods, Goals, Events, and Notes counts).
- 🖼️ **Avatar Management**: Custom profile picture upload with automatic server-side cleanup of legacy files.
- 🛠 **Productivity Hub**: Manage your daily tasks, schedule, and events in a unified "Soft-UI" interface.
- 🎭 **Mood Tracking**: Log and visualize your emotional journey with a browsable history.
- 🎵 **Spotify Integration**: Control your music and see what's currently playing directly in the app.
- 💰 **Budget Management**: Track income and expenses with category-based pie charts and time filters.
- 🎨 **Role-Based Theming**: Automatic theme switching (Her, Him, Art) based on your database-assigned role.
- 🖥 **Native Experience**: Secured with custom Content Security Policies (CSP) for a safe desktop experience.

---

## 🛠 Tech Stack

- **Frontend**: React.js, TypeScript, Vite, Electron
- **Backend (API)**: Node.js (Express), MariaDB / MySQL
- **File Handling**: Multer (Image processing) & FS Promises (File system cleanup)
- **Security**: Bcrypt, Session Tokens, Strict CSP
- **i18n**: Custom JSON-based internationalization for themes and content.

---

## 🌐 Infrastructure and Deployment

This project is structured as a monorepo containing both the desktop frontend and the backend API server. All operations are managed via `make`.

### Quick Start (Makefile)

- `make up`: Starts the dev stack (MariaDB + API via Docker, building the image) and launches the Electron frontend in the foreground.
- `make serve`: Starts the stack alone (add `COMPOSE_FILE=docker-compose.prod.yml` on the server, as `deploy.yml` does).
- `make web`: Runs the frontend in the browser (no Electron, pure HMR).
- `make clean`: Stops and removes the containers.
- `make seed`: Initializes the database with structure and default data.

Two compose files remain (`docker-compose.yml` for dev, `docker-compose.prod.yml` for the server); the Makefile exposes a single set of targets and selects the file with `COMPOSE_FILE`.

### Backend Development

To recompile sources and recreate the backend container:

- `make backend`

### Container Management

- `make ps`: View container status
- `make logs`: View backend logs in real-time
- `make restart`: Restart the Node.js API process
- `make down`: Stop the infrastructure cleanly
- `make serve`: Start the infrastructure in the background (no frontend)

### Database Management

The database runs in isolation and stores persistent data in `./zatyshok-db-data`.

- `make db-shell`: Connect to MariaDB CLI (Root access)
- `make reset-db`: Complete database reset (Caution: deletes all data)

---

**2026 - [CoHaiSe](https://cohaise.dev) | All rights reserved**
