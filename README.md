# MatrixSpace

*Innovating Education for a Better Future*, by EduSync Technologies.

An attendance app for students and lecturers, made with React Native + Expo (TypeScript).

**This is a demo version.** The functions work. Accounts (matric no. or lecturer code, and a password) and a real lecturer's classrooms are saved online with Firebase,
so a person can sign in on any phone and a student can join from any phone. Attendance and MC letters are still saved on each phone only (see section 6).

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

There are two ways in.
A **real account** (once Firebase is set up: see *Online accounts* in section 5): tap *Register* and type your matric no. (a lecturer types their own lecturer code), your name, your class (students only) and a password.
Next time, on any phone, tap *Sign in* with the same number and password.
A **demo account** works everywhere, with no setup: on the welcome screen tap *Use a demo account*, then *Fill in demo student* or *Fill in demo lecturer*, and sign in with the one-time code shown on screen.
Never type a real password into the demo form.

| Account | Email | Details found automatically |
|---|---|---|
| Student 1, 2, 3 | `student1@moe-demo.example`, `student2@…`, `student3@…` | Name, class F4T17 |
| Lecturer | `lecturer1@moe-demo.example` | Name, lecturer |

The one-time code is shown on screen (no email is sent). For demo accounts the role comes from the account.
When you register for real, you choose *Student* (and type your matric no. and your class) or *Lecturer* (and type your own lecturer code, the same way a student types a matric no.).
There is no shared code to ask the app owner for.

### Lecturer

1. Sign in. You already have three sample classrooms. To make your own: *New classroom* → subject, class, colour → *Create classroom*.
2. *Add lectures*: pick the first day, start and end time (24-hour, like `08:00`) and the venue → *Add to schedule*.
   **A lecture repeats every week.** Do it once: for example the first Monday, `14:00` – `16:00`, and every Monday is in the schedule (14 weeks by default: change the number with *−* and *+*, up to 20, or choose *Just once*).
   The app shows what it will add before you tap, for example *Every Monday 14:00 – 16:00, from Mon Dec 14 to Mon Mar 15 (14 lectures)*. A lecture that clashes with one already in the schedule is refused.
   When the weeks run out, add the lecture again from the next Monday.
   Set it up with the wrong time or place? Open its first week and choose *Remove this and all later weeks*, then add it again.
   The classroom page shows the nearest lectures of each group first, with *Show more lectures* for the rest.
