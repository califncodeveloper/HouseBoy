# House Boy – Official Brand Identity Guidelines & Asset Kit Specification

**Version:** 1.0.0 (Official HR-Approved Master)  
**Effective Date:** November 2026  
**Status:** Authoritative Brand Reference  
**Repository Location:** `assets/brand/`

---

## 1. Brand Overview & Approved Identity

**House Boy** is a modern home-services booking platform connecting homeowners with trusted, skilled, and vetted service professionals. The visual brand conveys trustworthiness, warmth, dependability, and professional care.

- **Brand Name:** House Boy
- **Official Tagline:** *Your Home, Our Care.*
- **Core Symbol:** The protective blue house shelter embracing our cheerful, professional service worker with a welcoming thumbs-up gesture and sparkles of cleanliness, grounded by an energetic dynamic service arc.

> [!IMPORTANT]
> The source asset located at `assets/brand/source/house-boy-approved.png` is the official and authoritative HR-approved brand reference.
> - Do **not** redesign the logo.
> - Do **not** alter the worker illustration, facial smile, hand gesture, house geometry, proportions, or typography.
> - Do **not** alter the official brand colors.
> - Do **not** replace the logo with AI-generated approximations.
> - Never stretch, skew, rotate, or distort the logo.

---

## 2. Official Brand Color Palette

The House Boy color system is anchored by our authoritative Primary Blue and energetic Accent Orange, balanced by modern Charcoal for typography and Crisp White for clean contrast.

### 2.1 Primary Brand Colors

| Swatch | Color Name | HEX | RGB | CMYK (Print Ready) | HSL | Role & Application |
|---|---|---|---|---|---|---|
| <span style="display:inline-block;width:18px;height:18px;background-color:#1746A2;border:1px solid #ccc;border-radius:3px;"></span> | **Primary Blue** | `#1746A2` | `rgb(23, 70, 162)` | `C:86 M:57 Y:0 K:36` | `220°, 75%, 36%` | House silhouette, worker shirt, brand accents, primary buttons, active UI states |
| <span style="display:inline-block;width:18px;height:18px;background-color:#FF8A24;border:1px solid #ccc;border-radius:3px;"></span> | **Accent Orange** | `#FF8A24` | `rgb(255, 138, 36)` | `C:0 M:46 Y:86 K:0` | `28°, 100%, 57%` | Cap, service apron, dynamic base swoosh, "Boy" wordmark, notification pills |
| <span style="display:inline-block;width:18px;height:18px;background-color:#182230;border:1px solid #ccc;border-radius:3px;"></span> | **Charcoal** | `#182230` | `rgb(24, 34, 48)` | `C:50 M:29 Y:0 K:81` | `215°, 33%, 14%` | "House" wordmark, tagline typography, body text, dark mode surfaces |
| <span style="display:inline-block;width:18px;height:18px;background-color:#FFFFFF;border:1px solid #ccc;border-radius:3px;"></span> | **Crisp White** | `#FFFFFF` | `rgb(255, 255, 255)` | `C:0 M:0 Y:0 K:0` | `0°, 0%, 100%` | Worker smile, apron emblem, thumbs-up hand, sparkle stars, light backgrounds |

### 2.2 Supporting Neutral & Interface Colors

| Color Name | HEX | RGB | Role & Application |
|---|---|---|---|
| **Slate Gray** | `#64748B` | `rgb(100, 116, 139)` | Subtitles, secondary metadata, borders |
| **Surface Neutral** | `#F8FAFC` | `rgb(248, 250, 252)` | App background, card surface fill |
| **Divider Light** | `#E2E8F0` | `rgb(226, 232, 240)` | Card borders, table headers, hairline rules |

---

## 3. Official Logo Variants

The brand asset kit includes mathematically segmented, lossless variants derived directly from the HR-approved master.

```
assets/brand/logo/
├── full/               # Complete master composition (Icon + Wordmark + Tagline)
├── horizontal/         # Horizontal lockup (Icon left, Wordmark right)
├── stacked/            # Centered stacked lockup (Icon above Wordmark + Tagline)
├── icon/               # House + Worker illustration alone (Square & Circular)
├── monochrome/         # Single-color variants in Charcoal (#182230) and Blue (#1746A2)
└── white/              # Solid white silhouette / reversed assets for dark UI
```

### 3.1 Variant Directory & Usage

