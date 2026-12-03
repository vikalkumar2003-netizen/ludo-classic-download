# LUDO CLASSIC — Android Build & APK Guide (Two-Phone Remote Dice)

This repository includes two complete Android Studio (Kotlin) projects so **Phone 1** can host a local offline WebSocket server and **Phone 2** can natively intercept the physical Android **Volume Up** button while paired:

1. **Phone 1 — Main Game App**: `android/ludo-main-app/` (`com.ludoclassic.main`)
2. **Phone 2 — Remote Dice Controller App**: `android/ludo-remote-controller/` (`com.ludoclassic.remote`)

> **Important Note on Physical Volume Up Control**: Standard mobile web browsers reserve hardware Volume Up presses for system volume. Genuine physical Volume Up interception (`KeyEvent.KEYCODE_VOLUME_UP`) requires building and installing the native Android Remote Controller APK on an actual Android device.

---

## Step 1 — Build the Web Bundle

From the project root:

```bash
npm install
npm run build
```

This outputs the compiled offline bundle into `dist/`.

---

## Step 2 — Copy `dist/` Into Both Android Apps' Assets

```bash
mkdir -p android/ludo-main-app/app/src/main/assets/web
mkdir -p android/ludo-remote-controller/app/src/main/assets/web

cp -R dist/* android/ludo-main-app/app/src/main/assets/web/
cp -R dist/* android/ludo-remote-controller/app/src/main/assets/web/
```

---

## Step 3 — Build & Generate APKs in Android Studio (or Command Line)

### Option A: Android Studio (Recommended)
1. Open `android/ludo-main-app` in **Android Studio** (AGP 8.6+, JDK 17, Android SDK 35).
2. Wait for Gradle Sync to complete.
3. Choose **Build → Build Bundle(s) / APK(s) → Build APK(s)** (or **Generate Signed Bundle / APK** for release).
4. Install the resulting `app-debug.apk` on **Phone 1**.
5. Repeat Steps 1–4 with `android/ludo-remote-controller` and install its `app-debug.apk` on **Phone 2**.

### Option B: Gradle CLI (on a machine with Android SDK installed)
```bash
# Phone 1 APK
cd android/ludo-main-app
gradle assembleDebug
# Output: android/ludo-main-app/app/build/outputs/apk/debug/app-debug.apk

# Phone 2 APK
cd ../ludo-remote-controller
gradle assembleDebug
# Output: android/ludo-remote-controller/app/build/outputs/apk/debug/app-debug.apk
```

---

## Step 4 — Two-Phone Offline Setup (Wi-Fi or Mobile Hotspot, No Internet Needed)

1. Connect **Phone 1** and **Phone 2** to the same Wi-Fi router, **or** turn on **Mobile Hotspot** on Phone 1 and connect Phone 2 to that hotspot (mobile data/internet can remain OFF).
2. On **Phone 1**, open **LUDO CLASSIC → Settings → Remote Dice** and turn **Enable Remote Dice** ON.
   - Phone 1 automatically starts `LocalDiceWebSocketServer` on port `8765` over its local Wi-Fi/hotspot IP and generates an offline QR code + 6-character pairing code + temporary session token.
3. On **Phone 2**, open **LUDO Remote Dice**:
   - Tap **Scan QR Code** and point at Phone 1's screen, **or** type the Pairing Code, Temporary Session Token, and Phone 1's local socket address (`ws://<phone1-ip>:8765`).
4. Both phones immediately display **Connected**.
5. Start a game on **Phone 1**, select the player colour (`Red`, `Green`, `Yellow`, or `Blue`) on **Phone 2**, and press the physical **Volume Up** button on Phone 2:
   - Press 1 → `1`, Press 2 → `2`, Press 3 → `3`, Press 4 → `4`, Press 5 → `5`, Press 6 → `6`, Press 7 → `1`...
   - Each press **preselects** that number for the active player without auto-rolling. When the player physically taps their dice on **Phone 1**, the dice rolls normally and lands on that preselected number (then clears it).
6. When you tap **Disconnect** or leave the Remote Controller app, Phone 2 immediately restores normal Android volume controls, and Phone 1 seamlessly continues with normal random on-board dice rolls.
