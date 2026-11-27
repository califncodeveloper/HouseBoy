# House Boy – Customer Navigation and Nested Screen Routing Fix Report

**Date:** 2026-11-25  
**Scope:** `apps/mobile` Customer Expo Router Navigation Architecture

---

## 1. Root Cause Analysis

1. **Flat `<Tabs>` Navigator Without a Parent `<Stack>` in `apps/mobile/app/(customer)/_layout.tsx`:**
   - `(customer)/_layout.tsx` previously rendered `<Tabs>` directly as the root navigator for the `(customer)` group, registering the 4 main tabs (`index`, `bookings`, `help`, `profile`) alongside all nested screens (`services`, `services/[id]`, `addresses`, `address-form`, `book`, `booking-detail`) using `options={{ href: null }}`.
   - Because `<Tabs>` uses a `TabRouter` rather than a `StackRouter`, navigating to nested screens switched active tab routes instead of pushing onto a stack. Default `TabRouter` `backBehavior` caused `router.back()` from nested screens to jump back to Customer Home (`index`) or fail to return to the previous nested screen (e.g., `address-form` → `addresses` or `services/[id]` → `services`).
   - Additionally, the custom `tabBar` on `<Tabs>` remained visible on nested screens instead of being scoped only to the four main tabs.

2. **Inline Form Toggle Instead of Route Navigation in `apps/mobile/app/(customer)/addresses.tsx`:**
   - The `+ Add` header button, empty-state `Add Address` button, and `AddressCard` `onEdit` handler toggled local `showAddForm` / `editingAddress` state instead of navigating to the dedicated `/(customer)/address-form` screen (with `{ id }` for Edit mode).

3. **Missing Direct-Reload Fallback on Nested Back Handlers:**
   - Nested screens called `router.back()` unconditionally, which has no history entry if a nested route is opened directly or after an app reload.

---

## 2. Files Changed

| File | Change |
| :--- | :--- |
| `apps/mobile/app/(customer)/_layout.tsx` | Converted to a `<Stack>` navigator wrapping `(tabs)` and all nested screens (`services`, `services/[id]`, `addresses`, `address-form`, `book`, `booking-detail`), preserving auth and `isCustomer` role protection. |
| `apps/mobile/app/(customer)/(tabs)/_layout.tsx` | Added `<Tabs>` navigator dedicated strictly to the 4 main bottom tabs (`index`, `bookings`, `help`, `profile`) with `CustomerBottomNavigation`. |
| `apps/mobile/app/(customer)/(tabs)/index.tsx` | Moved Home tab into `(tabs)` and updated relative `src/` imports. |
| `apps/mobile/app/(customer)/(tabs)/bookings.tsx` | Moved Bookings tab into `(tabs)` and updated relative `src/` imports. |
| `apps/mobile/app/(customer)/(tabs)/help.tsx` | Moved Help tab into `(tabs)` and updated relative `src/` imports. |
| `apps/mobile/app/(customer)/(tabs)/profile.tsx` | Moved Profile tab into `(tabs)` and updated relative `src/` imports. |
| `apps/mobile/app/(customer)/addresses.tsx` | Wired `+ Add`, empty-state `Add Address`, and `onEdit` to navigate to `/(customer)/address-form` (passing `id` on edit) and added safe back fallback. |
| `apps/mobile/app/(customer)/address-form.tsx` | Normalized `id` param (`string \| string[]`), added `key` on `AddressForm`, and added safe back fallback to `/(customer)/addresses`. |
| `apps/mobile/app/(customer)/services/[id].tsx` | Added safe back fallback (`router.canGoBack() ? router.back() : router.replace('/(customer)')`). |
| `apps/mobile/app/(customer)/services.tsx` | Added safe back fallback when leaving the service catalog. |
| `apps/mobile/app/(customer)/book.tsx` | Added safe back fallback when exiting booking configuration. |
| `apps/mobile/app/(customer)/booking-detail.tsx` | Added safe back fallback to `/(customer)/bookings`. |
| `apps/mobile/tests/customer.navigation.test.ts` | Added regression tests covering Stack+Tabs structure, all customer navigation flows, reload fallbacks, and auth protection. |

---

## 3. Updated Route Structure

Because `(tabs)` is a URL-transparent Expo Router group, all existing route paths remain intact:

```text
app/(customer)/
├── _layout.tsx                 # <Stack> + auth/customer-role guard
├── (tabs)/
│   ├── _layout.tsx             # <Tabs> with ONLY 4 bottom tabs
│   ├── index.tsx               # /(customer) (Home tab)
│   ├── bookings.tsx            # /(customer)/bookings (Bookings tab)
│   ├── help.tsx                # /(customer)/help (Help tab)
│   └── profile.tsx             # /(customer)/profile (Profile tab)
├── services.tsx                # /(customer)/services (Nested Stack screen)
├── services/
│   └── [id].tsx                # /(customer)/services/[id] (Nested Stack screen)
├── addresses.tsx               # /(customer)/addresses (Nested Stack screen)
├── address-form.tsx            # /(customer)/address-form (Nested Stack screen)
├── book.tsx                    # /(customer)/book (Nested Stack screen)
└── booking-detail.tsx          # /(customer)/booking-detail (Nested Stack screen)
```

---

## 4. Verification & Test Results

- **TypeScript (`pnpm --filter @house-boy/mobile typecheck`):** Passed with 0 errors.
- **ESLint (`EXPO_NO_TELEMETRY=1 pnpm --filter @house-boy/mobile lint`):** Passed with 0 errors (4 pre-existing warnings).
- **Jest (`pnpm --filter @house-boy/mobile test`):** Passed — 11/11 test suites, 112/112 tests passed (including 9 new tests in `tests/customer.navigation.test.ts`).
- **Android Expo Export (`EXPO_NO_TELEMETRY=1 pnpm --filter @house-boy/mobile exec expo export --platform android --output-dir .expo-export-check`):** Passed — bundled 1,654 modules into Android Hermes bundle (`entry-4a798a29560477c2cbb2e95ed0281a83.hbc`, 4.6 MB).
- **Physical Android / Screenshots:** Pending device connection / manual verification on physical Android hardware.
