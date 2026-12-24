# BrainTrain — AI-Powered Learning & Coding Platform

A full-stack educational platform built with **React, Vite, Tailwind CSS, Node.js, Express.js, MongoDB, OnlineCompiler.io (Free Plan)**, and **Google Gemini API**.

## Features
- **Authentication & Role-Based Access**: JWT-based registration/login with `bcryptjs` password hashing (`student`, `instructor`, `admin` roles).
- **Student Dashboard**: Tracks XP, study streak, completed learning modules, solved coding problems, and recent submissions.
- **Learning Modules**: Categorized interactive lessons (`Data Structures`, `Algorithms`) with code snippets and completion tracking (`+50 XP`).
- **Online Code Execution (`OnlineCompiler.io` Free Plan)**: Supports **Python 3 (`python-3.14`)**, **Java (`openjdk-25`)**, **C (`gcc-15`)**, and **C++ (`g++-15`)** with custom `stdin`, real stdout, compilation/runtime error reporting, execution time, and memory usage.
- **Google Gemini AI Learning Assistant**: Primary AI provider supporting `Coding Assistant`, `Explain Code`, `Generate Hint`, `Debug Error`, `Explain Concept`, and `Practice Questions` modes.
- **Security**: Backend-only API keys via environment variables, `.env.example`, Express rate limiting, Helmet headers, and input size/language validation.

## API Setup Instructions (Free Tiers)

### 1. OnlineCompiler.io API Key (Free Plan — No Credit Card)
- **Free Plan Limits**: Up to **100,000 runs/month**, **512 MB** memory limit, **30s** execution timeout, isolated containers without network access.
- Register at [https://onlinecompiler.io](https://onlinecompiler.io) and copy your API key from the dashboard.
- Set `ONLINECOMPILER_API_KEY` in `server/.env`.

### 2. Google Gemini API Key (Primary AI Provider)
- Create a free API key at Google AI Studio: [https://aistudio.google.com/apikey](https://aistudio.google.com/apikey).
- Set `GEMINI_API_KEY` in `server/.env` (`AI_PROVIDER=gemini`, `GEMINI_MODEL=gemini-2.0-flash`).

## Repository Structure
```text
braintrain/
├── .env.example
├── .gitignore
├── README.md
├── server/
│   ├── package.json
│   ├── src/
│   │   ├── app.js
│   │   ├── server.js
│   │   ├── seed.js
│   │   ├── config/db.js
│   │   ├── middleware/auth.js
│   │   ├── models/ (User.js, Module.js, Problem.js, Submission.js)
│   │   ├── routes/ (auth.js, modules.js, problems.js, submissions.js, ai.js)
│   │   └── services/ (codeExecutor.js, aiTutor.js)
│   └── tests/api.test.js
└── client/
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── App.jsx
        ├── context/AuthContext.jsx
        ├── services/api.js
        ├── components/Navbar.jsx
        └── pages/ (Login.jsx, Register.jsx, Dashboard.jsx, Modules.jsx, Practice.jsx)
```

## Setup & Running Locally
```bash
# 1. Configure environment
cp .env.example server/.env
# Add MONGODB_URI, JWT_SECRET, ONLINECOMPILER_API_KEY, and GEMINI_API_KEY

# 2. Backend setup, tests & seed
cd server
npm install
npm test
npm run seed
npm run dev

# 3. Frontend setup & build (in a second terminal)
cd client
npm install
npm run dev
```

## Deployment Configuration
- **Frontend (Vercel)**: Root directory `client`, build command `npm run build`, output directory `dist`. Set `VITE_API_URL` to your Render backend URL + `/api`.
- **Backend (Render)**: Root directory `server`, build command `npm install`, start command `npm start`. Set `MONGODB_URI`, `JWT_SECRET`, `CLIENT_ORIGIN`, `ONLINECOMPILER_API_KEY`, and `GEMINI_API_KEY` in Render Environment Variables.

## Known Limitations
- Live code execution requires `ONLINECOMPILER_API_KEY`, and live AI assistance requires `GEMINI_API_KEY` in `server/.env`. Without these keys, execution returns `Execution Unavailable` and the AI assistant returns an explicit unconfigured notice.
- Unit tests in `server/tests/api.test.js` use labelled `[Mock]` fetch stubs for isolated CI verification; live API verification requires valid keys in `server/.env`.
