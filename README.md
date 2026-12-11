# Event Ticket Booking System

A full-stack event ticket booking application built with React, Tailwind CSS, Node.js, Express, and MongoDB.

## Project structure

- `backend/` — Express API and backend tests.
- `frontend/` — React single-page application, styled with Tailwind CSS.

## Local setup

Requirements: Node.js 20.19 or newer, npm, and a MongoDB instance (local or hosted).

1. Install dependencies from the repository root:

   ```sh
   npm install
   ```

2. Copy `.env.example` to `.env`, then set `MONGODB_URI` to your MongoDB connection string and replace `JWT_SECRET` with a private random value of at least 32 characters.

3. Start the API in one terminal:

   ```sh
   npm run dev:backend
   ```

4. Start the frontend in another terminal:

   ```sh
   npm run dev:frontend
   ```

5. Run all tests:

   ```sh
   npm test
   ```

The API health check is available at `http://localhost:5000/api/health`. Registration and login are available at `POST /api/auth/register` and `POST /api/auth/login`. The frontend runs at the URL printed by Vite, normally `http://localhost:5173`.

## Configuration

Never commit `.env` or real credentials. Automated backend tests use a temporary MongoDB instance; the running application requires the configured MongoDB URI.

## My AI Usage

The Copilot SDK in VS Code was used to analyze the assessment requirements and prepare the initial project structure, test setup, and health-check test. The application does not include an AI-powered feature; its booking, authentication, and search behavior will use normal application logic. AI-generated setup and test changes are being verified by running the project checks.

Before submission, add your own reflection on how this assistance affected your workflow and include the complete, unedited conversation export(s) in the root `prompts/` directory, as required by the assessment.
