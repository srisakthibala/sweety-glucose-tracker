# Sweety – Blood Glucose Tracker

A full-stack web application for tracking blood glucose readings with authentication, validation, and reporting features.

## Technology Stack

- **Frontend**: React + Vite + TypeScript
- **Styling**: Tailwind CSS (custom pink/lavender theme)
- **Backend**: Node.js + Express + TypeScript
- **Database**: PostgreSQL
- **ORM**: Prisma
- **Authentication**: JWT with bcrypt password hashing
- **Validation**: Zod
- **Testing**: Jest + Supertest (backend)

## Features

### Authentication
- User registration (name, email, password)
- Secure login with JWT tokens
- Password hashing with bcrypt (12 rounds)
- Protected routes and middleware
- User data isolation (users only access their own readings)

### Blood Glucose Readings
- CRUD operations for readings
- Four time slots: Morning (fasting), After breakfast, After lunch, After dinner
- Validation:
  - Value required, whole number 40-600 mg/dl
  - One reading per slot per day per user
  - Maximum 4 readings per day
  - No future dates
- Filter by date, sort by date/value/createdAt
- Pagination support

### Reports
- **Daily Report**: Highest, lowest, average (1 decimal), count, readings list for selected date
- **Month-to-Date Report**: Stats from 1st of month through selected date
- **Previous Month Report**: Stats for entire previous calendar month
- Proper empty state handling
- Timezone-safe date handling (UTC for DB queries, local timezone for date comparisons)

### Frontend UI
- Clean, responsive healthcare dashboard
- Soft pink/lavender accents on white background
- Sidebar navigation (desktop) + bottom nav (mobile)
- Loading, error, and empty states
- Confirmation modals for deletions
- Interactive charts (Recharts) for daily trends

## Prerequisites

- Node.js 18+
- PostgreSQL 14+
- pnpm (or npm/yarn)

## Installation

### 1. Clone and Install Dependencies

```bash
# Backend
cd backend
pnpm install

# Frontend
cd ../frontend
pnpm install
```

### 2. PostgreSQL Setup

Start PostgreSQL using Docker Compose:

```bash
cd ..
docker-compose up -d
```

Or use your own PostgreSQL instance and update the `DATABASE_URL` in `.env`.

### 3. Environment Setup

Copy the example environment file and configure:

```bash
cd backend
cp .env.example .env
```

Edit `.env` with your settings:
```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/sweety?schema=public"
JWT_SECRET="your-super-secret-jwt-key-change-in-production"
JWT_EXPIRES_IN="7d"
PORT=3000
NODE_ENV="development"
FRONTEND_URL="http://localhost:5173"
```

### 4. Database Migration

```bash
cd backend
pnpm prisma:generate
pnpm prisma:migrate
```

### 5. Seed Demo Data

```bash
cd backend
pnpm seed
```

This creates:
- Demo user: `demo@sweety.app` / `demo123`
- Sample readings across multiple dates covering all slots

## Running the Application

### Start Backend (Terminal 1)
```bash
cd backend
pnpm dev
```
Server runs at http://localhost:3000

### Start Frontend (Terminal 2)
```bash
cd frontend
pnpm dev
```
App runs at http://localhost:5173 (proxies API to backend)

## Testing

### Backend Tests
```bash
cd backend
pnpm test
```

Runs **42 tests** covering:
- Authentication (registration, login, token validation)
- Reading CRUD and validation (8 validation rules)
- User data isolation
- All three report types with edge cases (aggregation, deleted readings, date boundaries)

### Frontend Tests
**Not implemented.** The frontend has Vitest and React Testing Library configured as dev dependencies, but no test files exist.

```bash
cd frontend
pnpm test
```
*Will run but finds no tests.*

## Deployment

### Production Deployment (Vercel + Render + Neon)

This application is configured for deployment to:
- **Frontend**: Vercel
- **Backend**: Render
- **Database**: Neon PostgreSQL

