# Event Ticket Booking System

A full-stack event ticket booking application built with React, Tailwind CSS, Node.js, Express, and MongoDB.

## Project structure

- `backend/` — Express API and backend tests.
- `frontend/` — React single-page application, styled with Tailwind CSS.

## Local setup

Requirements: Node.js 20 or newer and npm. MongoDB will be required when database-backed features are introduced.

1. Install dependencies from the repository root:

   ```sh
   npm install
   ```

2. Start the API in one terminal:

   ```sh
   npm run dev:backend
   ```

3. Start the frontend in another terminal:

   ```sh
   npm run dev:frontend
   ```

4. Run all tests:

   ```sh
   npm test
   ```

The API health check is available at `http://localhost:5000/api/health`. The frontend runs at the URL printed by Vite, normally `http://localhost:5173`.

## Configuration

Copy `.env.example` to `.env` before configuring the database-backed API. Never commit `.env` or real credentials. MongoDB integration will be enabled in a later implementation stage.

## My AI Usage

The Copilot SDK in VS Code was used to analyze the assessment requirements and prepare the initial project structure, test setup, and health-check test. The application does not include an AI-powered feature; its booking, authentication, and search behavior will use normal application logic. AI-generated setup and test changes are being verified by running the project checks.

Before submission, add your own reflection on how this assistance affected your workflow and include the complete, unedited conversation export(s) in the root `prompts/` directory, as required by the assessment.
