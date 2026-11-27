# House Boy – Stage 8.5.1: Customer Service Details & Address Management Report

**Date:** 2026-11-25  
**Stage:** 8.5.1  
**Status:** Completed & Verified  

---

## 1. Executive Summary

Stage 8.5.1 delivers the Customer Service Details screen and full-lifecycle Customer Address Management module for the House Boy mobile application and Express/Prisma backend. 

Key implementations:
1. **Dedicated Service Details Screen (`app/(customer)/services/[id].tsx` and `ServiceDetailsScreen`)**: Direct deep link and route navigation for service details from Home, Categories, Popular Services, and Catalogue Search. Displays full scope of work, duration thresholds, pricing model, approved pricing, and an explicit **Rate Pending** state that completely disallows proceeding to paid booking when rates are unapproved or missing.
2. **Customer Address Management**: Complete address CRUD with default address management (`GET`, `POST`, `GET :id`, `PATCH :id`, `DELETE :id`, `PATCH :id/default`). Displays all supported Prisma `CustomerAddress` fields, enforces Indian 6-digit PIN code format (`/^[1-9][0-9]{5}$/`), guarantees single default address uniqueness via transactional atomic resets, and enforces strict tenant isolation against cross-customer unauthorized access.
3. **Database Integrity**: Preserved existing MySQL data and Prisma schema without running forbidden `prisma db push` or unapproved migrations.

---

## 2. Screens & Mobile Components Implemented

### 2.1 ServiceDetailsScreen & Route
- **File / Route**: `apps/mobile/app/(customer)/services/[id].tsx` and `apps/mobile/src/components/ServiceDetailsScreen.tsx`
- **Capabilities**:
  - Accessible directly via Expo Router path `/(customer)/services/:id` or `/:slug`.
  - Accessible via selection from Customer Home, Service Categories, Popular Services, and Service Search.
  - Displays: Service name, Category badge, Full description, Service scope & included work, Estimated duration, Minimum duration, Pricing model (`fixed` / `hourly` / `unit_based`), and Current approved pricing.
  - **Pricing Unavailable Handling**: When pricing has not been approved or is null (`Rate pending`), displays a prominent amber warning card explaining rate review status and renders a disabled booking action (`Booking Unavailable`), preventing customers from creating unpriced bookings.
  - Handles Loading Skeleton, Network Error with Retry, and Empty / Not Found states cleanly.

### 2.2 CustomerAddressesScreen
- **File / Route**: `apps/mobile/app/(customer)/addresses.tsx`
- **Capabilities**:
  - Displays saved service locations with label icons (🏠 Home, 🏢 Work, 📍 Other), recipient details, house/flat info, street/area, landmark, city, state, postal code, and `DEFAULT` badge.
  - Inline add and edit modes via `AddressForm`.
  - Actions for Setting Default, Editing, and Deleting (with confirmation alert).
  - Select mode (`?select=true`) for returning selected address to booking flow.
  - Pull-to-refresh with animated indicator.

### 2.3 AddressFormScreen & AddressForm Component
- **Files**: `apps/mobile/app/(customer)/address-form.tsx` and `apps/mobile/src/components/AddressForm.tsx`
- **Capabilities**:
  - Quick preset label chips (`Home`, `Work`, `Other`).
  - Inputs: Recipient Name, Recipient Phone (phone-pad), House / Flat No. & Building (Address Line 1), Street / Area (Address Line 2), Landmark, City, State, and 6-digit PIN Code (number-pad, max 6).
  - Checkbox toggle for "Set as default service address".
  - Sequential keyboard focus chaining (`returnKeyType="next"`, refs, and `onSubmitEditing`).
  - Real-time client-side validation with `HBAlert` error banners.

### 2.4 AddressCard Component
- **File**: `apps/mobile/src/components/AddressCard.tsx`
- **Capabilities**:
  - Displays all Prisma `CustomerAddress` fields cleanly formatted in card layout.
  - Supports selectable state with radio button indicator.
  - Action buttons: "Set as Default", "Edit", and "Delete".

### 2.5 AddressSelector Component
- **File**: `apps/mobile/src/components/AddressSelector.tsx`
- **Capabilities**:
  - Modular selector component for choosing between saved addresses or triggering `+ Add New`.
  - Used in scheduling/checkout workflows.

---

## 3. Backend APIs

All address endpoints are mounted under `/api/v1/customers/addresses` with strict `requireAuth`, `requireActiveUser`, and `requireRole(Role.customer)` middleware. The customer profile ID is strictly resolved from the authenticated MySQL user session (`req.dbUser`), completely rejecting client-provided customer ID injection.

