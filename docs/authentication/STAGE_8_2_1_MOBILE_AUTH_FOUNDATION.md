# Stage 8.2.1: Mobile Authentication Foundation Report

## 1. Overview & Objective

Stage 8.2.1 establishes the authentication foundation for the House Boy React Native / Expo mobile application, integrating it with the verified Firebase Authentication system and House Boy backend authentication API (`apps/api/src/modules/auth`).

This foundation ensures:
- Secure, persistent Firebase sessions using native AsyncStorage.
- Robust state management with Zustand without treating client state as the authorization source of truth.
- Automatic backend identity synchronization via `POST /api/v1/auth/sync` and `GET /api/v1/auth/me`.
- Dedicated Axios API client with automatic token retrieval, token refresh on HTTP 401, loop prevention, and token attachment.
- Graceful, complete logout with server-side token revocation and query cache purge.
- Multi-role support (`customer` and `worker`), verification status safeguards, and client privilege escalation prevention.
- Clean Expo Router navigation readiness for unauthenticated, customer, worker, and multi-role states.

---

## 2. Architecture & File Structure

```
apps/mobile/
├── app/
│   ├── _layout.tsx                     # Root layout with QueryClientProvider & auth listener
│   ├── index.tsx                       # Session & navigation readiness dashboard
│   ├── (auth)/
│   │   ├── _layout.tsx                 # Auth stack layout
│   │   └── index.tsx                   # Unauthenticated gateway placeholder
│   ├── (customer)/
│   │   ├── _layout.tsx                 # Customer stack layout
│   │   └── index.tsx                   # Customer area placeholder
│   └── (worker)/
│       ├── _layout.tsx                 # Worker stack layout
│       └── index.tsx                   # Worker area placeholder
├── src/
│   ├── hooks/
│   │   ├── useAuth.ts                  # High-level auth state, actions, and selectors hook
│   │   └── useAuthNavigation.ts        # Pure decision engine & hook for route access control
│   ├── services/
│   │   ├── apiClient.ts                # Axios client with bearer token & 401 retry interceptor
│   │   ├── auth.service.ts             # Backend sync, me, logout, & auth state listener
│   │   ├── firebase.ts                 # Persistent Firebase initialization (AsyncStorage)
│   │   └── queryClient.ts              # TanStack Query client cleared on logout
│   ├── store/
│   │   └── auth.store.ts               # Zustand store for user identity, roles, & statuses
│   └── types/
│       ├── auth.types.ts               # Type definitions, interfaces, and enums
│       └── firebase-auth.d.ts          # Module augmentation for React Native persistence
└── tests/
    ├── apiClient.test.ts               # Tests for token attachment, refresh, and 401 handling
    ├── auth.service.test.ts            # Tests for sync, deduplication, logout, and listener
    ├── auth.store.test.ts              # Tests for role loading, multi-role, and statuses
    ├── navigation.test.ts              # Tests for route decision engine
    └── mocks/
        ├── async-storage.ts            # AsyncStorage mock for Jest
        └── react-native.ts             # React Native mock for Jest
```

---

## 3. Firebase Session Persistence

### Strategy
Firebase Authentication is initialized using `initializeAuth` with `getReactNativePersistence(AsyncStorage)` on native platforms (iOS and Android), and `browserLocalPersistence` on Web.

### Key Implementation Details (`src/services/firebase.ts`)
- **Single App Initialization**: Uses `getApps().length === 0 ? initializeApp(firebaseConfig) : getApp()` to guarantee only one Firebase app instance is created.
- **Single Auth Initialization**: `getFirebaseAuthInstance()` wraps `initializeAuth` in a try/catch block, falling back to `getAuth(app)` if an instance already exists.
- **Session Restoration**: Authenticated sessions persist across application restarts. Firebase automatically refreshes the short-lived ID token under the hood.
- **Security Control**: Passwords, refresh tokens, and raw credentials are never stored in Zustand or local storage. Identity is established purely by Firebase SDK.

---

## 4. API Client & Token Handling

### Environment Configuration & Base URL Strategy
The mobile application communicates with the backend through `src/services/apiClient.ts` configured via `EXPO_PUBLIC_API_URL`.

| Environment | Recommended `EXPO_PUBLIC_API_URL` | Reason |
| :--- | :--- | :--- |
| **Android Emulator** | `http://10.0.2.2:4000/api/v1` | `10.0.2.2` routes to host machine's `127.0.0.1` loopback interface |
| **iOS Simulator** | `http://localhost:4000/api/v1` | iOS simulator shares localhost network with macOS host |
| **Physical Dev Device** | `http://<YOUR_LAN_IP>:4000/api/v1` | Mobile device and dev machine must be on the same local Wi-Fi |
| **Production** | `https://api.yourdomain.com/api/v1` | Secure HTTPS production API server |

