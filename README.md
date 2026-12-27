<p align="center">
  <img src="./src/assets/images/dar_car_logo_1798344047757.jpg" alt="Dar & Car Logo" width="112" />
</p>

<h1 align="center">Dar &amp; Car</h1>

<p align="center">
  Arabic (RTL) car wash booking web application, personal vehicle garage, digital wash card, and admin operations dashboard.
</p>

---

## Features

- **Car Wash Booking Flow**: Interactive hero banner slider, service packages, add-ons, studio or mobile home-wash scheduling, and live wash-suitability weather insights.
- **Personal Garage**: Save, edit, and manage vehicles with type, size, paint color, year, and plate number, paired with custom vehicle silhouettes.
- **3D Digital Wash Card**:
  - Tactile 3D flip animation revealing vehicle details (with multi-car switcher) and a scannable SVG barcode on the back.
  - Smooth ease-out number-counter animations for available wash credits (with floating delta badge), loyalty stamps, and total booked washes.
  - Credit pack top-ups and transaction history.
- **Bookings & Notifications**: Track upcoming, in-progress, completed, and cancelled washes with an in-app notification drawer.
- **Before & After Showcase**: Interactive comparison views highlighting detailing results.
- **Admin Dashboard**: Role-restricted console for managing bookings, customer profiles (create, inline edit, delete), direct customer notifications, and one-click demo data seeding/cleanup.
- **Tactile Claymorphic UI**: Responsive RTL Arabic interface with custom 3D icons and reduced-motion accessibility support.

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React
- **Backend & Persistence**: Firebase Authentication (Google Sign-In) & Cloud Firestore with security rules
- **Weather Insights**: Google Maps Platform Weather API

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env` and fill in the required keys:

| Variable | Description |
| --- | --- |
| `VITE_GOOGLE_MAPS_API_KEY` | Google Maps Platform API key for live weather forecasts |
| `GEMINI_API_KEY` | Optional key for server-side Gemini API usage |
| `APP_URL` | Hosted application base URL |

Firebase client configuration is loaded from `firebase-applet-config.json`.

### 3. Run the development server

```bash
npm run dev
```

The app starts on `http://localhost:3000`.

### Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server on port 3000 |
| `npm run build` | Build the production bundle into `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm run clean` | Remove build artifacts |

## Project Structure

```text
├── src/
│   ├── assets/images/        # Brand logo, 3D icons, and visual assets
│   ├── components/           # Modular UI views and reusable components
│   │   ├── AdminView.tsx
│   │   ├── AnimatedCounter.tsx
│   │   ├── BeforeAfterShowcase.tsx
│   │   ├── BookingView.tsx
│   │   ├── BookingsView.tsx
│   │   ├── BrandLogo.tsx
│   │   ├── CarSilhouette.tsx
│   │   ├── ClayIcon.tsx
│   │   ├── ErrorBoundary.tsx
│   │   ├── GarageView.tsx
│   │   ├── HeroBannerSlider.tsx
│   │   ├── NotificationDrawer.tsx
│   │   ├── TopAndBottomNav.tsx
│   │   ├── VehicleFormModal.tsx
│   │   ├── WashCardView.tsx
│   │   └── WashWeatherWidget.tsx
│   ├── lib/                  # Catalog definitions and Firebase setup
│   ├── services/             # Firestore, weather, and demo seed services
│   ├── types/                # Shared TypeScript models
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── firestore.rules           # Firestore access control rules
├── firebase-blueprint.json   # Database schema blueprint
├── .env.example
├── index.html
├── package.json
└── LICENSE
```

## Android APK (GitHub Actions)

This repository includes a Capacitor configuration (`capacitor.config.json`) and a GitHub Actions workflow (`.github/workflows/build-android-apk.yml`) that automatically builds a debug APK on every push to `main`/`master` or when triggered manually from the **Actions** tab.

1. Push the repository to GitHub (optionally add `VITE_GOOGLE_MAPS_API_KEY` under **Settings → Secrets and variables → Actions** for live weather forecasts).
2. Open the **Actions** tab, select **Build Android APK**, and wait for the run to finish (or click **Run workflow**).
3. Download the **`Dar-and-Car-Android-APK`** artifact to get `Dar-and-Car-debug.apk`.

## Developer

**Abd Alrahman Alkhoja**

## License

This project is licensed under the [MIT License](./LICENSE) — © 2026 Abd Alrahman Alkhoja.
