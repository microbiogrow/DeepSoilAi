# Gemini Context Document

This document provides context for the Gemini AI assistant to understand the DeepSoilAI Desktop project.

## Project Overview

DeepSoilAI Desktop is a cross-platform desktop application built with Electron. Its primary purpose is to facilitate soil sample analysis by interfacing with a microscope camera, capturing images and videos, and using AI for organism detection. The application is designed for scientific and research use.

## Tech Stack

- **Core Framework:** Electron
- **Frontend:** React, TypeScript, Vite
- **Styling:** Tailwind CSS
- **Backend (Main Process):** Node.js, TypeScript
- **Database:** SQLite (using `better-sqlite3`)
- **Native Modules:** A custom C++ Node.js addon (`toupcam-addon`) is used for native camera integration.
- **Testing:** Jest
- **Linting & Formatting:** ESLint & Prettier

## Architectural Overview

The application follows a standard Electron architecture with a main process and a renderer process.

- **`src/main`**: Contains the backend logic for the application. This includes services for handling the camera (`camera.ts`), database (`database.ts`), file system (`filesystem.ts`), and video encoding. It runs in a Node.js environment.
- **`src/renderer`**: Contains the frontend user interface, built with React and TypeScript. It includes all UI components, pages, and styles. This code runs in a browser-like environment.
- **`native/toupcam-addon`**: This directory holds the source code for the C++ native addon responsible for communicating with the Toupcam microscope hardware. It is compiled using `node-gyp`.
- **`sdk/`**: Contains the Toupcam SDK required by the native addon.
- **Build Process**: Vite is used to bundle the renderer code, while `tsc` compiles the main process code. `electron-builder` is used to package the final application for macOS, Windows, and Linux.

## Important Commands

- **`npm run dev`**: Starts the application in development mode with hot reloading for the renderer process.
- **`npm run build`**: Compiles the main and renderer code into the `dist/` directory.
- **`npm run build:mac` / `build:win`**: Packages the application for the specified OS.
- **`npm test`**: Executes the test suite using Jest.
- **`npm run lint`**: Lints the `src` directory for code quality and style issues.
- **`npm run format`**: Formats all relevant files using Prettier.

## Coding Conventions

- **Language**: The project uses TypeScript with strict mode enabled.
- **Style**: Code style is enforced by ESLint and Prettier. Please adhere to the existing style.
- **Imports**: Use path aliases for cleaner imports (e.g., `@/components/*` instead of relative paths).
- **Asynchronous Operations**: Use `async/await` for all asynchronous operations, especially in the main process.
- **State Management**: React context is used for simple state management.