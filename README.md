# Gym Trainer

Bilingual (Arabic / English, full RTL) gym trainer app. Web build for the browser, wrapped with Capacitor into an Android APK.

## Run locally

```
npm install
npm run dev
```

## Test

```
npm test        # unit tests: exercise data, profile validation, translation parity
npm run typecheck
```

## Build the web bundle

```
npm run build   # output in dist/
```

## Android APK

The APK is built in CI, not on a laptop: `.github/workflows/android.yml` runs the tests, builds the web bundle, syncs it into the Android project and produces `app-debug.apk`. Push a tag (`git tag v0.1.0 && git push --tags`) to attach the APK to a release page for download.

Local build, if an Android SDK is available:

```
npm run android:sync
cd android && ./gradlew assembleDebug
```

## Layout

- `src/data/` exercise library, muscle model, profile schema and validation (plain TypeScript, no UI imports)
- `src/db/` local storage behind a repository layer (IndexedDB through Dexie)
- `src/i18n/` translation dictionaries, one key set, both languages
- `src/screens/` onboarding, dashboard, library, exercise detail, profile
- `android/` Capacitor Android project
- `.github/workflows/` APK build and web deploy