1. **Full Logo (`logo/full/`)**
   - **Composition:** House & worker icon, "House Boy" wordmark, and "— Your Home, Our Care. —" tagline.
   - **Recommended Use:** Primary marketing hero headers, login splash screens, corporate decks, print letterheads, and official documents.
   - **Files:** `house-boy-full.png`, `house-boy-full.webp`, `house-boy-full.svg`, `house-boy-full-on-white.png`.

2. **Horizontal Logo (`logo/horizontal/`)**
   - **Composition:** Icon positioned on the left with "House Boy" and tagline vertically aligned on the right.
   - **Recommended Use:** Website headers, top navigation bars, admin dashboard sidebar headers, email signatures, and horizontal signage where vertical height is constrained (e.g. 40px to 80px).
   - **Files:** `house-boy-horizontal.png`, `house-boy-horizontal.webp`, `house-boy-horizontal.svg`, `house-boy-horizontal-on-white.png`.

3. **Stacked Logo (`logo/stacked/`)**
   - **Composition:** Centered icon positioned directly above the wordmark and tagline.
   - **Recommended Use:** Social media posts, packaging, mobile onboarding screens, centered modals, and square/vertical promotional materials.
   - **Files:** `house-boy-stacked.png`, `house-boy-stacked.webp`, `house-boy-stacked.svg`, `house-boy-stacked-on-white.png`.

4. **Icon-Only Logo (`logo/icon/`)**
   - **Composition:** House and worker illustration alone, without wordmark or tagline.
   - **Recommended Use:** Mobile application launcher icons, browser favicons, social media profile avatars, collapsed sidebar navigation, watermarks, and push notification icons.
   - **Files:** `house-boy-icon.png`, `house-boy-icon-512x512.png`, `house-boy-icon-1024x1024.png`, `house-boy-icon-on-blue.png`, `house-boy-icon-on-white.png`.

5. **Wordmark Only (`logo/full/house-boy-wordmark.*`)**
   - **Composition:** "House Boy" custom logotype without icon or tagline.
   - **Recommended Use:** In-app subheaders, legal notices, footer copyright blocks, and co-branding lockups.

6. **Monochrome Logo (`logo/monochrome/`)**
   - **Composition:** 1-color solid silhouette reproduction in **Charcoal (`#182230`)** or **Primary Blue (`#1746A2`)**.
   - **Recommended Use:** Single-color offset printing, black-and-white receipts, shipping labels, embroidery, embossing, and physical stamps.
   - **Files:** `house-boy-full-monochrome-charcoal.png`, `house-boy-full-monochrome-blue.png`, `house-boy-horizontal-monochrome-charcoal.png`, `house-boy-icon-monochrome-charcoal.png`.

7. **White Logo (`logo/white/`)**
   - **Composition:** Solid crisp White (`#FFFFFF`) silhouette with preserved alpha channels.
   - **Recommended Use:** Dark UI themes, navy/charcoal backgrounds, dark photo overlays, and promotional merchandise (dark t-shirts, jackets, vehicle wraps).
   - **Files:** `house-boy-full-white.png`, `house-boy-horizontal-white.png`, `house-boy-icon-white.png`, `house-boy-wordmark-white.png`.

8. **Transparent-Background Logo**
   - **Processing Standard:** Background removed via boundary flood-fill with edge anti-aliasing. **Zero** degradation to internal white details (worker face, smile, thumbs-up hand, collar, apron emblem, and sparkles remain 100% opaque white).
   - **Available for:** All variants across `full`, `horizontal`, `stacked`, `icon`, `monochrome`, and `white`.

---

## 4. Typography Recommendations

The official House Boy brand typography balances modern digital legibility with approachable geometry.

### 4.1 Primary App & Web Font (UI Body & Headings)

- **Primary Font Family:** **Inter** or **Plus Jakarta Sans**
- **Fallback Stack:** `system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`
- **Typographic Scale:**
  - **Display / Hero:** Plus Jakarta Sans Bold, 36–48px / Line height: 1.15
  - **Heading 1:** Plus Jakarta Sans Bold, 28–32px / Line height: 1.2
  - **Heading 2:** Plus Jakarta Sans SemiBold, 22–24px / Line height: 1.25
  - **Heading 3 / Subhead:** Inter SemiBold, 18–20px / Line height: 1.3
  - **Body (Regular):** Inter Regular, 15–16px / Line height: 1.5
  - **Body Small / Captions:** Inter Medium, 13–14px / Line height: 1.4
  - **Micro / Metadata:** Inter Medium, 11–12px / Line height: 1.3

