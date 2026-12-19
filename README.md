# Bunkwise · B.Tech Attendance Calculator

Know exactly when you can skip a class, and when you really can't.

Bunkwise is a free, no-sign-up attendance calculator for B.Tech students at IITs, NITs, IIITs, BITS, GFTIs and top state and private colleges. It runs fully in the browser, works offline, and keeps every number on the student's own device.

## Features

- **Animated intro** and a 5-step setup that only asks what students actually know: college, branch, semester, and per subject either *attended & held*, *missed & held*, *portal % & held*, or *start fresh*.
- **College directory**: 23 IITs, 31 NITs, 30 IIITs, all 3 BITS campuses, GFTIs and well-known state/private colleges, with search and filters.
- **Branch-wise, semester-wise subject lists** for 16 branches (CSE, IT, AI & DS, M&C, ECE, EE, ME, CE, Chemical, Metallurgy, Aerospace, Biotech, Engineering Physics, Instrumentation, Production, Mining), plus a BITS-style first year. Students tick, rename, add or remove subjects to match their own timetable.
- **Subject-wise and net attendance**: net by total classes or credit-weighted.
- **Bunk calculator**: how many classes you can skip in a row, or how many you must attend to get back to the minimum.
- **Alerts** for subjects below the minimum, on the edge, or running out of skips, plus an optional daily browser notification.
- **Today list** from your weekly timetable: Present / Absent / Medical-duty leave / Cancelled in one tap, with undo.
- **Bunk simulator**: try "skip 3 here, attend 2 there" and see the result before you commit.
- **Trip / leave planner**: pick dates and see exactly which classes you'd miss and what happens to each subject.
- **End-of-semester forecast**: classes left until the last teaching day (minus holidays), best and worst case, and how many you can still skip.
- **Buddy assistant**: ask in plain English ("can I skip 2 DBMS classes?", "can I bunk Friday?", "which subjects are below 75?"). It is rule-based and runs on the device, so it answers instantly and only from the student's own numbers. If it can't calculate something (college rules, grades, CPI), it says so instead of guessing.
- **Per-subject minimum %** override, medical/duty leave counting toggle, credits.
- **Record**: 12-week heatmap, streak of absence-free days, full history.
- **Backup & share**: JSON export/import, CSV export, and a shareable attendance image.
- **Dark and light themes**, mobile bottom navigation, keyboard shortcuts (H, S, T, P, B, R, G), installable PWA with offline support.

## Run it

It's a static site with no build step.

```bash
python3 -m http.server 8080
# open http://localhost:8080
```

To host it, enable GitHub Pages on this repository (Settings → Pages → deploy from branch, root folder) or drop the folder on any static host.

## Project layout

```
index.html              App shell
css/styles.css          All styling
js/app.js               Screens, onboarding, alerts, planner, settings
js/calc.js              Attendance maths
js/assistant.js         Buddy, the on-device assistant
js/store.js             Local storage, backup validation
js/data/colleges.js     College directory
js/data/curriculum.js   Branch and semester subject templates
sw.js                   Offline cache
```

## About the data

**Official subject lists.** For 42 colleges and 214 branches (IIT Madras, Delhi, Bombay, Roorkee, Guwahati, Kharagpur, BHU, Indore, Hyderabad; 20 NITs; IIIT Hyderabad, Delhi, Bangalore, IIITDM Kancheepuram; all 3 BITS campuses; DTU, Thapar, PEC, BIT Mesra, IIEST, CEG Anna University, COEP, VJTI, Manipal), the app loads the exact semester-wise course list from that college's own published curriculum, with course codes, credits, the source link and batch, and an elective picker. See [COVERAGE.md](COVERAGE.md) for the full list.

Everything else falls back to standard branch templates. Students can always tick, rename, add or remove subjects, because batches and electives differ.

**Adding a college.** Write a text file in `data/raw/` (see any existing file for the format), then run:

```bash
python3 tools/build_curricula.py data/raw data/curricula
```

Attendance rules differ by institute too. The default minimum is 75% and can be changed. The college portal and academic office always have the final word.
