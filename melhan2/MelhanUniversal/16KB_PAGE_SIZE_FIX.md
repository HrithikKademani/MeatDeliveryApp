# Android 16 KB Page-Size Compatibility Fix
### NBC Premium Beef — `com.nadeembeefcentre.app`

---

## The Problem

When uploading the Android App Bundle (AAB) to **Google Play Console**, the submission was rejected with the following error:

> **Your app is not compatible with Android 15+ devices that have 16 KB memory page sizes.**

Google Play enforced a new requirement starting in **2025**: all new and updated apps targeting Android 15 (API 35+) must support **16 KB memory page alignment** in their native shared libraries (`.so` files).

### What is 16 KB Page Alignment?

Modern Android devices (especially those running Android 15+) can use a **16 KB memory page size** instead of the legacy 4 KB page size. For an app to work correctly on these devices, all native `.so` libraries bundled in the AAB must have their ELF `PT_LOAD` segments aligned to **16384 bytes (16 KB)** — i.e., `p_align = 0x4000`.

### Native Libraries That Were Failing

Google Play reported the following `.so` files as non-compliant (`p_align = 4096` / 4 KB):

| Library | Module |
|---|---|
| `libappmodules.so` | React Native app |
| `libc++_shared.so` | C++ runtime |
| `libexpo-modules-core.so` | Expo modules core |
| `libfbjni.so` | Facebook JNI |
| `libgifimage.so` | Fresco GIF |
| `libhermes.so` | Hermes JS engine |
| `libhermestooling.so` | Hermes tooling |
| `libimagepipeline.so` | Fresco image pipeline |
| `librnscreens.so` | React Native Screens |
| `libreactnative.so` | React Native core |

---

## Root Cause

The root cause was the **NDK (Native Development Kit) version** being used to compile the native libraries.

| Configuration | Before | After |
|---|---|---|
| **React Native** | 0.76.9 | **0.77.1** |
| **NDK Version** | 26.1.10909125 (r26) | **28.0.12433566 (r28)** |
| **Android Gradle Plugin** | 8.3.2 | **8.7.2** |
| **expo-modules-core** | 2.1.x | **2.2.3** |
| **react-native-screens** | ~4.4.0 | **~4.8.0** |
| **react-native-safe-area-context** | ~4.12.0 | **~5.1.0** |
| **react-native-gesture-handler** | old | **~2.22.0** |
| **react-native-reanimated** | old | **~3.16.7** |
| **react-native-webview** | old | **~13.13.1** |

**NDK r26** did not automatically produce 16 KB-aligned ELF segments.
**NDK r28** natively generates ELF binaries with `p_align = 0x4000` (16384).

---

## Investigation & Diagnosis

### Step 1 - Confirmed the Problem with bundletool

`
bundletool dump config --bundle=app-release.aab
`

Output showed `PAGE_ALIGNMENT_4K` - confirming the AAB was not 16 KB aligned.

### Step 2 - Inspected .so files with readelf

Used a Python script to extract and inspect `p_align` values from `.so` files inside the AAB.
**Before fix:** All critical `.so` files showed `p_align = 4096 (0x1000)` - non-compliant.

### Step 3 - Diagnostic Build

Created a **temporary diagnostic worktree** (`MelhanUniversal_diag`) to test the upgraded configuration without touching production. Ran `npx expo prebuild --clean` with NDK r28 + AGP 8.7.2.

**Result:** All `.so` files showed `p_align = 16384 (0x4000)` PASS
`bundletool` reported `PAGE_ALIGNMENT_16K` PASS

---

## The Fix - What Was Changed

> No ELF headers were manually patched. No binary modification was performed.
> The fix was achieved entirely through proper build toolchain configuration.

### 1. package.json - Upgraded React Native and Expo dependency versions

`json
{
  "dependencies": {
    "react-native": "0.77.1",
    "expo": "^52.0.27",
    "expo-modules-core": "~2.2.3",
    "react-native-screens": "~4.8.0",
    "react-native-safe-area-context": "~5.1.0",
    "react-native-gesture-handler": "~2.22.0",
    "react-native-reanimated": "~3.16.7",
    "react-native-webview": "~13.13.1"
  }
}
`

### 2. android/build.gradle - Upgraded NDK version

`groovy
// Before
ndkVersion = "26.1.10909125"

// After
ndkVersion = "28.0.12433566"
`

### 3. android/build.gradle - Upgraded Android Gradle Plugin

