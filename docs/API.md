# EduLibrary Cloud — Backend REST API & Local Setup Guide

## Architecture Overview

- **Runtime**: Node.js + Express.js + TypeScript (`server.ts`, `backend/`)
- **Database**: MongoDB Atlas via Mongoose (`backend/models/`)
- **Authentication**: JWT (`Authorization: Bearer <token>`) + `bcryptjs` password hashing
- **Authorization (RBAC)**: `SUPER_ADMIN`, `TENANT_ADMIN`, `STUDENT`
- **Multi-Tenant Isolation**: For `TENANT_ADMIN` and `STUDENT`, `tenantId` is extracted exclusively from the verified JWT payload (`req.auth.tenantId`). Any `tenantId` sent by the client in request body, query params, or URL params is ignored.

---

## Manual Configuration Required Before Running Live Database APIs

1. Create a free cluster in **MongoDB Atlas** and whitelist your IP address under *Network Access*.
2. Create a database user and copy the SRV connection string (`mongodb+srv://...`).
3. Copy `.env.example` to `.env` and fill in:
   - `MONGODB_URI` — your MongoDB Atlas SRV connection string
   - `JWT_SECRET` — generate via `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
   - Optional for seeding: `SEED_SUPER_ADMIN_EMAIL` and `SEED_SUPER_ADMIN_PASSWORD`

---

## Local Installation & Run Commands

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env
# Edit .env with your MONGODB_URI and JWT_SECRET

# 3. (Optional) Seed initial colleges, books, events, and Super Admin account
npm run seed

# 4. Run full-stack development server (Express API + Vite React frontend on port 3000)
npm run dev

# 5. Build for production & run
npm run build
npm start
```

> **Note:** If you do not run `npm run seed`, the first time you open `/login` with MongoDB connected you can create the initial `SUPER_ADMIN` account via the one-time setup endpoint `POST /api/auth/bootstrap-super-admin` (which automatically locks once created).

---

## REST API Reference (`/api`)

All database-backed routes return `503 Service Unavailable` (`DB_NOT_CONNECTED`) when `MONGODB_URI` is not configured.

### Health
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Returns API status, MongoDB Atlas connection status, and JWT config status. |

### Authentication & Profile
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/auth/bootstrap-status` | Public | Indicates whether an initial `SUPER_ADMIN` needs to be created. |
| `POST` | `/api/auth/bootstrap-super-admin` | Public (one-time) | Creates the first `SUPER_ADMIN` if none exists; locks permanently afterward. |
| `POST` | `/api/auth/register` | Public | Registers a `STUDENT` or `TENANT_ADMIN` under an active college (`tenantId`). |
| `POST` | `/api/auth/login` | Public | Verifies bcrypt password and issues signed JWT `{ userId, role, tenantId, email }`. |
| `GET` | `/api/auth/me` | Authenticated | Returns the authenticated user's profile and institution. |
| `PATCH` | `/api/auth/profile` | Authenticated | Updates profile details and notification preferences. |
| `PATCH` | `/api/auth/password` | Authenticated | Verifies current password and saves new bcrypt password hash. |

### Tenants (Colleges)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/tenants/public` | Public | Minimal list of active colleges for the registration dropdown. |
| `GET` | `/api/tenants` | `SUPER_ADMIN` | Lists all colleges with student count, book count, and storage usage. |
| `POST` | `/api/tenants` | `SUPER_ADMIN` | Registers a new college tenant. |
| `PATCH` | `/api/tenants/:id/status` | `SUPER_ADMIN` | Updates tenant status (`Active`, `Trial`, `Suspended`). |

### Users
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/users` | `SUPER_ADMIN`, `TENANT_ADMIN` | Lists users. `TENANT_ADMIN` is strictly isolated to `req.auth.tenantId`. |
| `POST` | `/api/users` | `SUPER_ADMIN`, `TENANT_ADMIN` | Creates a user (tenant-scoped for `TENANT_ADMIN`; cannot create `SUPER_ADMIN`). |
| `PATCH` | `/api/users/:id/status` | `SUPER_ADMIN`, `TENANT_ADMIN` | Updates user status (`Active`, `Inactive`, `Pending`) within tenant scope. |
| `DELETE` | `/api/users/:id` | `SUPER_ADMIN`, `TENANT_ADMIN` | Deletes a user within tenant scope (cannot delete self). |

### E-Books (Catalog CRUD & Search)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/books` | Authenticated | Search & filter (`?search=&department=&availability=&sortBy=title|popular|recent`). Strictly scoped to JWT `tenantId` for `STUDENT` and `TENANT_ADMIN`. |
| `GET` | `/api/books/:id` | Authenticated | Returns full book metadata if it belongs to the user's tenant (or any for `SUPER_ADMIN`). |
| `POST` | `/api/books` | `SUPER_ADMIN`, `TENANT_ADMIN` | Creates a catalog entry. `TENANT_ADMIN` writes strictly to JWT `tenantId`. |
| `PATCH` | `/api/books/:id` | `SUPER_ADMIN`, `TENANT_ADMIN` | Updates book fields within tenant scope (`tenantId` cannot be spoofed). |
| `DELETE` | `/api/books/:id` | `SUPER_ADMIN`, `TENANT_ADMIN` | Deletes a book within tenant scope. |

### Bookmarks
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/bookmarks` | Authenticated | Lists bookmarks belonging to the signed-in user. |
| `POST` | `/api/bookmarks` | Authenticated | Creates or updates a bookmark (verifies book belongs to user's tenant). |
| `PATCH` | `/api/bookmarks/:id` | Authenticated | Updates saved page number and personal study note. |
| `DELETE` | `/api/bookmarks/:id` | Authenticated | Deletes a bookmark by bookmark ID or `bookId`. |

### Reading History & Event Tracking
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/reading/history` | Authenticated | Lists the signed-in user's reading progress records (`?status=In Progress|Completed`). |
| `POST` | `/api/reading/history` | Authenticated | Updates page progress, reading minutes, and logs a `ReadingEvent`. |
| `DELETE` | `/api/reading/history` | Authenticated | Clears the signed-in user's reading history. |
| `POST` | `/api/reading/events` | Authenticated | Tracks granular reading events (`OPEN_BOOK`, `PAGE_TURN`, `COMPLETE_BOOK`, `BOOKMARK_ADDED`). |

### Institutional Events & Announcements
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/events` | Authenticated | Lists events for the user's college plus platform-wide notices. |
| `POST` | `/api/events` | `SUPER_ADMIN`, `TENANT_ADMIN` | Publishes a college event or platform-wide notice. |
| `POST` | `/api/events/:id/rsvp` | Authenticated | Toggles the signed-in user's RSVP / Interested state. |

### Analytics
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/analytics/dashboard` | Authenticated | Returns role-scoped MongoDB aggregations for `SUPER_ADMIN`, `TENANT_ADMIN`, or `STUDENT`. |
