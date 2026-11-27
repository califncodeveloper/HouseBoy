# House Boy — Stage 8.3: Customer App Home & Dashboard Foundation Report

**Document Version:** 1.0.0  
**Date:** November 24, 2026  
**Status:** COMPLETE & VERIFIED  
**Repository Location:** `apps/mobile/`  
**Target Module:** Customer Home Screen & Dashboard Foundation  
**Brand:** House Boy – Your Home, Our Care.

---

## 1. Executive Summary

Stage 8.3 establishes the complete customer home screen and bottom tab navigation foundation for the House Boy React Native Expo mobile application. Building directly on the verified Stage 8.2 authentication architecture, this stage introduces a production-ready, API-aligned client architecture that connects seamlessly to TanStack Query and the authenticated API client.

All user interfaces strictly conform to the official House Boy Brand Guidelines (`assets/brand/BRAND_GUIDELINES.md`), utilizing approved brand logos, primary color palette, and typography. The system guarantees that no fake database records, fake prices, or fabricated reviews are displayed, providing robust loading skeletons, resilient empty states, and comprehensive error handling with retry capabilities.

---

## 2. Design System & Brand Asset Adherence

### 2.1 Brand Identity & Colors

| Token Name | HEX Code | Component & Screen Role |
|---|---|---|
| **Primary Royal Blue** | `#1746A2` | Active tab indicators, primary buttons, price tags, category highlights |
| **Accent Orange** | `#FF8A24` | Notification dot badges, status tags, accent buttons |
| **Charcoal** | `#182230` | Headings, greeting typography, service titles |
| **White** | `#FFFFFF` | Card surfaces, search input container, bottom navigation bar |
| **Background** | `#F8F9FA` | Main screen background, scroll view surface |
| **Border Neutral** | `#E1E5EA` | Card borders, input container borders, section dividers |
| **Success** | `#10B981` | Account status badge, booking confirmation tags |
| **Warning** | `#F59E0B` | Warning badges, pending state indicators |
| **Error** | `#EF4444` | Error alert borders, sign out button borders, error text |

### 2.2 Typography Specification

- **Headings:** Plus Jakarta Sans (`Plus Jakarta Sans, -apple-system, Roboto, sans-serif`), weights 600 (SemiBold) and 700 (Bold).
- **Body & Captions:** Inter (`Inter, -apple-system, Roboto, sans-serif`), weights 400 (Regular) and 500 (Medium).
- Standardized native font fallbacks defined in `apps/mobile/src/theme/typography.ts`.

### 2.3 Brand Asset Integration

- `HBLogo`: Master horizontal brand lockup (`assets/images/house-boy-horizontal.png`) integrated into `CustomerHeader` with native aspect ratio preservation.
- Full safe-area spacing and touch targets complying with mobile accessibility guidelines (minimum 44x44 pt).

---

## 3. Screen and Component Structure

### 3.1 Reusable Component Kit (`apps/mobile/src/components/`)

1. **`CustomerHeader` (`CustomerHeader.tsx`)**:
   - Master House Boy horizontal logo.
   - Personalized greeting using authenticated user's first name (`userProfile.fullName`) with fallback to "there" when null.
   - Notification icon non-functional placeholder with accent dot.
   - Profile shortcut avatar button (navigates to `/(customer)/profile`).
   - Integrated `LocationSelector` component.

2. **`LocationSelector` (`LocationSelector.tsx`)**:
   - Displays selected address label and summary when available.
   - Clear empty state when no address exists ("Select Location • Add address to check availability").
   - Action to manage or add an address (navigates to `/(customer)/addresses`).
   - No GPS permissions requested in this stage.

3. **`ServiceSearchBar` (`ServiceSearchBar.tsx`)**:
   - Search icon and placeholder: *"What service do you need?"*.
   - Clear input action (`✕`) when query is present.
   - Search-ready focused state with brand border highlight.
   - Submits query to service search listing route.

4. **`HomeSectionHeader` (`HomeSectionHeader.tsx`)**:
   - Reusable header for home sections with title and subtitle.
   - Optional contextual action button ("See All", "View All").

5. **`ServiceCategoryCard` (`ServiceCategoryCard.tsx`)**:
   - Reusable card rendering category name, icon (or fallback), and service count.
   - Pressable feedback with accessibility roles.

6. **`ServiceCategorySection` (`ServiceCategorySection.tsx`)**:
   - Uses `HomeSectionHeader` ("Explore Categories").
   - TanStack Query data binding (`useServiceCategoriesQuery`).
   - Horizontal scrolling list with smooth touch interaction.
   - Built-in loading skeletons, empty state, and error state with retry.
   - Navigates to `/(customer)/services?category=[slug]`.

7. **`PopularServiceCard` (`PopularServiceCard.tsx`)**:
   - Ready for real catalog data: displays service name, duration, price formatted in INR, and category badge.
   - No fake reviews, fake ratings, or fake worker availability.

8. **`PopularServicesSection` (`PopularServicesSection.tsx`)**:
   - Uses `HomeSectionHeader` ("Popular Services").
   - TanStack Query data binding (`usePopularServicesQuery`).
   - Loading skeletons, empty state, and error state with retry.