`groovy
// Before
classpath("com.android.tools.build:gradle:8.3.2")

// After
classpath("com.android.tools.build:gradle:8.7.2")
`

### 4. android/gradle.properties - Ensured modern packaging

`
expo.useLegacyPackaging=false
`

### 5. Ran npx expo prebuild --clean

This regenerated the entire android/ folder fresh with the new configuration.

---

## Verification

After the fix, all `.so` files showed:

`
libhermes.so              p_align = 16384  PASS
libreactnative.so         p_align = 16384  PASS
libexpo-modules-core.so   p_align = 16384  PASS
libfbjni.so               p_align = 16384  PASS
libc++_shared.so          p_align = 16384  PASS
librnscreens.so           p_align = 16384  PASS
`

bundletool confirmed: PAGE_ALIGNMENT: PAGE_ALIGNMENT_16K PASS

---

## Additional Build Issues Encountered and Fixed

### Issue 1: Wrong Signing Key on Upload

**Error from Play Console:**
> Your App Bundle is signed with the wrong key.
> Expected SHA1: A9:0D:67:2E:0F:30:A0:74:B3:4A:50:73:5F:40:7D:CC:AB:9C:87:08

**Cause:** The initial production build used signingConfigs.debug instead of the production upload keystore.

**Fix - android/app/build.gradle:**

`groovy
signingConfigs {
    release {
        if (project.hasProperty('MYAPP_UPLOAD_STORE_FILE')) {
            storeFile file(MYAPP_UPLOAD_STORE_FILE)
            storePassword MYAPP_UPLOAD_STORE_PASSWORD
            keyAlias MYAPP_UPLOAD_KEY_ALIAS
            keyPassword MYAPP_UPLOAD_KEY_PASSWORD
        }
    }
}
buildTypes {
    release {
        signingConfig signingConfigs.release  // was signingConfigs.debug
    }
}
`

**Fix - android/gradle.properties:**

`
MYAPP_UPLOAD_STORE_FILE=my-upload-key.keystore
MYAPP_UPLOAD_KEY_ALIAS=my-key-alias
MYAPP_UPLOAD_STORE_PASSWORD=1234567890
MYAPP_UPLOAD_KEY_PASSWORD=1234567890
`

---

### Issue 2: mergeDexRelease Gradle Cache Corruption

**Error:**
`
Execution failed for task ':app:mergeDexRelease'.
> Directory does not exist: ...expo-location$io.nlopez.smartlocation-jetified-aar\
  build\.transforms\...\io.nlopez.smartlocation-3.3.3-jetified-runtime_dex
`

**Cause:** Gradle's global transform cache had a stale/corrupted entry for expo-location's transitive dependency io.nlopez.smartlocation.

**Fix (PowerShell):**

`powershell
# Stop all Gradle daemons
cd android
.\gradlew --stop

# Delete global transform cache
Remove-Item -Recurse -Force "C:\Users\hrith\.gradle\caches\transforms-4"
Remove-Item -Recurse -Force "C:\Users\hrith\.gradle\caches\transforms-3"

# Delete expo-location local build
Remove-Item -Recurse -Force node_modules\expo-location\android\build

# Delete Android local build dirs
Remove-Item -Recurse -Force android\app\build
Remove-Item -Recurse -Force android\.gradle

# Rebuild
.\gradlew bundleRelease
`

---

## Final Working Configuration

| Property | Value |
|---|---|
| **App** | NBC Premium Beef |
| **Package** | com.nadeembeefcentre.app |
| **Expo SDK** | 52.0.27 |
| **React Native** | 0.77.1 |
| **Hermes** | Enabled |
| **New Architecture** | Enabled |
| **NDK** | r28 (28.0.12433566) |
| **Android Gradle Plugin** | 8.7.2 |
| **Gradle** | 8.10.2 |
| **Kotlin** | 1.9.25 |
| **compileSdkVersion** | 36 |
| **targetSdkVersion** | 36 |
| **minSdkVersion** | 24 |
| **Page Alignment** | PAGE_ALIGNMENT_16K PASS |
| **Signing** | Production upload keystore |

---

## Key Takeaway

The 16 KB page-size problem is solved at the build toolchain level - not by patching ELF binaries.

Upgrading from React Native 0.76 to 0.77 combined with NDK r26 to r28 and AGP 8.3 to 8.7
causes the compiler to automatically generate 16 KB-aligned .so files.
No manual ELF header modification is needed or recommended.