#### 1. Create Neon PostgreSQL Database
1. Go to [Neon Console](https://console.neon.tech)
2. Create a new project
3. Copy the connection string (looks like `postgresql://user:pass@ep-xxx.us-east-1.aws.neon.tech/dbname?sslmode=require`)
4. **Important**: Add `?sslmode=require` if not present

#### 2. Deploy Backend to Render
1. Fork/clone this repository to your GitHub
2. In Render Dashboard, create a new **Web Service**
3. Connect your GitHub repository
4. Configure:
   - **Root Directory**: `backend`
   - **Build Command**: `pnpm install && pnpm prisma:generate && pnpm build`
   - **Start Command**: `pnpm start`
   - **Environment Variables** (add in Render dashboard, **not** in repo):
     ```
     DATABASE_URL=<your-neon-connection-string>
     JWT_SECRET=<generate-secure-random-string-32-chars-min>
     JWT_EXPIRES_IN=7d
     NODE_ENV=production
     FRONTEND_URL=https://<your-vercel-app>.vercel.app
     PORT=10000
     HOST=0.0.0.0
     ```
5. Deploy the service
6. After first deploy, run migrations:
   - In Render shell: `pnpm prisma:migrate:deploy`
   - (Optional) Seed demo data: `FORCE_SEED=true pnpm seed:prod`

#### 3. Deploy Frontend to Vercel
1. In Vercel Dashboard, create a new project from your GitHub repository
2. Configure:
   - **Framework Preset**: Vite
   - **Root Directory**: `frontend`
   - **Build Command**: `pnpm install && pnpm build`
   - **Output Directory**: `dist`
   - **Environment Variables** (add in Vercel dashboard):
     ```
     VITE_API_URL=https://<your-render-service>.onrender.com/api
     ```
3. Deploy

#### 4. Configure CORS
After both deployments are live:
1. Copy your Vercel frontend URL (e.g., `https://sweety-glucose.vercel.app`)
2. In Render backend environment variables, update `FRONTEND_URL` to this exact URL
3. Redeploy backend

#### 5. Verify Deployment
- Test registration, login, readings CRUD, and reports
- Check browser network tab for API calls to correct backend URL
- Verify CORS headers allow your Vercel domain

### Local Development with Production-like Setup

To test production build locally:

```bash
# Backend
cd backend
pnpm build
pnpm start

# Frontend (in another terminal)
cd frontend
cp .env.example .env
# Edit .env: VITE_API_URL=http://localhost:3000/api
pnpm build
pnpm preview
```

### Production Seeding Safety

The seed script is **production-safe by default**:
- Demo user creation requires `FORCE_SEED=true` environment variable in production
- Uses `upsert` - won't overwrite existing users or readings
- Run explicitly: `FORCE_SEED=true pnpm seed:prod`

### Environment Variables Reference

#### Backend (Required in Production)
| Variable | Description | Example |
|----------|-------------|---------|
| `DATABASE_URL` | Neon PostgreSQL connection string | `postgresql://user:pass@ep-xxx.neon.tech/db?sslmode=require` |
| `JWT_SECRET` | Secure random string (32+ chars) | Generate with: `openssl rand -base64 32` |
| `JWT_EXPIRES_IN` | Token expiration | `7d` |
| `NODE_ENV` | Environment | `production` |
| `FRONTEND_URL` | Exact Vercel URL | `https://my-app.vercel.app` |
| `PORT` | Render assigns this | `10000` |
| `HOST` | Bind address | `0.0.0.0` |

#### Frontend (Required in Production)
| Variable | Description | Example |
|----------|-------------|---------|
| `VITE_API_URL` | Backend API base URL | `https://my-api.onrender.com/api` |

#### Local Development (Optional)
| Variable | Description | Default |
|----------|-------------|---------|
| `VITE_API_URL` | Frontend API base | `/api` (uses Vite proxy) |
| `FRONTEND_URL` | Backend CORS origin | `http://localhost:5173` |

## Demo Credentials

| Email | Password |
|-------|----------|
| demo@sweety.app | demo123 |

## API Overview

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/login` | Login user |
| GET | `/api/auth/me` | Get current user profile |

### Readings
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/readings` | List readings (with filters, pagination, sorting) |
| GET | `/api/readings/:id` | Get single reading |
| POST | `/api/readings` | Create reading |
| PUT | `/api/readings/:id` | Update reading |
| DELETE | `/api/readings/:id` | Delete reading |

### Reports
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/reports/daily?date=YYYY-MM-DD` | Daily report |
| GET | `/api/reports/month-to-date?date=YYYY-MM-DD` | Month-to-date report |
| GET | `/api/reports/previous-month?date=YYYY-MM-DD` | Previous month report |

### Query Parameters (Readings)
- `date=YYYY-MM-DD` - Filter by date
- `sortBy=date|createdAt|value` - Sort field
- `sortOrder=asc|desc` - Sort direction
- `page=1` - Page number
- `limit=50` - Items per page (max 100)

## Validation Messages

| Condition | Message |
|-----------|---------|
| Missing value | "Please enter a glucose value." |
| Value < 40 or > 600 | "Value must be between 40 and 600 mg/dl." |
| Duplicate slot | "You already have a [slot] reading for this date." |
| 4 readings limit | "You can add only 4 readings per day." |
| Future date | "Date cannot be in the future." |

## Assumptions

1. **Date Handling**: Database queries use UTC midnight (`parseDateUTC`) for date boundaries. Future-date validation uses the server's local timezone via YYYY-MM-DD string comparison (`getTodayString` / `format(new Date(), 'yyyy-MM-dd')`). The database stores dates as `DATE` type (no timezone).
2. **Slots**: Fixed four slots per day; no custom slots.
3. **Single User per Account**: No multi-user/shared accounts.
4. **No Real-time Updates**: Polling or manual refresh for data updates.
5. **Demo Data**: Seeded data uses 2025 dates for consistent report testing.

## Limitations

1. **No Password Reset**: Forgot/reset password flow not implemented.
2. **No Email Verification**: Registration doesn't verify email ownership.
3. **No Export**: Reports cannot be exported to PDF/CSV.
4. **No Chart Customization**: Daily chart shows line chart only.
5. **Single Timezone**: All users share server's local timezone for date validation.
6. **No Offline Support**: Requires network connectivity.
7. **Basic Error Handling**: Generic error messages in production mode.

## Improvements with More Time

### High Priority
- [ ] Password reset via email
- [ ] Email verification on registration
- [ ] CSV/PDF export for reports
- [ ] Unit tests for frontend components
- [ ] E2E tests with Playwright/Cypress
- [ ] Docker Compose for full stack (backend + frontend + DB)

### Medium Priority
- [ ] Glucose trend charts for month/week views
- [ ] Target range indicators (color coding)
- [ ] Reminders/notifications for reading times
- [ ] Data import from CSV/glucometer devices
- [ ] Doctor/clinician sharing links
- [ ] PWA support for mobile installation

### Low Priority
- [ ] Dark mode toggle
- [ ] Multiple unit support (mmol/L)
- [ ] Notes/tags per reading
- [ ] Insulin/medication tracking
- [ ] Multi-language support
- [ ] Advanced analytics (HbA1c estimation)

## Project Structure

```
sweety/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma      # Database schema
│   │   ├── seed.ts            # Demo data seeding
│   │   └── migrations/        # Migration history
│   ├── src/
│   │   ├── index.ts           # Express app entry
│   │   ├── middleware/        # Auth, validation, error handling
│   │   ├── routes/            # API routes (auth, readings, reports)
│   │   ├── utils/             # Prisma client singleton
│   │   ├── validators/        # Zod schemas
│   │   └── __tests__/         # Jest + Supertest tests
│   ├── .env.example
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── src/
│   │   ├── components/        # Reusable UI components
│   │   ├── context/           # React context (Auth)
│   │   ├── pages/             # Page components
│   │   ├── services/          # API client (axios)
│   │   ├── types/             # TypeScript types
│   │   ├── App.tsx            # Routing + providers
│   │   └── main.tsx           # Entry point
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.js
│   └── vite.config.ts
├── docker-compose.yml         # PostgreSQL only
└── README.md
```

## License

MIT License - feel free to use for learning or as a starter project.