9. **`UpcomingBookingsSection` (`UpcomingBookingsSection.tsx`)**:
   - Uses `HomeSectionHeader` ("Upcoming Bookings" with "View All" shortcut).
   - TanStack Query data binding (`useUpcomingBookingsQuery`).
   - Empty state for customers without appointments with "Book a Service" CTA.

10. **`CustomerBottomNavigation` (`CustomerBottomNavigation.tsx`)**:
    - Four customer-specific tabs:
      1. **Home** (`/(customer)`)
      2. **Bookings** (`/(customer)/bookings`)
      3. **Help** (`/(customer)/help`)
      4. **Profile** (`/(customer)/profile`)
    - Custom tab bar implementation plugged into Expo Router `<Tabs>`.
    - Active indicator dot and brand color highlights.
    - Full accessibility attributes (`accessibilityRole="tab"`, `accessibilityState={{ selected }}`).

11. **`LoadingSkeleton` (`LoadingSkeleton.tsx`)**:
    - Animated pulsing placeholder supporting `rect`, `circle`, and `text` variants.

12. **`EmptyState` (`EmptyState.tsx`)**:
    - Semantic empty illustration, headline, descriptive guidance, and optional CTA button.

13. **`ErrorState` (`ErrorState.tsx`)**:
    - Error indicator, user-friendly failure message, and retry button triggering TanStack Query refetch.

---

### 3.2 Screens Implemented (`apps/mobile/app/(customer)/`)

1. **`index.tsx` (Customer Home Screen)**:
   - Full assembly of `CustomerHeader`, `LocationSelector`, `ServiceSearchBar`, `ServiceCategorySection`, `PopularServicesSection`, and `UpcomingBookingsSection`.
   - Native `RefreshControl` tied to TanStack Query cache invalidation.
   - Keyboard-safe scrolling with safe area edge protection.

2. **`bookings.tsx` (Bookings Tab)**:
   - Header with appointment status count.
   - Clear placeholder state explaining booking management is scheduled for Stage 8.4.
   - CTA to browse services.

3. **`help.tsx` (Help Tab)**:
   - Customer support contact card (Email and Toll-free care desk details).
   - Frequently Asked Questions regarding vetting, billing, and cancellations.

4. **`profile.tsx` (Profile Tab)**:
   - Authenticated user profile card showing full name, email, phone, and account status.
   - Preferred language preference indicator.
   - Saved address shortcut to `/(customer)/addresses`.
   - Sign Out button calling existing `useAuth().logout()` with confirmation prompt.

5. **`services.tsx` (Service / Category Listing Placeholder)**:
   - Category / search query parameter awareness (`params.category`, `params.q`).
   - Back navigation to customer home.
   - Explanatory notice regarding service catalogue verification pipeline.

6. **`addresses.tsx` (Address Management Placeholder)**:
   - Delivery address list (when available) or clear empty state.
   - Explanatory notice regarding location services and upcoming manual address entry.

---

## 4. Navigation and Route Protection

- **Root Guard (`apps/mobile/app/index.tsx`)**:
  - Automatically redirects authenticated customer accounts to `/(customer)`.
  - Unauthenticated users remain redirected to `/(auth)`.
- **Customer Layout Guard (`apps/mobile/app/(customer)/_layout.tsx`)**:
  - Embedded `useEffect` listening to `useAuth()` state.
  - Automatically evicts unauthenticated users back to `/(auth)`.
  - Restricts access to users holding the `CUSTOMER` role.
  - Hides non-tab screens (`services`, `addresses`) from bottom navigation via `options={{ href: null }}` while preserving stack navigation.
- **Session Revocation**:
  - Inherited 401 interceptor in `apiClient.ts` clears session and redirects to authentication automatically.

---

## 5. API Integration and State Management

- **HTTP Client**: Reuses singleton `apiClient` (`apps/mobile/src/services/apiClient.ts`) with Firebase ID token bearer interceptor.
- **Server State**: Managed via TanStack Query client (`apps/mobile/src/services/queryClient.ts`) with automatic query caching, background refetching, and retry policies.
- **Client State**: Zustand `useAuthStore` governs authenticated user profile, roles, and session tokens.
- **Graceful Fallback**:
  - Unmounted backend module routes returning HTTP 404 resolve to empty arrays `[]`, triggering authentic empty states.
  - Network and 500 server errors throw, triggering `ErrorState` components with functional retry buttons.

---

## 6. Missing API Dependencies

The following backend endpoints are documented as dependencies for subsequent development stages:

| Endpoint | Method | Expected Stage | Description | Current Fallback Behavior |
|---|---|---|---|---|
| `/api/v1/services/categories` | `GET` | Stage 8.4 / 9.x | Retrieve active service categories | Returns `[]` on 404, displays "Service Catalog Launching Soon" empty state |
| `/api/v1/services/popular` | `GET` | Stage 8.4 / 9.x | Retrieve popular verified services | Returns `[]` on 404, displays "No Popular Services Yet" empty state |
| `/api/v1/bookings/upcoming` | `GET` | Stage 8.4 | Retrieve authenticated customer's upcoming bookings | Returns `[]` on 404, displays "No Upcoming Bookings" empty state |
| `/api/v1/customers/addresses` | `GET` | Stage 8.4 | Retrieve customer delivery addresses | Returns `[]` on 404, displays "No Saved Addresses" empty state |

