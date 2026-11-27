# House Boy

A modern home-services booking platform connecting customers with verified workers and service providers, managed via a centralized administration portal.

---

## Architecture Overview

House Boy is organized as a high-performance **pnpm monorepo** structured as follows:

```
HouseBoy/
├── apps/
│   ├── mobile/             # React Native (Expo SDK + Expo Router + NativeWind)
│   ├── admin/              # React Admin Dashboard (Vite + Tailwind CSS)
│   └── api/                # Node.js + Express API (Prisma ORM + MySQL 8.0)
├── packages/
│   ├── shared/             # Shared TypeScript types, Zod schemas, constants, API DTOs
│   ├── tsconfig/           # Base TypeScript configurations
│   └── eslint-config/      # Shared ESLint configurations
├── .gitignore              # Repository-wide ignore rules
├── .npmrc                  # pnpm workspace and hoisted linker configuration
├── package.json            # Monorepo root scripts & configurations
├── pnpm-workspace.yaml     # pnpm workspace definition
└── README.md
```

---

## Technology Stack

- **Mobile Application**: React Native, Expo, Expo Router, TypeScript, NativeWind, Zustand, TanStack Query
- **Admin Dashboard**: React, Vite, TypeScript, Tailwind CSS, Zustand, TanStack Query
- **Backend API**: Node.js, Express.js, TypeScript
- **Database & ORM**: MySQL 8.0, Prisma ORM, MySQL Workbench
- **Authentication**: Firebase Authentication (Client) & Firebase Admin SDK (Token verification)
- **Package Manager**: pnpm (Workspaces)

---

## Directory Structure Guide

- **`apps/mobile`**: Cross-platform application supporting Customer and Worker user roles with file-based routing.
- **`apps/admin`**: Web management dashboard for operations, booking oversight, user management, and service configurations.
- **`apps/api`**: RESTful API service handling database operations, authentication validation, and business workflows.
- **`packages/shared`**: Shared DTOs, Zod validation schemas, business constants, and domain types used across API, Mobile, and Admin.
- **`packages/tsconfig`**: Shared TypeScript configuration bases (`base.json`, `react.json`, `node.json`).
- **`packages/eslint-config`**: Shared linting configurations to enforce unified code quality across the entire codebase.

---

## Development Workflow

*Dependencies and package configurations will be initialized incrementally in subsequent phases.*
