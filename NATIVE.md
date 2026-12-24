# Native apps (iOS & Android)

Fiala ships as a website **and** as native iOS/Android apps built with
[Capacitor](https://capacitorjs.com). The native apps run the same web code
inside a native shell, plus a few native-only features:

| Feature | Website | Native app |
|---|---|---|
| Dose reminders | "Add to calendar" (.ics file) | Real notifications at each scheduled time |
| Backup / CSV export | Download or Web Share | Native share sheet (Save to Files, iCloud, Drive, email…) |
| Offline | Service worker | Built in (files are bundled in the app) |
| Icon & splash screen | Web manifest | Native icons, adaptive Android icon, light/dark splash |
| Haptics | None | A light tap when a dose, vial, measurement or side effect is saved |
| Android's Back button | The browser's own | Goes back a screen, and leaves the app from Today (`src/lib/back.ts`) |

The `ios/` and `android/` folders are the real Xcode and Android Studio
projects. They're committed to git, as Capacitor recommends.

## Three build flavours

| Command | What it builds | Use it for |
|---|---|---|
| `npm run native:sync` | **Full** app, the same as the website | Trying things out on your own phone |
| `npm run native:sync:store` | **Store** app: has the plain converter. Vial guides, the mixing guide, blend mode and dose steps are left out, because they're tied to named drugs. Fiala Plus is left out too, because the stores don't allow unlocking features with a code or a payment made elsewhere | The App Store and Google Play |
| `npm run native:sync:no-converter` | **Fallback** app: the store app without the converter | Resubmitting if Apple rejects the converter under guideline 1.4.2 |

Fiala Plus has its own switch, `__PLUS__` in `vite.config.ts`, so it can go into the store apps once it's sold through
Apple's and Google's own payments.

What a flavour leaves out is compiled out completely (code and UI);
`src/lib/flavours.test.ts` checks this on real builds.

Each command builds the web app and copies it into the native projects. Run one
of them after every code change before building in Xcode or Android Studio.

## Building on your own computer

You need [Node.js](https://nodejs.org) (the version marked LTS) and a copy of this project. Run every command below in
Terminal, from the project's folder.

### iOS (needs a Mac)
1. Install **Xcode** from the Mac App Store (and open it once to finish setup).
2. `npm install`, then `npm run native:sync` (or `native:sync:store`).
3. `npm run ios` opens the project in Xcode.
4. In Xcode, choose a simulator or your plugged-in iPhone and press ▶︎.
   To run on a real iPhone, select the **App** target → *Signing & Capabilities*
   and pick your Apple ID team.

### Android (Mac, Windows or Linux)
1. Install **Android Studio**.
2. `npm install`, then `npm run native:sync` (or `native:sync:store`).
3. `npm run android` opens the project in Android Studio.
4. Choose an emulator or your plugged-in phone (with USB debugging on) and press ▶︎.

## Builds on GitHub (no setup needed)

The **Native apps** workflow (`.github/workflows/native.yml`) runs on every pull
request and push to `main`, and can be started by hand from the **Actions** tab:

- **Android:** builds installable debug APKs for both flavours. Download them
  from the workflow run's **Artifacts** section, unzip, and open the `.apk` on an
  Android phone (you'll be asked to allow installs from your browser/files app).
- **iOS:** compiles the app for the simulator to prove the project builds. iPhone
  installs need signing with an Apple developer account, so they're done from Xcode.

## Reminders: how they work

The app plans the next 60 reminders from your schedules, up to a year ahead, and
hands them to the phone as individual notifications (iOS allows at most 64
pending per app). That is about two months of a daily dose without opening the
app. It re-plans whenever a schedule or dose changes and whenever the app is
reopened; if more doses are due after the 60th, that reminder asks for the app
to be opened. A reminder for today is skipped once that dose is logged.

From Android 14, on-the-minute reminders need **Alarms & reminders** turned on in
the phone's settings. Without it they can arrive up to an hour late. The app only
opens that setting from the button on the Schedules screen.

Notification permission is requested the first time you save a schedule, or from
**Turn on reminders** on the Schedules screen.

## Home-screen widget (planned)

A "next dose" widget needs native code that can't be written or tested from the web build alone:

- **iOS:** a WidgetKit extension target in Xcode, plus an App Group so the app can share the next dose with it.
- **Android:** an `AppWidgetProvider` with a small layout, reading the same data from `SharedPreferences`.
- **Both:** a small Capacitor plugin (or `@capacitor/preferences` with a shared group) that the web code calls
  whenever schedules or doses change, the same moments `nativeReminders.ts` re-plans reminders.

Do this on a Mac with Xcode open, alongside the store submission work.

## Before publishing to the stores

- [x] **App ID**: `com.getfiala.app` in `capacitor.config.ts` (reverse-DNS of
      `getfiala.com`, which is registered). It can't be changed after the first
      upload.
- [ ] **Developer accounts**: Apple Developer Program (US$99/year) and Google Play
      Console (US$25 one-time). Both as an organisation, not a person: Google requires
      it for health apps, and Apple expects it. That needs a registered company and a
      free D-U-N-S number.
- [x] **Privacy policy URL** (required by both stores):
      `https://getfiala.com/privacy.html` (source: `src/site/help/privacy.html`).
- [x] **Support URL** (required by Apple):
      `https://getfiala.com/support.html` (source:
      `src/site/help/support.html`; contact is support@getfiala.com, forwarded by
      Cloudflare Email Routing, with GitHub Issues as a public alternative).
- [ ] **Version numbers**: bump `CFBundleShortVersionString` / build number in
      Xcode and `versionName` / `versionCode` in `android/app/build.gradle` for
      each release.
- [ ] **Put the store version in first**: run `npm run native:sync:store` straight
      before the signing step below, every time. The full version includes Fiala Plus,
      which the stores don't allow. To check, open Settings in the app: the full
      version says "Test version: don't send this one to the app stores."
- [ ] **Signing**: archive in Xcode (*Product → Archive*) for App Store Connect;
      generate an upload key and build a signed App Bundle (*Build → Generate
      Signed App Bundle*) in Android Studio for Play.
- [ ] **Google Play**: the listing, screenshots and answers to its questions are ready to
      copy from `app-store/google-play.md`.
- [x] **App Store listing, screenshots and App Review notes**: ready to copy from
      `app-store/listing.md`. If Apple rejects the converter under 1.4.2, resubmit
      the fallback flavour (`npm run native:sync:no-converter`).
- [x] **iPhone only**: the iOS app doesn't offer an iPad version yet, which would need
      its own screenshots and testing.
- [x] **Apple's privacy file**: `ios/App/App/PrivacyInfo.xcprivacy` declares why the
      backup plugin reads file dates. Apple can reject uploads without it. Update it
      if a new plugin's README asks for an entry.
- [ ] **Medical review** of the library content.

## Regenerating icons and splash screens

[`scripts/icons.cjs`](scripts/icons.cjs) draws the icon and writes every size: the website's
icons, the iPhone and Android icons and launch screens, and the picture shown when a Fiala
link is shared (its layout is in `scripts/og-image.html`). Change the drawing there, then run:

```bash
NODE_PATH=$(npm root -g) node scripts/icons.cjs
```

It needs Playwright, which isn't one of the project's packages.
