# BrainTrain — AI-Powered Learning & Coding Platform

A full-stack educational platform built with **React, Vite, Tailwind CSS, Node.js, Express.js, MongoDB, Judge0 API**, and **AI Learning Assistance**.

## Features
- **Authentication & Role-Based Access**: JWT-based registration/login with `bcryptjs` password hashing (`student`, `instructor`, `admin` roles).
- **Student Dashboard**: Tracks XP, study streak, completed learning modules, solved coding problems, and recent submissions.
- **Learning Modules**: Categorized interactive lessons (`Data Structures`, `Algorithms`) with code snippets and completion tracking (`+50 XP`).
- **Coding Practice Environment & Judge0 Execution**: Multi-language editor (`Python`, `JavaScript`, `Java`, `C++`, `C`) with sample run and full test-suite submission via Judge0.
- **AI Learning Assistant**: Context-aware `Hint`, `Explain`, and `Review` modes powered by OpenAI or Gemini API (with honest offline checklist fallback when no API key is set).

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
│   │   └── services/ (judge0.js, aiTutor.js)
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

### 1. Configure Environment
Copy `.env.example` to `server/.env` and set your `MONGODB_URI`, `JWT_SECRET`, `JUDGE0_API_KEY`, and `OPENAI_API_KEY` or `GEMINI_API_KEY`.

### 2. Backend Setup, Seed & Tests
```bash
cd server
npm install
npm test
npm run seed
npm run dev
```

### 3. Frontend Setup & Build
```bash
cd client
npm install
npm run dev
# Or production build:
npm run build
```

## Known Limitations
- **External Services**: Live code execution requires a `JUDGE0_API_KEY` (or self-hosted Judge0 CE URL), and live AI responses require `OPENAI_API_KEY` or `GEMINI_API_KEY`. Without these keys, Judge0 returns `Execution Unavailable` and AI Tutor returns an explicit unconfigured notice.
- **Database**: Requires a running MongoDB instance (`MONGODB_URI`) for persistence and seeding.
