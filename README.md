# DYNAWAVE Android

Android packaging project for DYNAWAVE.

## Build

Every push to `main`, or a manual run from **Actions → Build DYNAWAVE Android APK**, builds a debug APK.

After a successful run, download the **DYNAWAVE-Android-APK** artifact. The APK is also published as a GitHub Release asset.

## Current app

- The Android app loads the DYNAWAVE HTML and game code from local assets.
- JavaScript, Web Storage, WebGL/WebView rendering, and internet access are enabled.
- Multiplayer rooms and in-game chat connect to `https://dynaserver.onrender.com`.
- Community publishing uses the DYNAWAVE publishing API.
- The app's current login, Dynex balance, daily reward, reports, and moderation screens are local demo features. They are not secure online accounts or server-authoritative currency.
- DYNA Studio is hidden from the mobile navigation; desktop web access remains separate.
- The retired executor/companion integration has been removed.

## Release signing

The workflow produces a debug-signed APK for testing. A public Play Store release needs a separately configured release signing key.
