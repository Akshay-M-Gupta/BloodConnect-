# BloodConnect

![Status](https://img.shields.io/badge/Status-Source%20Incomplete-blue) ![MERN](https://img.shields.io/badge/Tech-MERN-informational) ![TypeScript](https://img.shields.io/badge/Tech-TypeScript-informational) ![MongoDB](https://img.shields.io/badge/Tech-MongoDB-informational)

[Repository](https://github.com/Akshay-M-Gupta/BloodConnect-) · [Issues](https://github.com/Akshay-M-Gupta/BloodConnect-/issues) · [Developer](https://github.com/Akshay-M-Gupta)
A MERN-stack blood donation platform project designed to help people connect blood donation needs with potential donors. The repository is configured as a TypeScript-based frontend and backend monorepo with Netlify deployment settings.

**Developer:** [Akshay](https://github.com/Akshay-M-Gupta)

> **Repository status:** The current default branch includes the root npm workspace configuration, dependency lockfile and Netlify settings. The `client/`, `server/` and `netlify/functions/` source directories are missing. The application is not runnable from the repository in its current state.

## Proposed user workflow

The following describes the intended purpose of a blood donation platform. The exact features and endpoints must be confirmed when the application source is restored.

```mermaid
flowchart TD
    A["Open BloodConnect"] --> B{"User goal"}
    B -->|Donate| C["Provide donor details"]
    B -->|Find help| D["Enter blood requirement"]
    C --> E["Review relevant requests"]
    D --> F["Find suitable contacts"]
    E --> G["Coordinate with verified blood services"]
    F --> G
```

BloodConnect is intended to help organize donation-related information and coordination. Real-world eligibility, compatibility and transfusion decisions must be handled by qualified blood services.

## Technology stack

The following dependencies are recorded in the committed workspace lockfile.

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite |
| UI | Tailwind CSS 4, Lucide React |
| Navigation | React Router |
| Backend | Node.js, Express 5, TypeScript, tsx |
| Database | MongoDB, Mongoose |
| Development and tests | Concurrently, Vitest, mongodb-memory-server |
| Deployment | Netlify Functions, serverless-http |

## Workspace structure

```text
BloodConnect-/
├── package.json       # Root scripts and workspace definitions
├── package-lock.json  # Locked frontend/backend dependencies
├── netlify.toml       # Build, functions, API redirects and SPA fallback
├── client/           # React app (source needed)
├── server/           # Express API (source needed)
└── netlify/functions/ # Serverless API adapter (source needed)
```

## Local development

Restore the missing workspace directories first. Use Node.js 22.12 or newer within the supported Node 22 series, as required by the recorded frontend tooling, and npm.

```bash
git clone https://github.com/Akshay-M-Gupta/BloodConnect-.git
cd BloodConnect-
npm ci
npm run dev
```

The root development script is configured to start the `server` and `client` workspaces together through Concurrently. The actual local ports will be documented after the workspace source is restored.

| Command | Configured purpose |
| --- | --- |
| `npm run dev` | Start both workspaces |
| `npm run build` | Build server and client |
| `npm start` | Start the server workspace |
| `npm test` | Run the server workspace tests |

Keep database credentials and other private configuration in ignored local environment files or hosting environment settings.

## Netlify deployment

The existing `netlify.toml` is configured as follows.

| Setting | Value |
| --- | --- |
| Build command | `npm run build` |
| Publish directory | `client/dist` |
| Functions directory | `netlify/functions` |
| Node version | 22 |
| API routing | `/api/*` to the API function |
| Frontend routing | SPA fallback to `/index.html` |

Once all source directories are restored, configure the required production environment variables privately and confirm the full build before importing the repository into Netlify. A live deployment has not been verified.

## Author

Akshay Gupta · [GitHub profile](https://github.com/Akshay-M-Gupta)

## Project goals

A blood donation management and donor coordination application concept using the MERN stack. The current repository contains workspace configuration rather than the application implementation.

## Roadmap

- Restore frontend and backend workspace source.
- Review data handling, authentication, privacy and validation before processing any real donor information.
- Verify tests and deployment before sharing a demo.

## Security notice

An environment file is tracked in the current repository. Do not commit credentials or private configuration. If any real credentials have been committed, rotate them and remove the sensitive values from repository history. Do not include secrets or donor information in public issues.

## Feedback

[Report an issue or suggest an improvement](https://github.com/Akshay-M-Gupta/BloodConnect-/issues). Describe the affected component or configuration, expected result and relevant reproduction details.
