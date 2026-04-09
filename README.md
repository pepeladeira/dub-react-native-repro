# Dub React Native SDK — Debug & Reproduction App

Debug environment for testing the Dub React Native SDK, deep link tracking, and Meta ad attribution behavior.

## Setup

### Prerequisites

- Node.js >= 20
- Xcode (for iOS) / Android Studio (for Android)
- A Dub workspace with a configured domain and publishable key

### Install

```bash
npm install
```

### Configure

Copy the env template and fill in your Dub credentials:

```bash
cp .env.example .env
```

Edit `.env`:
```
EXPO_PUBLIC_DUB_PUBLISHABLE_KEY=dub_publishable_xxxxxxxx
EXPO_PUBLIC_DUB_DOMAIN=your-domain.link
```

### Build

Since this app uses native modules (FB SDK, clipboard), you need a development build:

```bash
# Generate native projects
npm run prebuild

# Build and run
npm run build:ios     # or build:android
```

## Reproduction Scenarios

### Scenario 1: Direct Deep Link (should work)

Test that `trackOpen` fires correctly when a Universal Link / App Link opens the app directly.

**iOS:**
```bash
xcrun simctl openurl booted "https://your-domain.link/your-slug"
```

**Android:**
```bash
adb shell am start -a android.intent.action.VIEW -d "https://your-domain.link/your-slug" co.dub.rn.debug
```

**Expected:** The debug panel shows `deep_link_received` → `track_open_start` → `track_open_success` with a `clickId`.

### Scenario 2: Meta In-App Browser (reproduces the tracking gap)

Open the same link in the app's Meta Browser Simulator (main screen → "Open Meta In-App Browser Sim").

**Expected:** The WebView loads the page but NO `deep_link_received` or `track_open_*` events appear in the log. This proves that Meta's in-app browser bypasses deep link handling entirely.

### Scenario 3: iOS AppDelegate Short-Circuit

Compare behavior with the buggy vs. fixed AppDelegate:

**Buggy (default):**
```bash
# app.json already uses the buggy plugin
npm run prebuild:clean
npm run build:ios
```

**Fixed:**
```bash
npm run use:fixed-appdelegate
npm run prebuild:clean
npm run build:ios
```

**Switch back to buggy:**
```bash
npm run use:buggy-appdelegate
npm run prebuild:clean
npm run build:ios
```

### Scenario 4: First Launch (Deferred Deep Link)

1. Tap "Reset State" in the debug panel
2. Kill and restart the app
3. Watch the event log — it should show `first_launch_check` → `track_open_start` → `track_open_success`

### Scenario 5: Lead & Sale Tracking

1. Ensure you have a `clickId` (run a `trackOpen` first)
2. Tap `trackLead()` — should fire and clear the `clickId`
3. Tap `trackSale()` — tracks a $9.99 sale event

## Project Structure

```
app/
  _layout.tsx          Root layout — Dub init + deep link handling
  index.tsx            Debug panel — live event log, manual triggers, SDK state
  product/[id].tsx     Deep link target screen
  meta-browser.tsx     Meta in-app browser simulator (WebView)

lib/
  dub-debug.ts         Instrumented wrapper around @dub/react-native
  event-log.tsx        React context for the live debug event log

plugins/
  with-appdelegate-shortcircuit-bug.js   Reproduces the || short-circuit (default)
  with-appdelegate-fix.js                Fixed version — both handlers always run
```