### Request Interceptor
- Inspects `auth.currentUser`. If present, calls `auth.currentUser.getIdToken()`.
- Attaches `Authorization: Bearer <token>` to request headers.
- Supports `skipAuth: true` or `x-skip-auth: 'true'` to bypass token attachment for public requests.

### Response Interceptor (HTTP 401 Handling)
- If an API request returns `401 Unauthorized` and `!originalRequest._retry`:
  - Sets `originalRequest._retry = true` to prevent infinite loops.
  - Calls `auth.currentUser.getIdToken(true)` to force-refresh the Firebase ID token.
  - If a refreshed token is obtained, replaces the header and retries the original request.
  - If refresh fails, or retry returns 401 again, calls `useAuthStore.getState().clearSession()`.
- **Sensitive Data Safeguard**: Tokens, passwords, and sensitive response payloads are never logged.

---

## 5. Authentication State Management & Synchronization

### Store Design (`src/store/auth.store.ts`)
The Zustand store manages:
- `isInitialized`: Whether Firebase Auth has resolved its initial state.
- `isLoading`: Authentication operation in-flight indicator.
- `error`: Error messages from sync or backend failures.
- `firebaseUser`: Firebase user reference (`uid`, `email`, `displayName`, `photoURL`, `phoneNumber`, `emailVerified`).
- `userProfile`: Verified `SanitizedUserProfile` returned from House Boy MySQL backend.
- `roles`: Database-assigned roles (`customer`, `worker`, `admin`).
- `customerProfile`: Sanitized customer profile details.
- `workerProfile`: Sanitized worker profile details (verification status, ratings, jobs).
- `activeRole`: Currently selected active role context for dual-role users.

### Crucial Security Invariant
> **Zustand is NOT the authorization source of truth.**
> Firebase establishes identity; the House Boy MySQL backend establishes authorization and roles.
> The mobile client **never** assigns roles, status, or permissions locally. All role state is derived strictly from `userProfile.roles`.

### Synchronization Flow (`src/services/auth.service.ts`)
1. User logs in via Firebase or session is restored on startup.
2. `initAuthListener` receives `onAuthStateChanged`.
3. Calls `syncWithBackend(firebaseUser)`.
4. **Deduplication Safeguard**: In-flight sync promises are tracked in a Map by `uid`. Simultaneous auth triggers share a single network call.
5. Sends `POST /api/v1/auth/sync` with Firebase identity info.
6. Backend verifies token, resolves/creates MySQL record, and returns sanitized profile.
7. Profile and roles are loaded into the Zustand store.
8. Account status safeguards:
   - If status is `SUSPENDED`, sets error: *"Your account has been suspended. Please contact customer support."*
   - If status is `INACTIVE`, sets error: *"Your account is currently inactive. Please contact customer support."*

---

## 6. Logout Flow

### Sequence
1. **Backend Logout (`POST /api/v1/auth/logout`)**: Attempts server-side token revocation. If the backend fails or network is offline, the client continues local logout without blocking.
2. **Firebase SDK Sign Out (`signOut(auth)`)**: Clears Firebase session and persistent credentials.
3. **Zustand Store Purge (`clearSession()`)**: Clears `firebaseUser`, `userProfile`, `roles`, `customerProfile`, `workerProfile`, `activeRole`, and errors.
4. **TanStack Query Cache Invalidation (`queryClient.clear()`)**: Evicts all cached user queries from memory, preventing data leaks between sessions.

---

## 7. Role Handling & Multi-Role Support

The House Boy platform supports distinct roles:
- `customer`: Can book home services, view jobs, and manage addresses.
- `worker`: Can accept jobs, view schedules, and track service earnings.
- `admin`: Administrative portal role (mobile client does not permit admin escalation).

### Multi-Role (Customer + Worker)
- A single user record in MySQL can have both `customer` and `worker` roles simultaneously.
- When both roles exist:
  - `isMultiRole` is `true`.
  - Both domains are accessible.
  - User can toggle `activeRole` context via `setActiveRole(UserRole.CUSTOMER)` or `setActiveRole(UserRole.WORKER)`.
  - The store only permits switching to roles that exist in `roles`.

### Worker Verification State
- Worker status is governed by `workerProfile.verificationStatus` (`pending`, `approved`, `rejected`, `suspended`) and `workerProfile.isVerified`.
- **A pending worker is NEVER treated as an approved worker.**
- `isWorkerApproved` requires `verificationStatus === WorkerVerificationStatus.APPROVED && isVerified === true`.
- If `verificationStatus === 'pending'`, worker dashboard access is blocked, directing the user to `PENDING_WORKER` state.