| Method | Endpoint | Description | Validation / Constraints |
|---|---|---|---|
| `GET` | `/api/v1/customers/addresses` | List customer's saved addresses | Authenticated customer, excludes soft-deleted records (`deletedAt: null`), sorted default first. |
| `POST` | `/api/v1/customers/addresses` | Create a new address | Zod `createCustomerAddressSchema` (required fields, Indian PIN code regex `/^[1-9][0-9]{5}$/`). Transactionally sets default if first address or `isDefault: true`. |
| `GET` | `/api/v1/customers/addresses/:id` | Get single address detail | UUID validation. Strict customer profile ownership check; returns `404 ADDRESS_NOT_FOUND` on cross-customer access. |
| `PATCH` | `/api/v1/customers/addresses/:id` | Update address fields | Partial schema validation. Ownership check; transactional reset of other defaults if `isDefault: true`. |
| `DELETE` | `/api/v1/customers/addresses/:id` | Soft-delete address | Sets `deletedAt = now()`, unsets default. If deleted address was default, transactionally promotes next active address. |
| `PATCH` | `/api/v1/customers/addresses/:id/default` | Set address as default | Dedicated atomic endpoint. Transactionally sets `isDefault: false` on all other addresses and `isDefault: true` on target address. |

---

## 4. Files Created & Modified

### Packages (`packages/shared`):
- `packages/shared/src/schemas/address.schema.ts`: Added `INDIAN_PIN_CODE_REGEX = /^[1-9][0-9]{5}$/` and updated postal code validation.
- `packages/shared/dist/*`: Rebuilt shared distribution packages.

### Backend (`apps/api`):
- `apps/api/src/modules/customers/customers.service.ts`: Added `getCustomerAddressById` and `setDefaultCustomerAddress` with transactional default safety.
- `apps/api/src/modules/customers/customers.controller.ts`: Added `getAddressHandler` and `setDefaultAddressHandler`.
- `apps/api/src/modules/customers/index.ts`: Registered routes `GET /addresses/:id` and `PATCH /addresses/:id/default`.
- `apps/api/tests/integration/addresses.test.ts`: Added 18 integration tests covering auth, CRUD, validation, default uniqueness, and cross-customer isolation.
- `apps/api/tests/integration/customer-addresses.test.ts`: Fixed test setup mocks (`firebaseService.isConfigured` and `prisma.user.findFirst`).

### Mobile (`apps/mobile`):
- `apps/mobile/app/(customer)/services/[id].tsx`: Dedicated Expo Router service details screen.
- `apps/mobile/app/(customer)/addresses.tsx`: Upgraded to full Address Management screen with card listing, edit, delete, and default selection.
- `apps/mobile/app/(customer)/address-form.tsx`: Dedicated standalone address form screen.
- `apps/mobile/app/(customer)/_layout.tsx`: Registered hidden tab routes for `services/[id]` and `address-form`.
- `apps/mobile/src/components/ServiceDetailsScreen.tsx`: Complete service details component with scope, specifications, pricing, and rate-pending banners.
- `apps/mobile/src/components/AddressCard.tsx`: Address card component displaying all schema fields and actions.
- `apps/mobile/src/components/AddressForm.tsx`: Address form component with input chaining, presets, and PIN validation.
- `apps/mobile/src/components/AddressSelector.tsx`: Address selection component for checkout/booking.
- `apps/mobile/src/components/index.ts`: Exported new components.
- `apps/mobile/src/services/booking.service.ts`: Added address API client functions (`fetchCustomerAddressById`, `updateCustomerAddress`, `deleteCustomerAddress`, `setDefaultCustomerAddress`).
- `apps/mobile/src/hooks/useCustomerQueries.ts`: Added hooks `useCustomerAddressDetailQuery`, `useUpdateAddressMutation`, and `useDeleteAddressMutation`.
- `apps/mobile/tests/customer.address-and-service.test.ts`: Added 18 unit and integration tests covering address services, components, PIN validation, and service detail states.

---

## 5. Database Safety & Integrity Checks

- **Prisma Schema**: Unmodified (`schema.prisma` intact).
- **Prisma DB Push**: Never executed.
- **Database Migrations**: No migrations created.
- **Data Protection**: Soft deletes preserve customer booking referential integrity via `deletedAt` timestamps.
- **Transactional Safety**: Default address switching always executes within `prisma.$transaction` ensuring that at most one default address exists per customer at any given time.

---

## 6. Verification & Test Results