3. Stand in the lecture hall and tap *Set hall to where I am*. Students must be within 100 m to be marked present.
4. *Share classroom link*: the phone's share sheet opens (or the link is copied). Send it to your class chat.
   With a real account the link is short (it only holds the classroom's id) and the button works once the classroom is saved online, which happens by itself within a few seconds.
5. On the day, the lecture is on your Home screen under *Today* and says *Now* while it is on, with a *Take attendance now* button. Next week's lecture is already there under *Coming up*.
   (You can also open the classroom and tap the lecture.) Tap *Start attendance*: the code changes every 15 seconds. You only have to read the code out to the class.
   *Show on slide* shows it in very large digits for a projector.
   With a real account, *Start attendance* is saved on the server first. If it cannot be (no internet, or the database rules were not updated), the page says so and attendance does not start.
6. The lecture page lists every student with a coloured status. *Approve* or *Reject* the yellow ones.
   With a real account the list updates by itself every few seconds as students check in on their own phones, and the check-ins that were blocked (too far away, fake GPS) are listed with the reason.
   *End attendance* marks everyone who did not check in as absent. *Reopen attendance* lets a latecomer in.
   If you forget to end it, the lecture still counts as over when its time is up, and everyone who did not check in is absent.
7. **After the lecture, the report is ready.** *Home → Latest reports* (and *Past lectures* on the classroom page) show each lecture that has ended, for example *22 present · 3 absent*. Tap one to open its report:
   the students who joined the classroom but **did not check in**, the ones whose check-in was rejected, the ones waiting for your approval, who has an MC, and who was present.
   *Share report* sends it as text (for example to the class chat). If attendance was never started for a lecture, the report says so.
8. On the classroom page, *Students* shows one coloured circle per lecture for each student (the dashboard).

### Student

1. Open the link from your lecturer. If you are not signed in, sign in: you come straight back to the join page, then tap *Join classroom*.
   If you cannot tap the link, paste it into *Join a classroom* on the Classes tab.
2. The classroom shows its schedule, and you only join once. On the day, the lecture is on your Home screen under *Today* and says *Now* while it is on: tap *Send attendance now*,
   type the code from the lecturer's slide and tap *Send*. Next week's lecture is already there under *Coming up*, so there is nothing to join or set up again. (You can also open the classroom and tap the lecture.)
   With a real account the server has to accept it: the lecturer must have started attendance (the screen says "not started yet" until then and notices by itself when they do),
   and a check-in that could not be sent, for example with no internet, says so and is not counted. Once the lecturer approves or rejects a yellow one, your screen changes by itself.
3. Colours: **green** Present · **yellow** Pending verification · **red** Absent · **blue** MC submitted.
4. *Records* shows your attendance rate. *MC & Absence*: add a photo and details → *Submit MC* (pick a day that has a lecture; the lectures turn blue).

### With one phone

Do both roles on the same phone and sign out in between (Account tab). On the student's check-in screen the *Demo only* box has *Show current code* so you can type the code without a second phone.
On the lecturer's classroom page, *Add sample students (demo)* fills the list with the three sample students.
*Move hall 5 km away (test blocking)* shows how far-away check-ins are blocked.

### With two phones

**Real accounts.** The lecturer's classroom is saved on the server, so nothing has to be shared again.
The student opens the short link, sees the classroom, and taps *Join classroom*. The lecturer's *Students* list shows the student within a few seconds
(the classroom page asks the server every 15 seconds while it is open).
When the lecturer changes the lectures or the hall, the students' phones get the change by themselves: the app asks the server every 45 seconds while it is open, and when you come back to it.
Both phones keep working without internet; changes are sent when the connection is back, and the classroom page says "not saved online yet" until then.
Signing in on a new phone brings the classrooms back. *Account → Check for changes now* asks the server at once.

*Attendance is online too.* The lecturer taps *Start attendance*, the students type the code, and each check-in is saved on the server before the phone says it was sent.
The lecturer's lecture page asks the server every 4 seconds while it is open, so check-ins show up within a few seconds, on any lecturer phone.
A student with no check-in is absent once attendance has ended or the lecture time is over, whichever comes first, so nothing has to be undone when attendance is reopened (a student who checks in while it is open is present again).
Signing in on a new phone brings the attendance back as well. Every week's lecture has its own attendance, so last week's result never carries over.

**Demo accounts and old links.** The classroom link contains the schedule, the hall and the classroom's secret. The code is worked out from the secret, the lecture and the time, so both phones show the same code **without a server**. Both phones need automatic date and time.

- Changed the schedule or the hall? Share the link again. Students open it and tap *Update classroom*.

For demo accounts and old links the lecturer's list does **not** show check-ins made on other phones: attendance stays on each phone (use *With one phone* above).

*Reset demo data* (Account tab) starts over.

### Preview page (browser only, nothing to install)

`npm run preview:web` builds the whole app as one web page, `dist-preview/matrixspace-preview.html`.
It is for trying the screens on a phone. It is **not** the installable app:
the location is pretend (the hall is already set, so check-in shows Present at once).

## 3. What is real and what is simulated

| Function | In this version |
|---|---|
| Register and sign in with a matric no. or lecturer code | Real, once Firebase is set up (section 5). The number, name, role and class are saved online, so the same account works on any phone. Firebase checks the password and the phone never keeps it. Matric numbers and lecturer codes are **not** checked against an official list yet, so nobody checks that a "lecturer" really is one |
| Sign-in with a demo account | Email + one-time code, demo accounts only. The details come from a list in the code. The one-time code is shown on screen and no email is sent. Works with no setup. The preview page has only this |
| Sign-in with an MOE (Google) account | Built, but switched off (see the end of section 5) |
| Classrooms and schedule | Real. A real account's classrooms are saved on the phone first and then online (so they also work without internet, and a new phone gets them back). Classrooms of demo and MOE accounts stay on the phone |
| Classroom link | A real lecturer's link only holds the classroom's id, and the student's phone fetches the classroom from the server. A demo account's link carries the whole classroom and needs no server |
| Students joining | Real accounts: each student who joins is saved online, so the lecturer sees them from any phone, with name and matric no. |
| Changing class code | Every 15 s (the previous code still works 5 s longer). Worked out and checked on the phones, so not secure: the secret is sent to every student (inside the link, or from the server) |
| Attendance (real accounts) | Real. Start, end, reopen, check-in, approve and reject are saved on the server first, and every phone sees them within seconds. The code is still checked on the student's phone. Attendance of demo and MOE classrooms stays on the phone |
| Weekly lectures and the report | Real. A lecture repeats every week (14 by default) and each week is its own lecture, so it shows on everyone's Home screen on the day and under *Coming up* before. When it is over the lecturer gets a report of who joined the classroom but did not check in. Worked out on the phone from what is saved online, so it needs no extra setup |
| Lecturer's dashboard | Real for a real account's classrooms: the students and what they checked in, from any phone. Demo and MOE classrooms show only what was checked in on the same phone |
| GPS check | Uses real GPS. Blocks far-away locations. Fake GPS is detected only by the Android app, not the web app. Unsure results are Pending. It cannot tell rooms or floors apart |
| Campus Wi-Fi check | **Not built** |
| MC letters and records | Saved on that phone only |

## 4. Learn the code

| Folder | What is inside |
|---|---|
| `src/app` | Screens (each file is one screen; `_layout.tsx` files set up navigation) |
| `src/logic` | The rules: class code, class links, location check, check-in, records, dates, the checks for registering and signing in (`online-account.ts`), how classrooms are saved online and kept the same on every phone (`online-classrooms.ts` and `sync-engine.ts`), and how attendance is saved online (`online-attendance.ts`) |
| `src/hooks` | Small helpers for screens, including the one that runs the background sync (`use-online-sync.ts`) |
| `src/data` | Data types, sample data and `store.tsx` (what the screens read and change) |
| `src/backend` | The online service (Firebase): register, sign in, and read and write the database, with plain web requests |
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
5. Use the new **MatrixSpace** icon. Register with your matric no. (or sign in, if you already registered), or use a demo account. Lecturers set the hall there. Allow location, with *Precise Location* on.

**iPhone tip:** a link tapped in WhatsApp opens in Safari, and the Home Screen app keeps its own separate data.
Easiest: add the app to the Home Screen first, then **copy** the classroom link and paste it into *Join a classroom* on the Classes tab.

It needs internet to open. It is not an App Store app.

`.github/workflows/web-app.yml` publishes it with GitHub Pages on every change to `main`.
One-time setting: *Settings → Pages → Build and deployment → Source: **GitHub Actions***.
`npm run build:web-app` builds the same files into `dist-web/`.

**It is a public demo:** anyone with the link can open it. What people type stays on their own phone, except real accounts
(number, name, role and class), a real lecturer's classrooms and the students who joined them, which are saved online.
Do not use it for real attendance, because the demo accounts can be read in the code and anyone with a classroom link can work out its codes.
A real app needs a privacy policy first (MC letters, location and matric numbers are personal data).

### Online accounts (Firebase)

People register with a **matric no.** (students) or their own **lecturer code** (lecturers) and a password. The server remembers them, so they can sign in on any phone.
It uses Google's **Firebase** on the free *Spark* plan (no card): *Authentication* checks the password, and a *Realtime Database* keeps the profile
(number, name, role and class). The app talks to Firebase with plain web requests (`src/backend/firebase.ts`), so nothing extra is installed.

**How it works.**

- Firebase signs people in by email, so a matric no. is turned into a made-up address, `<matric no.>@matrixspace.example`. Nothing is ever sent to it.
- *Register* creates the Firebase account and saves the profile at `profiles/<account id>`. *Sign in* on another phone reads it back.
- The phone keeps a sign-in token, never the password. If the account is removed in the Firebase console, the phone signs out by itself.
  With no internet, a phone that is already signed in stays signed in.
- A **lecturer** registers with their own **lecturer code**, exactly like a student uses a matric no. (it is saved in the same place, `matric`, and is the name they sign in with).
  There is no shared secret code any more, so there is nothing to hand out, change or keep out of the repository.
  (Older copies of the app also sent a `lecturerCode` field. The rules still allow it so those copies keep working, but it is not checked.)
- Each person can read and write only their own profile.
- A lecturer's **classroom** is saved at `classrooms/<id>`. Only that lecturer can change it. Anyone who is signed in and knows the id can read it: the id in the short link is what lets a student see the classroom before joining.
- A student who joins is saved at `members/<id>/<account id>` (name, matric no., class, copied from their own profile, which the rules check). Only that classroom's lecturer can read the list.
- `userClasses/<account id>/<id>` is each person's own list of classrooms, so a new phone can find them. Nobody can read another person's list.
- The phone saves every change first and sends it a moment later. Each change adds 1 to the classroom's version number (`rev`): a phone that sees a bigger number on the server takes the server's classroom, one that sees a smaller number sends its own.
  So **do not change the same classroom on two phones at the same time**. The one with more changes wins and the other's changes are lost.
- **Attendance** is saved in two places. `sessions/<id>/n<lecture number>` says whether attendance is `open` or `closed`: only that classroom's lecturer can change it, and the lecturer and the students who joined can read it.
  `attendance/<id>/n<lecture number>/<account id>` is one student's check-in (present, or pending until the lecturer decides, a note and the time).
  A student can write only their own, only while attendance is open, and cannot change one the lecturer has already decided. The lecturer can read and change every student's.
  Nobody is saved as absent by the app: a student with no check-in is absent once attendance has ended or the lecture time is over. The report is worked out from this and from `members`, so it needs no place of its own.
  Every one of these goes to the server first; the phone only shows it as done when the server said yes.
  The lecture page (lecturer) and the check-in page (student) ask the server every 4 seconds, and everything else every 45 seconds.
- Lectures are saved under a number that is never used again (even after a lecture is removed), so a new lecture never inherits an old one's attendance.
  A weekly lecture is saved as separate lectures, one per week and seven days apart, so every week has its own number and its own attendance. The rules did not have to change for this.
  A student who joins later than the first weeks shows as absent for the weeks before they joined, because the server does not record when someone joined.
- MC letters are not online yet (section 6).

**One-time setup** (about 10 minutes, with any Google account):

1. <https://console.firebase.google.com> → *Create a project* (Google Analytics can stay off). Then *Project settings → Your apps → Web (`</>`)* and register an app. Copy the `apiKey`.
2. *Build → Authentication → Get started → Sign-in method → Email/Password → Enable.* Leave *Email link* off.
3. *Build → Realtime Database → Create database.* Pick a location near you (for example Singapore) and start in **locked mode**.
4. *Realtime Database → Rules:* paste the whole of `database.rules.json` (there is nothing in it to change) and press **Publish**.
   **Whenever a new version of the app changes `database.rules.json`** (like the ones that put classrooms and then attendance online, or took away the shared lecturer code), paste the new file again and Publish.
   Until you do, sign-in keeps working but classrooms or attendance do not save, and the app says "the database rules may need updating".
   (Rules from before the shared lecturer code was removed still ask for it, so a lecturer cannot register with the newest app until the newest rules are published.)
5. In `src/constants/config.ts` set `FIREBASE_API_KEY` and `FIREBASE_DATABASE_URL` (the address at the top of the *Data* tab).
   Both are **public** settings, not secrets: every copy of the app contains them. The rules are what keep the data safe, so never leave the database in *test mode*.
6. Commit and push. The web app is published again in about a minute.

To build one copy without the online sign-in (demo accounts only), set `EXPO_PUBLIC_FIREBASE_API_KEY=off` when you build. The same variable and `EXPO_PUBLIC_FIREBASE_DATABASE_URL` can replace the two values for one build.
Do not turn on **App Check** enforcement for this project: the app does not send App Check tokens, so its requests would be refused.

**If a message comes up.** *"Sign-in is not switched on in Firebase yet"*: step 2 was skipped.
*"the database rules may be missing or wrong"*: step 4 was skipped, or the rules were not published.
*"The server refused to save your classrooms …"* or *"The server refused to share attendance … the database rules may need updating"*: the rules from the newest `database.rules.json` were not published yet (step 4).
*"The server did not allow that. Open the classroom page and wait a moment so it is saved online …"*, when starting attendance: the classroom is not saved online yet (wait a few seconds, check the internet), or step 4 was skipped.
*"The app’s Firebase key was refused"*: the `apiKey` in step 5 is wrong or was restricted.
*"Could not reach the server"*: check the internet connection.

**A person forgot the password.** There is no "forgot password" email, because the address is made up, and the Firebase console can only *send* a reset email, so it cannot help here.
In *Authentication → Users*, open the person's `<matric no.>@matrixspace.example` row, choose **Delete account**, and ask the person to register again with the same number and a new password.
(Their old entry under *Realtime Database → Data → profiles* is now unused. It is safe to leave or delete.)

**What it does not do (yet).**

- Matric numbers and lecturer codes are **not** checked against an official list. Whoever registers a number first has it, so someone could register another student's matric no. or another lecturer's code. The fix is to delete that account.
  Checking them properly needs a list from the college.
- **Anyone can register as a lecturer**, because the rules no longer ask for a shared code. A pretend lecturer can only make and run classrooms of their own and see the students who join those:
  only a classroom's own lecturer can change that classroom, start or end its attendance, or read its student list, so real classrooms stay safe.
  If someone pretends, delete their account in the Firebase console (as for a forgotten password).
- *Account → Erase everything on this phone* clears the phone only. The account and its classrooms stay online, and signing in again brings the classrooms back.
  Changes that were not saved online yet and MC letters are lost. Attendance of a real account's classrooms comes back from the server.
- A classroom cannot be deleted yet (the rules do not allow it, and the app has no button for it).
- Anyone who is signed in and learns a classroom's id can read the classroom, including the secret that makes its attendance codes. The id is only in the link, which the lecturer chooses to share.
- The code that students type for attendance is still worked out and checked on the phone, so a determined student can cheat, for example by working the code out from the secret and sending a check-in that skips the location check.
  A real fix has to run on a server (section 6). What the server does check: only the classroom's lecturer starts or ends attendance, only a student who joined can check in, only for themselves and only while attendance is open.
- The free plan has limits and no support. That is plenty for one class, but check them before using it for a whole college.
- This is a school project, not a security-audited system. Do not store anything more sensitive than names and matric numbers.

### Optional: sign in with a real MOE (DELIMa) account (switched off)

DELIMa gives students and teachers a Google Workspace for Education account, for example `name@moe-dl.edu.my`.
The web app can sign people in with it, but **this is switched off** (`GOOGLE_CLIENT_ID` is empty in `src/constants/config.ts`).
While a Google Cloud project is in *Testing*, only people you list as test users can sign in, and *Publishing* needs a website address you own,
so this does not work for a whole class on a free GitHub Pages address. The code stays in case you get a domain later.
Until you add a Google Client ID the button stays hidden.

**How it works.** *Sign in with MOE account* sends the person to Google's own sign-in page, so MatrixSpace never sees the password.
Google sends back a signed note (an "ID token") with the name and email. The phone checks the note: Google's signature, that it was made
for this app, that it is fresh and was started by this phone, and that the account belongs to `moe-dl.edu.my` or `moe.gov.my`
(change `moeDomains` in `src/constants/config.ts`). No server of ours is involved, and only the name and email are kept, on that phone.
*Account → Erase everything on this phone* removes them. The code is in `src/logic/google-token.ts` (the checks) and `src/logic/google-sign-in.web.ts`.

Google does not know who is a student or a lecturer, or which class someone is in. So the first time, the person chooses *Student*
(and types the class, for example F4T17) or *Lecturer*. **Nobody checks that a "lecturer" really is one.** That needs an official list, which only a server can hold.

**One-time setup** (free, about 10 minutes):

1. Open <https://console.cloud.google.com> with any Google account and create a project called MatrixSpace.
2. *Google Auth Platform* (or *APIs & Services → OAuth consent screen*) → *Get started*: app name MatrixSpace, your email, audience **External**, contact email.
3. In *Data Access* keep only the basic permissions `openid`, `email` and `profile`. They need no Google review.
4. *Clients → Create client* → type **Web application**. *Authorised JavaScript origins*: `https://waikangloh-cloud.github.io`.
   *Authorised redirect URIs*: exactly `https://waikangloh-cloud.github.io/Matrix/` (with the last `/`).
5. In *Audience*, press **Publish app**. While it says *Testing*, only people you list as test users can sign in.
6. Copy the **Client ID** (it ends with `.apps.googleusercontent.com` and is not a secret) into `const GOOGLE_CLIENT_ID = '';` in `src/constants/config.ts`.
   Never create or paste a client *secret*.
7. Commit and push. GitHub publishes the new web app in about a minute.

Test with a real school account in **Safari** first, then in the Home Screen app.

**If the school blocks the app.** A school's Google administrator decides which outside apps its accounts may use, and is often strict for students.
The sign-in then ends with a message from Google such as `admin_policy_enforced` or `access_not_configured`. Nothing in this app can get around that:
the school's IT admin has to allow your Client ID (Admin console → Security → Access and data control → API controls → App access control).
Ask the school, or use the demo accounts for the assignment.

**iPhone Home Screen app.** Google may open in its own window, which cannot hand the answer back to the app. If so, that window shows *Copy code*:
tap it, tap *Done*, open MatrixSpace and paste the code into *Paste your sign-in code* (tap *I have a sign-in code* if you do not see the box).
The code works once, for a few minutes, and only in the app that started the sign-in. Signing in from Safari needs no copying.

**Not covered:** the Android app and the preview page do not have this sign-in.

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

## 6. Next step: put everything on the server

Accounts, classrooms, join links and attendance are online now (see *Online accounts* in section 5). The next step, with its own database rules to publish:

1. **MC letters:** saved online. Photos cannot use Firebase Storage on the free plan, so they would be shrunk and saved in the database.

After that: an official list from the college (who is really a lecturer, which class a student is in, so nobody can simply choose to be one),
attendance codes made and checked on the server (so the secret never leaves it), and a campus Wi-Fi check.
The functions in `src/data/store.tsx` are the place to change: the screens only talk to them.
