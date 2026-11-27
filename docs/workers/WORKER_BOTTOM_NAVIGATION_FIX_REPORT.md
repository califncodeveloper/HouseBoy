# House Boy – Worker Bottom Navigation Behavior Fix Report

**Date:** 2026-11-27  
**Project Root:** `E:\HouseBoy`  
**Status:** Completed & Fully Verified  

---

## 1. Executive Summary

In the Worker mobile experience of House Boy, tapping items in the bottom navigation previously did not switch tabs in an authentic tab-bar manner. Instead, navigation behaved like pushing or replacing whole screens on a navigation stack. This introduced screen transitions, header flashing, unmounting/remounting of screens, and duplicate stack entries.

We conducted a complete architectural audit of `apps/mobile/app/(worker)/` and resolved the issue by migrating the Worker interface to a standard, persistent Expo Router `Tabs` layout (`apps/mobile/app/(worker)/(tabs)/_layout.tsx`) housed inside a root Worker `Stack` (`apps/mobile/app/(worker)/_layout.tsx`). All 5 primary Worker tabs are now persistently rendered and managed by Expo Router's tab controller, while nested stack screens (`booking-detail.tsx`, `onboarding.tsx`) are preserved in the outer Stack.

---

## 2. Root Cause Analysis

Before our changes:

1. **Missing Expo Router `<Tabs>` Layout:**  
   `apps/mobile/app/(worker)/_layout.tsx` was configured as a flat `<Stack>` layout containing `index`, `offers`, `jobs`, `availability`, `profile`, `booking-detail`, and `onboarding`. There was no `<Tabs>` container for the Worker interface.

2. **Per-Screen Re-instantiation of Bottom Navigation:**  
   Each individual worker screen (`index.tsx`, `offers.tsx`, `jobs.tsx`, `profile.tsx`) was importing and rendering its own local instance of `<WorkerBottomNavigation>` at the bottom of its view hierarchy.

3. **Stack Navigation Simulating Tabs:**  
   When a user tapped a tab in `<WorkerBottomNavigation>`, the component fired a callback that triggered `router.replace(tab.route)` or `router.push(tab.route)`. Because these routes were registered as sibling screens in a `<Stack>`, Expo Router pushed or replaced stack routes with native slide/fade screen transitions rather than switching tabs within a persistent layout.

4. **Missing Tab in Navigation Bar:**  
   The `WORKER_TABS` array in `WorkerBottomNavigation.tsx` only included 4 tabs (Dashboard, Offers, Jobs, Profile). Availability management—a critical daily operational task for workers—was missing from the bottom bar, forcing workers to navigate via nested links.

---

## 3. Architecture Comparison: Before vs. After

### Before (Flat Stack with Duplicate Navigation Instances)

```
app/(worker)/
├── _layout.tsx                     <-- <Stack> (all screens as stack routes)
├── index.tsx                       <-- Local <WorkerBottomNavigation> -> router.replace()
├── offers.tsx                      <-- Local <WorkerBottomNavigation> -> router.replace()
├── jobs.tsx                        <-- Local <WorkerBottomNavigation> -> router.replace()
├── availability.tsx                <-- No bottom navigation
├── profile.tsx                     <-- Local <WorkerBottomNavigation> -> router.replace()
├── booking-detail.tsx              <-- Nested stack screen
└── onboarding.tsx                  <-- Nested stack screen
```

### After (Nested Stack + Dedicated Persistent Tabs Layout)

```
app/(worker)/
├── _layout.tsx                     <-- Root <Stack>
│   ├── (tabs)/                     <-- Sub-route group for tabs
│   │   ├── _layout.tsx             <-- Persistent Expo Router <Tabs> layout
│   │   │                               (renders <WorkerBottomNavigation> via tabBar prop)
│   │   ├── index.tsx               <-- Tab 1: Dashboard (route: /(worker)/(tabs))
│   │   ├── offers.tsx              <-- Tab 2: Offers    (route: /(worker)/(tabs)/offers)
│   │   ├── jobs.tsx                <-- Tab 3: My Jobs   (route: /(worker)/(tabs)/jobs)
│   │   ├── availability.tsx        <-- Tab 4: Schedule  (route: /(worker)/(tabs)/availability)
│   │   └── profile.tsx             <-- Tab 5: Profile   (route: /(worker)/(tabs)/profile)
│   ├── booking-detail.tsx          <-- Nested Stack Route (opens on top of tabs)
│   └── onboarding.tsx              <-- Nested Stack Route (verification / documents)
```

---

## 4. Exact Fix Implementation

### 4.1 Update `WorkerBottomNavigation.tsx`
- File: `apps/mobile/src/components/WorkerBottomNavigation.tsx`
- Extended `WorkerTabKey` to include `'availability'`:
  ```typescript
  export type WorkerTabKey = 'dashboard' | 'offers' | 'jobs' | 'availability' | 'profile';
  ```