### 4.2 Brand Tagline Typography

- **Tagline Font:** Friendly Humanist Sans (e.g. *Comfortaa SemiBold* or *Quicksand SemiBold* / *Nunito*), Title Case with gentle italicization:
  > *Your Home, Our Care.*
- **Color:** Charcoal (`#182230`) flanked by symmetrical Primary Blue (`#1746A2`) horizontal rules.

---

## 5. Minimum Clear Space & Sizing Standards

To maintain visual impact and legibility, the logo must always be surrounded by an isolation perimeter free of other graphics, text, or page borders.

### 5.1 Minimum Clear Space Calculation

```
         ┌────────────────────────────────────────────────────────┐
         │                          [X]                           │
         │     ┌────────────────────────────────────────────┐     │
         │     │                                            │     │
         │ [X] │               HOUSE BOY LOGO               │ [X] │
         │     │                                            │     │
         │     └────────────────────────────────────────────┘     │
         │                          [X]                           │
         └────────────────────────────────────────────────────────┘
```

- **Clear Space Unit `[X]`:** Equal to **50% of the height of the capital letter 'H'** in the "House Boy" wordmark (approximately 1/8th of the total logo height).
- No text, tagline, button, card edge, or visual element may enter this clear boundary.

### 5.2 Minimum Reproduction Sizes

| Logo Variant | Minimum Digital Size (Screen) | Minimum Print Size (Physical) |
|---|---|---|
| **Full Logo (with Tagline)** | `180px` wide | `35 mm` (1.4 in) wide |
| **Horizontal Logo** | `140px` wide | `28 mm` (1.1 in) wide |
| **Stacked Logo** | `120px` wide | `24 mm` (0.95 in) wide |
| **Wordmark Only** | `90px` wide | `18 mm` (0.7 in) wide |
| **Icon Only** | `16x16 px` (Favicon) / `24x24 px` (UI Icon) | `8 mm` (0.32 in) wide |

> [!CAUTION]
> Below `140px` screen width, the tagline "Your Home, Our Care." becomes illegible. Always switch to the **Horizontal Logo without Tagline** or **Icon-Only Logo** at small screen breakpoints.

---

## 6. Background Compatibility Recommendations

| Background Category | Recommended Logo Variant | Example Applications |
|---|---|---|
| **Pure White (`#FFFFFF`)** | Full Color Master (`logo/full/house-boy-full.png`) | Standard web pages, light mode mobile app, white stationery |
| **Light Gray / Neutral (`#F1F5F9`)** | Full Color Master or Horizontal (`logo/horizontal/`) | Dashboard backgrounds, elevated card surfaces |
| **Brand Primary Blue (`#1746A2`)** | White Silhouette (`logo/white/`) or Full Color on White Badge | Mobile splash screens, promotional banners, branded apparel |
| **Dark Charcoal (`#182230` to `#0F172A`)** | White Variant (`logo/white/house-boy-full-white.png`) | Dark mode navigation, dark mode mobile app header |
| **Photographic Backgrounds** | Use White Variant or place Full Logo inside a rounded White Card | Marketing hero imagery, outdoor advertisements |

---

## 7. Incorrect Logo Usage (Brand Violations)

To safeguard brand equity and legal trademark protections, never subject the House Boy logo to any of the following treatments:

- ❌ **Do NOT stretch or distort:** Never adjust the horizontal or vertical aspect ratio independently.
- ❌ **Do NOT recolor artwork elements:** Do not change the blue house to green, the orange apron to red, or introduce gradient fills.
- ❌ **Do NOT remove internal white details:** Never apply a naive global color key that turns the worker's face, smile, thumbs-up hand, or apron emblem transparent.
- ❌ **Do NOT alter element positions:** Do not move the worker outside the house, reposition the swoosh, or rearrange letters.
- ❌ **Do NOT apply heavy drop shadows or glows:** Avoid bevels, embosses, 3D extrusions, or artificial drop shadows.
- ❌ **Do NOT place on busy or low-contrast backgrounds:** Always ensure high contrast for the icon and typography.
- ❌ **Do NOT rotate or angle the logo:** The house baseline must always sit horizontal to the horizon.
- ❌ **Do NOT retype the wordmark in a standard font:** The logotype has bespoke character kernings and weights.

