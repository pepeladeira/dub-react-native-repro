# Dub React Native SDK — Debug & Reproduction App

Debug environment for testing the Dub React Native SDK, deep link tracking, and attribution behavior with Firebase Analytics and Meta ads.

## Setup

### Prerequisites

- Node.js >= 20
- Xcode (for iOS) / Android Studio (for Android)
- A Dub workspace with a configured domain and publishable key
- A Firebase project with `GoogleService-Info.plist` (iOS) and `google-services.json` (Android)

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

Place your Firebase config files in the project root:
- `GoogleService-Info.plist` (iOS)
- `google-services.json` (Android)

### Build

Since this app uses native modules (FB SDK, Firebase, clipboard), you need a development build:

```bash
# Generate native projects
npm run prebuild

# Build and run
npm run build:ios     # or build:android
```

For subsequent runs, start the dev server:

```bash
npx expo start --dev-client
```

## Firebase UTM Attribution with Dub

When a Dub short link resolves, the destination URL may contain UTM parameters. Since `trackOpen()` resolves asynchronously, Firebase Analytics may initialize the session as "Direct" before UTMs are available.

The solution: after `trackOpen()` resolves, parse the UTMs from the destination URL and send them to Firebase via `logCampaignDetails()`.

```typescript
import dub from '@dub/react-native';
import analytics from '@react-native-firebase/analytics';

const result = await dub.trackOpen(deepLinkUrl);

if (result?.link?.url) {
  const params = new URL(result.link.url).searchParams;
  const source = params.get('utm_source');
  const medium = params.get('utm_medium');
  const campaign = params.get('utm_campaign');

  if (source || medium || campaign) {
    await analytics().logCampaignDetails({
      source: source ?? '',
      medium: medium ?? '',
      campaign: campaign ?? '',
      term: params.get('utm_term') ?? undefined,
      content: params.get('utm_content') ?? undefined,
    });
  }
}
```

`campaign_details` is a Firebase "configuration event" — it sets the session source/medium but won't appear in DebugView or Realtime. Check the acquisition reports the next day to confirm attribution.

This app includes a **trackOpen() + Firebase UTMs** button that runs this exact flow for testing.

## Reproduction Scenarios

### Scenario 1: Direct Deep Link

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

### Scenario 2: Meta In-App Browser

Open the same link in the app's Meta Browser Simulator (main screen → "Open Meta In-App Browser Sim").

**Expected:** The WebView loads the page but NO `deep_link_received` or `track_open_*` events appear in the log. This proves that Meta's in-app browser bypasses deep link handling entirely.

### Scenario 3: iOS AppDelegate Short-Circuit

Compare behavior with the buggy vs. fixed AppDelegate:

**Buggy (default):**
```bash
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
3. Watch the event log for `first_launch_check` → `track_open_start`

### Scenario 5: Firebase UTM Attribution

1. Create a Dub link with UTM parameters on the destination URL
2. Type the Dub link in the deep link URL input
3. Tap **trackOpen() + Firebase UTMs**
4. Watch the event log for `track_open_success` → `firebase_utm_start` → `firebase_utm_success`
5. Check Firebase Analytics acquisition reports the next day

## Project Structure

```
app/
  _layout.tsx          Root layout — Dub init + deep link handling
  index.tsx            Debug panel — live event log, manual triggers, SDK state
  product/[id].tsx     Deep link target screen
  meta-browser.tsx     Meta in-app browser simulator (WebView)

lib/
  dub-debug.ts         Instrumented wrapper around @dub/react-native with Firebase UTM support
  event-log.tsx        React context for the live debug event log

plugins/
  with-appdelegate-shortcircuit-bug.js   Reproduces the || short-circuit (default)
  with-appdelegate-fix.js                Fixed version — both handlers always run
  with-modular-headers.js               Fixes CocoaPods Firebase build issue
```