- Added the 5th tab to `WORKER_TABS` with appropriate icon (`📅`) and route `/(worker)/(tabs)/availability`.
- Updated all routes to point to the new `(tabs)` group:
  - Dashboard: `/(worker)/(tabs)`
  - Offers: `/(worker)/(tabs)/offers`
  - Jobs: `/(worker)/(tabs)/jobs`
  - Availability: `/(worker)/(tabs)/availability`
  - Profile: `/(worker)/(tabs)/profile`

### 4.2 Created Worker Tabs Layout
- File: `apps/mobile/app/(worker)/(tabs)/_layout.tsx`
- Implemented `<Tabs>` layout with custom `tabBar` wrapping `<WorkerBottomNavigation>`.
- Configured tab switching to delegate directly to `props.navigation.navigate()` with fallback to `router.navigate()`. This prevents stack recreation and transitions tabs instantly without animations (`animation: 'none'`).
- Preserved Android safe area and bottom navigation bar insets.

### 4.3 Refactored Worker Stack Layout
- File: `apps/mobile/app/(worker)/_layout.tsx`
- Cleaned up root stack layout to contain:
  ```tsx
  <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
    <Stack.Screen name="(tabs)" options={{ headerShown: false, animation: 'none' }} />
    <Stack.Screen name="booking-detail" options={{ headerShown: false }} />
    <Stack.Screen name="onboarding" options={{ headerShown: false }} />
  </Stack>
  ```
- Preserved existing authentication and role authorization guards (`canAccessWorkerRoutes`).

### 4.4 Cleaned Up Screen Components
- Moved all 5 tab screens into `apps/mobile/app/(worker)/(tabs)/`:
  - `index.tsx`, `offers.tsx`, `jobs.tsx`, `availability.tsx`, `profile.tsx`
- Removed redundant local `<WorkerBottomNavigation>` components from each screen.
- Updated all relative imports to reflect the new directory depth (`../../../src/...`).
- Updated in-screen navigation calls:
  - Cross-tab transitions (e.g. "Manage Schedule", "View Offers", "View Jobs") now use `router.navigate('/(worker)/(tabs)/...')`.
  - Nested stack transitions (e.g. `booking-detail?id=...`) continue using `router.push('/(worker)/booking-detail?id=...')`.

### 4.5 Updated Global Role-Routing Calls
- Updated typed route references across the app to use `'/(worker)/(tabs)'`:
  - `apps/mobile/app/index.tsx` (Root redirect router)
  - `apps/mobile/app/(auth)/index.tsx`
  - `apps/mobile/app/(auth)/login.tsx`
  - `apps/mobile/app/(auth)/register.tsx`
  - `apps/mobile/app/(customer)/(tabs)/profile.tsx` (Customer-to-Worker mode switcher)
  - `apps/mobile/app/(worker)/booking-detail.tsx`

---

## 5. Verification & Testing

### 5.1 Unit & Navigation Test Suite
Added dedicated test suite in `apps/mobile/tests/worker.navigation.test.ts` and updated `apps/mobile/tests/worker.dashboard.test.ts`.

Test results:
- **`worker.navigation.test.ts`:**
  - ✅ Verifies Worker Stack architecture renders `(tabs)` and nested screens.
  - ✅ Verifies unauthenticated / unauthorized users are redirected to `/(auth)`.
  - ✅ Verifies Worker Tabs layout configures all 5 primary tabs.
  - ✅ Verifies `WORKER_TABS` contains Dashboard, Offers, My Jobs, Availability, Profile.
  - ✅ Verifies tab bar delegates navigation via `navigation.navigate()` without stack recreation.
- **Overall Mobile Test Suite:**
  - `pnpm --filter mobile test`: **21 test suites passed, 181/181 tests passed**.

### 5.2 TypeScript Verification
- `pnpm --filter mobile run typecheck`: **Clean pass (0 errors)**.
- `pnpm --filter shared run build`: **Clean pass (0 errors)**.

### 5.3 ESLint Check
- `pnpm --filter mobile run lint`: **0 errors**.

### 5.4 Android Expo Export Bundler Verification
- `pnpm --filter mobile exec expo export --platform android --no-bytecode`
- Result: **Metro bundler compiled all 1,695 modules and generated `_expo/static/js/android/entry-*.js` (3.2MB) with 0 route conflicts and 0 bundle errors.**

---

## 6. Preserved Invariants & Non-Regressions

1. **Role Management & Dual-Role Switching:** Switching between Customer Mode (`/(customer)/(tabs)`) and Worker Mode (`/(worker)/(tabs)`) remains completely functional and preserves state in Zustand auth store.
2. **Worker Authorization Gates:** Unapproved workers are still prevented from accessing active job execution while retaining access to onboarding and profile.
3. **Hardware Back Button Behavior:** On Android, pressing back from a nested screen (e.g. `booking-detail`) navigates back to the originating tab; switching between tabs does not accumulate redundant history cycles.
4. **Zero Prisma Schema Alterations:** No database changes or migrations were made.
