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

Sign in with an email and a one-time code. There is no password, and the app never asks for your real MOE password.
Use a **demo account** only (on the sign-in screen, tap *Fill in demo student* or *Fill in demo lecturer*):

| Account | Email | Details found automatically |
|---|---|---|
| Student 1, 2, 3 | `student1@moe-demo.example`, `student2@…`, `student3@…` | Name, class F4T17 |
| Lecturer | `lecturer1@moe-demo.example` | Name, lecturer |

The one-time code is shown on screen (no email is sent). The role comes from the account, so there is no "choose your role" screen.

### Lecturer

1. Sign in. You already have three sample classrooms. To make your own: *New classroom* → subject, class, colour → *Create classroom*.
2. *Add lectures*: pick the first day, start and end time (24-hour, like `08:00`), the venue, and how many weeks in a row → *Add to schedule*.
3. Stand in the lecture hall and tap *Set hall to where I am*. Students must be within 100 m to be marked present.
4. *Share classroom link*: the phone's share sheet opens (or the link is copied). Send it to your class chat.
5. Tap a lecture → *Start attendance*. The code changes every 15 seconds.
   *Show on slide* shows it in very large digits for a projector.
6. The lecture page lists every student with a coloured status. *Approve* or *Reject* the yellow ones.
   *End attendance* marks everyone who did not check in as absent.
7. On the classroom page, *Students* shows one coloured circle per lecture for each student (the dashboard).

### Student

1. Open the link from your lecturer. If you are not signed in, sign in: you come straight back to the join page, then tap *Join classroom*.
   If you cannot tap the link, paste it into *Join a classroom* on the Classes tab.
2. The classroom shows its schedule. Tap a lecture, type the code from the lecturer's slide and tap *Send*.
3. Colours: **green** Present · **yellow** Pending verification · **red** Absent · **blue** MC submitted.
4. *Records* shows your attendance rate. *MC & Absence*: add a photo and details → *Submit MC* (pick a day that has a lecture; the lectures turn blue).

### With one phone

Do both roles on the same phone and sign out in between (Account tab). On the student's check-in screen the *Demo only* box has *Show current code* so you can type the code without a second phone.
On the lecturer's classroom page, *Add sample students (demo)* fills the list with the three sample students.
*Move hall 5 km away (test blocking)* shows how far-away check-ins are blocked.

### With two phones

The classroom link contains the schedule, the hall and the classroom's secret. The code is worked out from the secret, the lecture and the time, so both phones show the same code **without a server**. Both phones need automatic date and time.

- Changed the schedule or the hall? Share the link again. Students open it and tap *Update classroom*.
- The lecturer's list does **not** show check-ins made on other phones (that needs the online database, see section 6).

*Reset demo data* (Account tab) starts over.

### Preview page (browser only, nothing to install)

`npm run preview:web` builds the whole app as one web page, `dist-preview/matrixspace-preview.html`.
It is for trying the screens on a phone. It is **not** the installable app:
the location is pretend (the hall is already set, so check-in shows Present at once).

## 3. What is real and what is simulated

| Function | In this version |
|---|---|
| Sign-in | Email + one-time code, demo accounts only. The details come from a list in the code, not from MOE. The app never asks for an MOE password |
| One-time code | Shown on screen. No email is sent |
| Classrooms and schedule | Real: lecturers create classrooms and add lectures. Saved on that phone |
| Classroom link | Carries the classroom to the student's phone. Needs no server |
| Changing class code | Every 15 s (the previous code still works 5 s longer). Not secure yet, because the secret travels inside the link |
| Lecturer's dashboard | Shows only students who joined or checked in on the same phone. Other phones need a database |
| GPS check | Uses real GPS. Blocks far-away locations. Fake GPS is detected only by the Android app, not the web app. Unsure results are Pending. It cannot tell rooms or floors apart |
| Campus Wi-Fi check | **Not built** |
| MC letters and records | Saved on that phone only |

## 4. Learn the code

| Folder | What is inside |
|---|---|
| `src/app` | Screens (each file is one screen; `_layout.tsx` files set up navigation) |
| `src/logic` | The rules: class code, class links, location check, check-in, records, dates |
| `src/data` | Data types, sample data and `store.tsx` (the demo "backend") |
| `src/components` | Shared buttons, cards, status colours and class boxes |
| `src/constants` | Settings (`config.ts`) and colours |
| `scripts` | Builds the web app and the browser preview page |
| `web-app` | Home Screen icons for the web app |

Reading order: `data/types.ts` → `logic/attendance-code.ts` → `logic/check-in.ts` → `logic/share-link.ts` → `app/check-in/[lectureId].tsx` → `data/store.tsx`.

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
5. Use the new **MatrixSpace** icon. Sign in with a demo email. Lecturers set the hall there. Allow location, with *Precise Location* on.

**iPhone tip:** a link tapped in WhatsApp opens in Safari, and the Home Screen app keeps its own separate data.
Easiest: add the app to the Home Screen first, then **copy** the classroom link and paste it into *Join a classroom* on the Classes tab.

It needs internet to open. It is not an App Store app.

`.github/workflows/web-app.yml` publishes it with GitHub Pages on every change to `main`.
One-time setting: *Settings → Pages → Build and deployment → Source: **GitHub Actions***.
`npm run build:web-app` builds the same files into `dist-web/`.

**It is a public demo:** anyone with the link can open it. What people type stays on their own phone.
Do not use it for real attendance, because the demo accounts can be read in the code and anyone with a classroom link can work out its codes.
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

Replace the functions in `src/data/store.tsx` with a server such as Supabase: real MOE accounts (the server looks up the name and class and emails the code), classrooms and schedules stored online, codes made and checked on the server (so the secret never leaves it), MC photos stored online, the lecturer's dashboard updating live as students check in, and a campus Wi-Fi check.