### Missing Worker Onboarding Contract Note
> [!NOTE]
> Currently, the backend registration and `/sync` endpoint defaults new users to the `customer` role. Self-assignment of the `worker` or `admin` role from the client is explicitly rejected by backend schema validation (`syncAuthSchema`).
> To allow legitimate users to onboard as service workers, a dedicated worker onboarding API (e.g. `POST /api/v1/workers/apply` or `POST /api/v1/workers/onboard` with background check details, identity documents, and skills) is required in future backend stages. The mobile client does not invent a client-side workaround.

---

## 8. Expo Router Navigation Integration

### Decision Engine (`src/hooks/useAuthNavigation.ts`)
The pure function `computeAuthNavigation()` maps auth state to navigation targets:
- `INITIALIZING`: App startup or sync in-flight.
- `UNAUTHENTICATED`: No active session -> Route to `/(auth)`.
- `ACCOUNT_SUSPENDED`: Suspended account -> Show suspension notice.
- `ACCOUNT_INACTIVE`: Inactive account -> Show inactive notice.
- `PENDING_WORKER`: Worker awaiting verification -> Show pending status screen.
- `CUSTOMER_DASHBOARD`: Customer role -> Route to `/(customer)`.
- `WORKER_DASHBOARD`: Approved worker role -> Route to `/(worker)`.
- `MULTI_ROLE_DASHBOARD`: Dual-role -> Allow switching between `/(customer)` and `/(worker)`.

### Screen Readiness
- `apps/mobile/app/_layout.tsx`: Configured with `QueryClientProvider` and `initAuthListener`.
- `apps/mobile/app/index.tsx`: Interactive session inspector displaying verified user details, role badges, active role switchers, logout button, and navigation test triggers.
- Route placeholders added: `app/(auth)/index.tsx`, `app/(customer)/index.tsx`, and `app/(worker)/index.tsx`.

---

## 9. Test Coverage & Verification

### Mobile Unit Test Suite (`apps/mobile/tests/`)
All 4 test suites and 28 test cases passed:
- `auth.store.test.ts`:
  - Initial state unauthenticated.
  - Role loading strictly from backend profile.
  - Customer and Worker multi-role support and context switching.
  - Rejection of unassigned role switching.
  - Pending worker verification protection (`isWorkerApproved === false`).
  - Account suspended and inactive handling.
  - Session clearing on `clearSession()`.
- `apiClient.test.ts`:
  - `Bearer <token>` attachment on authenticated requests.
  - Handling missing token when unauthenticated.
  - `skipAuth` flag handling.
  - Single-attempt token refresh via `getIdToken(true)` on HTTP 401.
  - Session clearing and infinite retry loop prevention on failed refresh.
- `auth.service.test.ts`:
  - Firebase initialization stability.
  - Successful backend synchronization with sanitized profile storage.
  - Concurrent in-flight sync request deduplication.
  - Backend synchronization failure and error propagation.
  - Suspended account error flagging.
  - Profile retrieval via `GET /api/v1/auth/me`.
  - Complete logout flow with backend notification, Firebase sign out, store clearance, and query cache clearing.
  - Logout network failure resilience.
  - Firebase `initAuthListener` session restoration and sign-out handling.
- `navigation.test.ts`:
  - Route target resolution across all 8 navigation states and permission matrix.

### Full Monorepo Verification Matrix

| Suite | Target | Result | Details |
| :--- | :--- | :--- | :--- |
| **Mobile Tests** | `@house-boy/mobile` | **PASS** | 4 suites, 28 tests passing |
| **Mobile Typecheck** | `@house-boy/mobile` | **PASS** | `tsc --noEmit` exited 0 |
| **Mobile Lint** | `@house-boy/mobile` | **PASS** | `expo lint` exited 0 with 0 errors |
| **Mobile Export** | `@house-boy/mobile` | **PASS** | `expo export` bundled Web (947 modules), iOS (1607 modules), Android (1598 modules) |
| **API Tests** | `@house-boy/api` | **PASS** | 8 suites, 73 tests passing |
| **Admin Typecheck** | `@house-boy/admin` | **PASS** | `tsc --noEmit` exited 0 |
| **Admin Build** | `@house-boy/admin` | **PASS** | Vite production build generated in `dist` |

---

## 10. Summary & Ready for Review

Stage 8.2.1 is complete. The mobile authentication foundation is fully verified, type-safe, tested, and integrated with both Firebase Authentication and the House Boy backend API without modifying MySQL schema, violating security boundaries, or creating client-side privilege escalation.
