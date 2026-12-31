# Public DYNAWAVE releases

To publish an APK for everyone:

1. Replace `DYNAWAVE-Android.apk` in this folder with the tested APK.
2. Update `manifest.json` with a higher `versionCode`, the matching `versionName`, and the official release `apkUrl`.
3. Commit both files to `main`. GitHub Actions publishes the staged APK as the public release asset.

If no APK is staged here, the workflow builds the Android APK from the repository source. Never put experimental builds here; use `updates/private/` instead.