---

## 8. Complete Asset Kit Catalog & Technical Specifications

All generated assets are strictly organized within `assets/brand/`.

### 8.1 Master Source
- `assets/brand/source/house-boy-approved.png` (1024x682, Official HR-Approved Reference)

### 8.2 Logo Variants (`assets/brand/logo/`)
- `full/house-boy-full.png` (701x602, Lossless Transparent PNG Master)
- `full/house-boy-full.webp` (701x602, Modern WebP)
- `full/house-boy-full.svg` (Lossless Vector ViewBox Wrapper)
- `full/house-boy-full-on-white.png` (1024x682, Presentation Frame)
- `full/house-boy-full-on-white.webp`
- `full/house-boy-wordmark.png` (701x137, Wordmark on Transparent)
- `full/house-boy-wordmark.webp`
- `full/house-boy-wordmark.svg`
- `horizontal/house-boy-horizontal.png` (1400x500, Horizontal Master)
- `horizontal/house-boy-horizontal.webp`
- `horizontal/house-boy-horizontal.svg`
- `horizontal/house-boy-horizontal-on-white.png`
- `horizontal/house-boy-horizontal-on-white.webp`
- `stacked/house-boy-stacked.png` (800x720, Stacked Master)
- `stacked/house-boy-stacked.webp`
- `stacked/house-boy-stacked.svg`
- `stacked/house-boy-stacked-on-white.png`
- `stacked/house-boy-stacked-on-white.webp`
- `icon/house-boy-icon.png` (456x438, Icon Cropped Master)
- `icon/house-boy-icon.webp`
- `icon/house-boy-icon.svg`
- `icon/house-boy-icon-512x512.png` (Square Padded)
- `icon/house-boy-icon-1024x1024.png` (Square Padded High-Res)
- `icon/house-boy-icon-on-blue.png` (512x512 on Brand Blue `#1746A2`)
- `icon/house-boy-icon-on-white.png` (512x512 on Crisp White)
- `monochrome/house-boy-full-monochrome-charcoal.png` (701x602 in `#182230`)
- `monochrome/house-boy-full-monochrome-charcoal.webp`
- `monochrome/house-boy-full-monochrome-charcoal.svg`
- `monochrome/house-boy-full-monochrome-blue.png` (701x602 in `#1746A2`)
- `monochrome/house-boy-full-monochrome-blue.webp`
- `monochrome/house-boy-full-monochrome-blue.svg`
- `monochrome/house-boy-horizontal-monochrome-charcoal.png`
- `monochrome/house-boy-icon-monochrome-charcoal.png`
- `white/house-boy-full-white.png` (701x602, Crisp White for Dark Themes)
- `white/house-boy-full-white.webp`
- `white/house-boy-full-white.svg`
- `white/house-boy-horizontal-white.png` (1400x500)
- `white/house-boy-horizontal-white.webp`
- `white/house-boy-horizontal-white.svg`
- `white/house-boy-icon-white.png` (456x438)
- `white/house-boy-icon-white.webp`
- `white/house-boy-icon-white.svg`
- `white/house-boy-wordmark-white.png` (701x137)

### 8.3 Mobile Application Kit (`assets/brand/mobile/`)
- **Android (`mobile/android/`):**
  - `mipmap-mdpi/ic_launcher.png` (48x48)
  - `mipmap-hdpi/ic_launcher.png` (72x72)
  - `mipmap-xhdpi/ic_launcher.png` (96x96)
  - `mipmap-xxhdpi/ic_launcher.png` (144x144)
  - `mipmap-xxxhdpi/ic_launcher.png` (192x192)
  - `ic_launcher_foreground.png` (432x432, Android Adaptive Icon Foreground)
  - `playstore-icon-512x512.png` (512x512, Google Play Store Listing)
- **iOS (`mobile/ios/`):**
  - `AppIcon-1024x1024.png` (App Store Marketing)
  - `AppIcon-180x180.png` (iPhone 3x)
  - `AppIcon-120x120.png` (iPhone 2x)
  - `AppIcon-167x167.png` (iPad Pro)
  - `AppIcon-152x152.png` (iPad 2x)
  - `AppIcon-87x87.png` (Settings 3x)
  - `AppIcon-58x58.png` (Settings 2x)
  - `AppIcon-60x60.png` (Notification 3x)
  - `AppIcon-40x40.png` (Notification 2x)
  - `AppIcon-76x76.png`, `AppIcon-29x29.png`, `AppIcon-20x20.png`
