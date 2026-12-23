# DYNAWAVE Android

Android packaging project for DYNAWAVE HCODX.

## Build

Every push to `main`, or a manual run from **Actions → Build DYNAWAVE Android APK**, builds a debug APK.

After a successful run, open the workflow run and download the **DYNAWAVE-Android-APK** artifact. The file is `app-debug.apk`.

## Notes

- The app loads the saved DYNAWAVE HTML from the local Android assets folder.
- JavaScript, Web Storage, WebGL/WebView rendering, and internet access are enabled for the current game code and its CDN libraries.
- The online server browser still needs a real deployed DYNAWAVE backend URL; the HTML currently contains a placeholder URL.
- Login, Dymands, reports, and moderation in this saved build are browser-local demo features, not secure online accounts.
- This first build is an unsigned-for-release debug APK, signed with the standard debug key by the Android build tools. A public Play Store release needs a separately configured release signing key.
