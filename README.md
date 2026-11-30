# MatrixSpace

*Innovating Education for a Better Future*, by EduSync Technologies.

An attendance app for students and lecturers, made with React Native + Expo (TypeScript).

**This is a demo version.** The functions work, but there is no server yet: data is saved on each phone.

## 1. Run it

You need a laptop and a phone.

1. Laptop: install [Node.js LTS](https://nodejs.org) (22.13+, 24.3+ or 26+) and [VS Code](https://code.visualstudio.com).
2. Phone: install **Expo Go** from the Play Store or App Store.
3. Unzip the project. In VS Code: *File → Open Folder* → `matrixspace`, then *Terminal → New Terminal*.
4. Run:

   ```
   npm install
   npx expo start
   ```

5. Scan the QR code. Android: *Scan QR code* inside Expo Go. iPhone: the Camera app, after you run `npx expo login` on the laptop and sign in to Expo Go with the same free account.

| Problem | Fix |
|---|---|
| PowerShell says "running scripts is disabled" | Use a Command Prompt terminal |
| Phone cannot connect | College Wi-Fi often blocks this. Put the laptop on your phone hotspot, or run `npx expo start --tunnel` |
| Windows firewall asks about Node.js | Allow it |
| "vulnerabilities" warning after install | Leave it. Do **not** run `npm audit fix --force`, it can break the project |

## 2. Try every function

Password for every demo account: `demo123`. Students: `S001`, `S002`, `S003`. Lecturer: `L001`.
The one-time sign-in code is shown on screen.

### With one phone

1. Lecturer: tap a class → *Set hall to where I am* → *Start attendance*. Then sign out (Account tab).
2. `S001`: tap the same class → *Show current code* → type it → *Send*. You should get green (Present).
   If indoor GPS is weak you get yellow (Pending), which the lecturer can approve.
3. Account → *Move hall 5 km away*. Sign out, sign in as `S002` and check in: it is blocked.
4. `S003`: *MC & Absence* → add a photo and details → *Submit MC*. Pick a **weekday** as the first day,
   because there are no classes at weekends. The classes turn blue in *Records*.
5. Lecturer: open the class → *End attendance*. Students with no record turn red (Absent).

*Reset demo data* (Account tab) starts over.

### With two phones

The lecturer's phone shows the code and a student's phone types it in. The phones do not share data, so:

- on the student's phone, also use *Account → Set hall to where I am*;
- both phones need automatic date and time;
- the lecturer will not see that student's check-in.

### Preview page (browser only, nothing to install)

`npm run preview:web` builds the whole app as one web page, `dist-preview/matrixspace-preview.html`.
It is for trying the screens on a phone. It is **not** the installable app:
the location is pretend (the hall is already set, so check-in shows Present at once),
and *Move hall 5 km away* shows blocking.

## 3. What is real and what is simulated

| Function | In this version |
|---|---|
| Role sign-in | Demo accounts written in the code, not real matriculation logins |
| One-time code | Shown on screen. No SMS or email is sent |
| Timetable | Sample classes: edit `src/data/sample-data.ts` |
| Changing class code | Changes every 30 s. Not secure yet, because the secret is inside the app |
| GPS check | Uses real GPS. Blocks far-away locations. Fake GPS is detected only by the Android app, not the web app. Unsure results are Pending. It cannot tell rooms or floors apart |
| Campus Wi-Fi check | **Not built** |
| MC letters and records | Saved on that phone only |

## 4. Learn the code

| Folder | What is inside |
|---|---|
| `src/app` | Screens (each file is one screen; `_layout.tsx` files set up navigation) |
| `src/logic` | The rules: class code, location check, check-in, records |
| `src/data` | Data types, sample data and `store.tsx` (the demo "backend") |
| `src/components` | Shared buttons, cards and class boxes |
| `src/constants` | Settings (`config.ts`) and colours |
| `scripts` | Builds the web app and the browser preview page |
| `web-app` | Home Screen icons for the web app |

Reading order: `data/types.ts` → `logic/check-in.ts` → `logic/attendance-code.ts` → `app/check-in/[lectureId].tsx` → `data/store.tsx`.

After editing, run `npm run typecheck` and `npm run lint`.

### Tutorials taught by developers

- [Expo's official tutorial](https://docs.expo.dev/tutorial/introduction/): written, about 2 hours. Start here, with the normal version, not "Build with AI".
- [PedroTech: React Native full course 2026](https://www.youtube.com/watch?v=RdJhqaOIWn0): about 5 hours; login, Supabase, image upload, building with EAS.
- [notJust.dev: Expo Router + Supabase course](https://www.youtube.com/watch?v=rIYzLhkG9TA): about 8 hours, from 2024.
- [Supabase's Expo tutorial](https://supabase.com/docs/guides/getting-started/tutorials/with-expo-react-native): login, database, photo upload.

Older videos use older Expo versions, so some code and folder names differ from this project.

## 5. Put it on phones

### iPhone (and any phone): web app

Link: <https://waikangloh-cloud.github.io/Matrix/>

On iPhone:

1. Open the link in **Safari**.
2. Tap **Share** (it may be inside the page menu button).
3. Tap **Add to Home Screen** (scroll down if you do not see it).
4. Switch on **Open as Web App** if shown, then tap **Add**.
5. Use the new **MatrixSpace** icon. Sign in and set the hall there. Allow location, with *Precise Location* on.

It needs internet to open. It is not an App Store app.

`.github/workflows/web-app.yml` publishes it with GitHub Pages on every change to `main`.
One-time setting: *Settings → Pages → Build and deployment → Source: **GitHub Actions***.
`npm run build:web-app` builds the same files into `dist-web/`.

**It is a public demo:** anyone with the link can open it. What people type stays on their own phone.
Do not use it for real attendance, because the demo accounts and class codes can be worked out from the code.
A real app needs a server and a privacy policy first (MC letters and location are personal data).

### Android file (APK) without a laptop: GitHub

`.github/workflows/build-apk.yml` builds the app on GitHub's computers on every change to `main`
(or *Actions → Build Android app → Run workflow*) and puts the APK under
[Releases](https://github.com/waikangloh-cloud/Matrix/releases). It is signed with a test key:
fine for installing yourself, not for Google Play. An APK does not work on iPhone.

### Android file with a computer: Expo

1. Create a free account at <https://expo.dev>.
2. Run `npm run build:apk` and answer the questions. Expo builds it online (free plan: 15 Android builds a month, there may be a queue).
3. Open the link on an Android phone and install.

Google is introducing Android developer verification, with a global rollout from 2027. For small groups there is a free
[limited distribution account](https://developer.android.com/developer-verification/guides/limited-distribution) (no government ID, up to 50 devices).

**Google Play:** the [developer account](https://support.google.com/googleplay/android-developer/answer/6112435) needs age 18+, a one-time US$25 and an ID check.
New personal accounts must run a closed test with at least 12 testers for 14 days in a row before the app can go public.
**iPhone App Store:** US$99 a year.

Before a first release, choose your final app ID (`com.edusynctech.matrixspace` in `app.json`; Play does not let you change it later).
The icons are a simple placeholder design: to use your group's logo, replace the images in `assets/images` and `web-app`.

## 6. Next step: a real server

Replace the functions in `src/data/store.tsx` with a server such as Supabase: real accounts, codes made and checked on the server, MC photos stored online, records shared between phones, and a campus Wi-Fi check.
