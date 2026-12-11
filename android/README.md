# VendorTrack Android App

Kotlin + Jetpack Compose + Material 3 + Room (offline-first) + WorkManager + Retrofit.

## Features Implemented
- Individual user sign-in with configurable server URL
- Offline-first Room SQLite cache + WorkManager mutation queue (`clientMutationId` idempotency)
- Overview screen with clean **Latest Price Check** (only latest price displayed) + pending orders
- Purchases (`Item-Wise` or `Photo / Note Only`), alphabetical vendor dropdown, photo upload, Excel/PDF export
- Orders (`Item-Wise` or `Handwritten Paper Photo / Note`) and partial / complete order receiving
- Admin user management (create staff accounts, toggle active/inactive)

## Building an APK
Open `/vendortrack/android` in Android Studio Ladybug+ (JDK 17, Android SDK 35) and run **Build > Build APK(s)**, or with Android SDK configured:
```bash
./gradlew assembleDebug
```
