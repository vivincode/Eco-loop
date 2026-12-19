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

### Windows / Low `C:` Drive Disk Space Configuration (`E:` Drive)
If `C:` drive has limited free disk space or Windows hits Ninja's 260-character `MAX_PATH` limit during autolinked React Native CMake builds:
1. Install Android SDK components (`platforms;android-37.0`, `build-tools;37.0.0`, `cmake;3.22.1`, `ndk;27.1.12297006`) to `E:\Android\sdk` and point `apps/mobile/android/local.properties` (`sdk.dir=E\:\\Android\\sdk`) + `ANDROID_HOME=E:\Android\sdk`.
2. Redirect Gradle cache and temp directories onto `E:` before running Gradle:
   ```powershell
   $env:GRADLE_USER_HOME = "e:\DT SDG\ecoloop\apps\mobile\.gradle-local"
   $env:TEMP = "$env:GRADLE_USER_HOME\tmp"
   $env:TMP = "$env:GRADLE_USER_HOME\tmp"
   ```
3. In `android/app/build.gradle`, configure short CMake staging and object-path limits (`buildStagingDirectory = file("E:/cxx")` and `arguments "-DCMAKE_OBJECT_PATH_MAX=210"`), then build:
   - `.\gradlew.bat assembleRelease --no-daemon --max-workers=2` for the **standalone APK** (embeds `assets/index.android.bundle`, no Metro PC server required).
   - `.\gradlew.bat assembleDebug --no-daemon --max-workers=2` for Metro live-reload debugging.

Install the standalone APK via USB debugging (`adb`) or copy directly to your phone:
```powershell
adb install -r "apps/mobile/android/app/build/outputs/apk/release/app-release.apk"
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