No fake database records or mock data fixtures were committed to bypass missing endpoints.

---

## 7. Verification and Test Results

### 7.1 TypeScript Typecheck

Command: `pnpm --filter @house-boy/mobile typecheck`
```
$ tsc --noEmit
Exit Code: 0 (No type errors)
```

### 7.2 ESLint

Command: `pnpm --filter @house-boy/mobile lint`
```
$ expo lint
1 warning (in pre-existing apiClient.ts import, 0 errors)
Exit Code: 0
```

### 7.3 Jest Unit and Integration Tests

Command: `pnpm --filter @house-boy/mobile test`
```
PASS tests/customer.home.test.ts
PASS tests/navigation.test.ts
PASS tests/auth.service.test.ts
PASS tests/auth.ui.test.ts
PASS tests/apiClient.test.ts
PASS tests/auth.store.test.ts

Test Suites: 6 passed, 6 total
Tests:       62 passed, 62 total
Snapshots:   0 total
Time:        6.432 s
Exit Code: 0
```

---

## 8. Files Created and Modified

### 8.1 Files Created

1. `apps/mobile/src/types/customer.types.ts`
2. `apps/mobile/src/services/catalog.service.ts`
3. `apps/mobile/src/hooks/useCustomerQueries.ts`
4. `apps/mobile/src/components/LoadingSkeleton.tsx`
5. `apps/mobile/src/components/EmptyState.tsx`
6. `apps/mobile/src/components/ErrorState.tsx`
7. `apps/mobile/src/components/HomeSectionHeader.tsx`
8. `apps/mobile/src/components/LocationSelector.tsx`
9. `apps/mobile/src/components/ServiceSearchBar.tsx`
10. `apps/mobile/src/components/CustomerHeader.tsx`
11. `apps/mobile/src/components/CustomerBottomNavigation.tsx`
12. `apps/mobile/src/components/ServiceCategoryCard.tsx`
13. `apps/mobile/src/components/ServiceCategorySection.tsx`
14. `apps/mobile/src/components/PopularServiceCard.tsx`
15. `apps/mobile/src/components/PopularServicesSection.tsx`
16. `apps/mobile/src/components/UpcomingBookingsSection.tsx`
17. `apps/mobile/app/(customer)/bookings.tsx`
18. `apps/mobile/app/(customer)/help.tsx`
19. `apps/mobile/app/(customer)/profile.tsx`
20. `apps/mobile/app/(customer)/services.tsx`
21. `apps/mobile/app/(customer)/addresses.tsx`
22. `apps/mobile/tests/customer.home.test.ts`
23. `docs/mobile/STAGE_8_3_CUSTOMER_HOME_REPORT.md`

### 8.2 Files Modified

1. `apps/mobile/src/components/index.ts` (Exported all Stage 8.3 reusable components)
2. `apps/mobile/app/(customer)/_layout.tsx` (Tabs navigation with custom customer tab bar and route protection)
3. `apps/mobile/app/(customer)/index.tsx` (Assembled complete Customer Home Screen)
4. `apps/mobile/.expo/types/router.d.ts` (Added customer sub-routes for static type safety)
5. `apps/mobile/tests/mocks/react-native.ts` (Added Animated, RefreshControl, and Alert test mocks)
6. `apps/mobile/package.json` (Updated test script with `--runInBand` for stability)

---

## 9. Known Issues and Limitations

1. **Service Catalogue & Booking Endpoints**: Backend business routes (`/services/categories`, `/services/popular`, `/bookings/upcoming`) are module placeholders in `apps/api`. UI cleanly handles 404s via empty states.
2. **Device Location Permissions**: Intentionally bypassed per Stage 8.3 specification. Location selector shows static customer addresses or an empty state.
3. **Push Notifications**: Non-functional placeholder icon in header; full notification service will be integrated in a later stage.
4. **Physical Device Verification**: Not claimed. Testing performed via automated Jest test runner and TypeScript compiler verification.

---

## 10. Follow-up Points for Later Stages

The following action items are explicitly tracked for subsequent stages:

1. **Backend Endpoints Implementation**: Implement missing backend endpoints (`/services/categories`, `/services/popular`, `/bookings/upcoming`, and customer address routes in `apps/api`) before expecting live service categories, popular services, upcoming bookings, and customer addresses to populate the UI.
2. **Multi-Role Active Switching**: Ensure multi-role users retain the existing active-role switching behavior across navigation and profile management.
3. **Physical Android Device Verification**: Verify bottom navigation gestures, layout responsiveness, and pull-to-refresh behavior on a physical Android device.
4. **Notification Icon Placeholder**: Maintain the notification bell icon as a visual placeholder until full push and in-app notification infrastructure is implemented.

---

## 11. Completion Status

Stage 8.3 is **COMPLETE** and verified against all stated requirements. The codebase is ready for review.