### 6.1 Backend Tests (`@house-boy/api`)
```
PASS tests/integration/customer-addresses.test.ts (15 tests)
PASS tests/integration/addresses.test.ts (18 tests)
PASS tests/integration/admin-worker-bookings.test.ts (8 tests)
PASS tests/integration/admin-services.test.ts (19 tests)
PASS tests/integration/services.test.ts (21 tests)
PASS tests/integration/bookings.test.ts (15 tests)
PASS tests/integration/auth.test.ts (24 tests)
PASS tests/integration/roles-auth.test.ts (7 tests)
PASS tests/integration/error.test.ts (5 tests)
PASS tests/integration/health.test.ts (3 tests)
PASS tests/unit/seed.test.ts (12 tests)
PASS tests/unit/locking.test.ts (14 tests)
PASS tests/unit/admin-services-schemas.test.ts (8 tests)
PASS tests/unit/bookings-lifecycle.test.ts (4 tests)
PASS tests/unit/env.test.ts (3 tests)
PASS tests/unit/validate-catalogue.test.ts (7 tests)
PASS tests/unit/provision-admin.test.ts (7 tests)

Test Suites: 17 passed, 17 total
Tests:       194 passed, 194 total
Snapshots:   0 total
Time:        6.705 s
```

### 6.2 Mobile Tests (`@house-boy/mobile`)
```
PASS tests/customer.address-and-service.test.ts (18 tests)
PASS tests/navigation.test.ts (8 tests)
PASS tests/customer.home.test.ts (21 tests)
PASS tests/booking.workflow.test.ts (6 tests)
PASS tests/worker.booking.test.ts (5 tests)
PASS tests/apiClient.test.ts (5 tests)
PASS tests/auth.service.test.ts (9 tests)
PASS tests/auth.ui.test.ts (11 tests)
PASS tests/auth.focus.test.ts (7 tests)
PASS tests/auth.store.test.ts (6 tests)

Test Suites: 10 passed, 10 total
Tests:       103 passed, 103 total
Snapshots:   0 total
Time:        4.192 s
```

### 6.3 TypeScript Validation
- `@house-boy/shared`: `tsc --noEmit` -> 0 errors.
- `@house-boy/api`: `tsc --noEmit` -> 0 errors.
- `@house-boy/admin`: `tsc --noEmit` -> 0 errors.
- `@house-boy/mobile`: `tsc --noEmit` -> 0 errors.

### 6.4 ESLint
- `@house-boy/admin`: 0 errors.
- `@house-boy/mobile`: 0 errors.

### 6.5 Production Builds
- **Backend API**: `pnpm --filter @house-boy/api run build` (`tsc`) -> Success (`exit code 0`).
- **Admin Console**: `pnpm --filter @house-boy/admin run build` (`vite build`) -> 1866 modules built in 20.42s -> Success (`exit code 0`).
- **Android Expo Export**: `pnpm --filter @house-boy/mobile exec expo export --platform android --output-dir dist` -> 1653 modules bundled into bytecode bundle `_expo/static/js/android/entry-*.hbc` (4.6MB) in 18.9s -> Success (`exit code 0`).

---

## 7. Security Controls

1. **Identity Integrity**: Customer profile ID is resolved solely from server-side decoded Firebase tokens via `prisma.customerProfile` associated with `req.dbUser.id`. Client-provided customer IDs in URL parameters or request bodies are strictly rejected or ignored.
2. **Tenant Isolation**: Query where conditions enforce `customerProfileId: customerProfileId` and `deletedAt: null` across all single address GET, PATCH, and DELETE operations. Probing addresses belonging to other customers returns HTTP 404 (`ADDRESS_NOT_FOUND`), preventing user enumeration.
3. **PIN Code Format Enforcement**: All client and API submissions validate Indian PIN codes with regex `/^[1-9][0-9]{5}$/`, rejecting malformed, truncated, or zero-prefixed inputs.
4. **Pricing Protection**: No client-side price fabrication or assumed GST rate. Unpriced catalogue items strictly disable the booking pipeline.

---

## 8. Remaining Limitations & Next Steps

1. **Booking Creation & Payments**: In accordance with the Stage 8.5.1 strict instructions, paid booking creation and payment gateway integration were not implemented. Address selection will feed into the full booking workflow in subsequent stages.
2. **Geolocation / Maps Autocomplete**: Addresses currently use manual text inputs with Indian PIN code validation. Google Places / Mapbox reverse geocoding can be attached in a future enhancement.
3. **Review & Sign-Off**: Ready for review before proceeding to subsequent stages.
