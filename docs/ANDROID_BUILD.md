# EcoLoop Android Build & Release Guide

## Prerequisites
- Node.js 18+
- Microsoft JDK 17 (`JAVA_HOME` configured)
- Android SDK (`ANDROID_HOME` configured with `platforms` & `build-tools`)
- Expo EAS CLI (`npx eas-cli`) for cloud APK / Play Store AAB builds

## Environment Configuration (`apps/mobile/.env`)
Copy `apps/mobile/.env.example` to `apps/mobile/.env`:
```env
EXPO_PUBLIC_SUPABASE_URL=https://<your-project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>
EXPO_PUBLIC_DEFAULT_MUNICIPALITY=DEFAULT_URBAN
```

## Supabase Edge Function Secrets
```bash
supabase secrets set AI_PROVIDER=gemini AI_API_KEY=<your-vision-api-key>
```

## 1. Local Android APK Build (Gradle)
From `apps/mobile`:
```bash
npx expo prebuild --platform android
cd android
./gradlew assembleDebug    # Debug APK: android/app/build/outputs/apk/debug/app-debug.apk
./gradlew assembleRelease  # Release APK (requires signing config)
```

## 2. Expo EAS APK (Testing) & AAB (Play Store)
From `apps/mobile`:
```bash
npx eas-cli login
npx eas-cli build --platform android --profile preview      # Produces installable .apk
npx eas-cli build --platform android --profile production   # Produces Play Store .aab
```

## 3. Automated Verification
From `apps/mobile`:
```bash
npm run typecheck
npm test
```