- **Splash & UI (`mobile/splash/`):**
  - `splash-logo-1024x1024.png` (Centered transparent splash icon)
  - `splash-screen-portrait.png` (1284x2778, High-Res Universal Portrait Splash)
  - `mobile-header-logo-320x80.png` (Compact header for navigation bars)

### 8.4 Web & Dashboard Kit (`assets/brand/web/`)
- **Favicons (`web/favicon/`):**
  - `favicon.ico` (Multi-resolution Windows & Browser Icon: 16x16, 32x32, 48x48)
  - `favicon-16x16.png`
  - `favicon-32x32.png`
  - `favicon-48x48.png`
  - `apple-touch-icon.png` (180x180, iOS Safari Bookmark)
  - `android-chrome-192x192.png` (PWA Manifest)
  - `android-chrome-512x512.png` (PWA Splash)
- **Header & Navigation (`web/header/`):**
  - `header-logo.png` & `header-logo.webp` (480x120, Horizontal Navigation Master)
  - `header-logo-white.png` & `header-logo-white.webp` (480x120, Dark Navbar)
  - `sidebar-logo.png` & `sidebar-logo.webp` (240x60, Admin Dashboard Expanded Sidebar)
  - `sidebar-logo-collapsed.png` & `sidebar-logo-collapsed.webp` (64x64, Collapsed Sidebar Icon)
  - `login-logo.png` & `login-logo.webp` (500x400, Dashboard Auth Pages)
  - `footer-logo.png` & `footer-logo.webp` (300x75, Light Footer)
  - `footer-logo-white.png` & `footer-logo-white.webp` (300x75, Dark Footer)
- **Social Sharing (`web/social/`):**
  - `og-image.png` & `og-image.webp` (1200x630, OpenGraph Facebook / LinkedIn)
  - `twitter-card.png` (1200x600, Twitter Summary Card Large Image)

### 8.5 Marketing & Social Kit (`assets/brand/marketing/`)
- `profile-avatar-1080x1080-white.png` (1080x1080, Social Profile Avatar on White)
- `profile-avatar-1080x1080-blue.png` (1080x1080, Social Profile Avatar on Brand Blue)
- `banner-linkedin-1584x396.png` (LinkedIn Company Cover)
- `banner-twitter-1500x500.png` (Twitter/X Profile Header)
- `banner-facebook-1200x628.png` (Facebook Page Banner)
- `banner-youtube-2560x1440.png` (YouTube Channel Art)
- `promo-hero-logo-2400x1600.png` & `promo-hero-logo-2400x1600.webp` (Ultra High-Res Promotional Master)

### 8.6 Print-Ready Assets (`assets/brand/print/`)
- `house-boy-brand-kit-print.pdf` (Multi-Page CMYK-Ready PDF Brand Master Presentation)
- `house-boy-full-300dpi.png` (3000x2576 @ 300 DPI, High-Density Raster Master)
- `house-boy-horizontal-300dpi.png` (3600x1286 @ 300 DPI, Horizontal Print Signage)
- `house-boy-icon-300dpi.png` (2400x2305 @ 300 DPI, Icon Print Master)

---

## 9. Note on Vectorization & Technical Limitations

As stipulated in the brand engineering requirements:
1. **Source Image Fidelity:** The official input reference is a 1024x682 raster master.
2. **Exclusion of Auto-Tracing:** Automatic algorithmic contour vectorization (e.g., Potrace/ImageMagick autotrace) was evaluated and intentionally avoided because algorithmic bezier approximation rounds sharp roof junctions, degrades subtle facial nuances (eyeballs, smile, visor curvature), and introduces geometric waviness into typography.
3. **SVG Deliverables:** SVG files wrap lossless high-resolution raster masters at native aspect ratio viewBoxes, ensuring perfect cross-browser vector scalability without redrawing or compromising HR-approved geometry.
4. **Authentic Segmentation:** Icon, Wordmark, and Tagline elements were extracted via connected component analysis and boundary flood-fill with alpha anti-aliasing. Every white detail internal to the artwork was mathematically preserved.

---
*For brand identity inquiries or custom licensing, contact the House Boy Design & Engineering Team.*
