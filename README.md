# Class Squad

A small web app for a teacher who runs research classes in small groups ("squads" of 3–4).
She collects student details through a Google Form, and the app helps her:

- **import** the responses (Excel/CSV upload, or live sync from the Google Sheet)
- **make squads automatically** from domain, research level and shared free time
- **plan classes** for each squad (weekly, in one click)
- **mark attendance, scores and notes** for every class
- **track each student's research journey** (Joined → Topic picked → … → Published)
- **see quick stats** on the home screen and download an Excel report

It also supports **multiple cohorts** (each with its own students, squads and classes) and
is locked with a **password**.

**Where the data lives:** a Google Sheet ("Class Squad Data"). A small Google Apps Script inside
that sheet acts as the app's server: the website sends it changes, it checks the password and
writes them into the tabs **Cohorts, Students, Squads, Classes**. No paid server, no database bill.

There is also a "Try without signing in" mode that keeps data in the browser only (for demos).

---

## The registration form

All questions, types and options are in **[FORM.md](./FORM.md)**. Create the Google Form from it.
The app matches columns by keywords in the question titles, so keep those words.

## Connect the Google Sheet (one-time setup)

Already done for the current sheet. To set it up again (for example on the teacher's own Google account):

1. Create a Google Sheet. Open **Extensions → Apps Script**.
2. Replace everything in `Code.gs` with [`apps-script/Code.gs`](./apps-script/Code.gs). Save.
3. **Deploy → New deployment → Web app**. Execute as: *Me*. Who has access: *Anyone*. Click Deploy,
   then **Authorize access**. Google warns "Google hasn't verified this app". That's normal for
   your own script: **Advanced → Go to … (unsafe) → Allow**.
4. Copy the **Web app URL** (ends in `/exec`) into the `.env` file as `VITE_API_URL=...`.
5. **Project Settings (gear) → Script Properties → Add**: `APP_PASSWORD` = the teacher's password.
   To change the password later, edit this value. No redeploy needed.
6. Link the Google Form to the same sheet (form → Responses → Link to Sheets → existing spreadsheet).
   Then the app's **Setup → Pull form responses** imports new students into the selected cohort.

"Anyone" only means the link can be reached. Every request without the right password gets
`Wrong password.` back and no data.

If you change `Code.gs` later: **Deploy → Manage deployments → ✏️ → Version: New version → Deploy**
(the URL stays the same).

## Run it on your computer

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install      # download the libraries (once)
npm run dev      # start the app at http://localhost:5173
```

Sign in with the password, or use "Try without signing in" and **Setup → Add 10 sample students**.

## Put it online (free)

```bash
npm run build    # makes a "dist" folder with the finished website
```

Upload `dist` to any static host. Easiest options:

- **Vercel / Netlify / Cloudflare Pages**: connect this GitHub repo. Build command `npm run build`, output folder `dist`.
  The script link comes from `.env`, so nothing else to configure.

## How the auto-grouping works

1. Students are split by **domain** (optional).
2. Inside a domain, the app finds the **day + time** shared by the most students (e.g. Sat Evening).
3. Those students are split into groups of **4, then 3** (or 3 first, if chosen). 7 → 4+3, 10 → 4+3+3.
4. **Similar level** keeps people with close research/coding scores together.
   **Mixed level** spreads strong and newer students across squads.
5. Anyone who can't be matched stays in **"Waiting for a squad"** to be placed by hand.

You always see a preview before anything changes.

## Project structure

```
src/
  App.jsx              page switching and navigation
  index.css            all styling (the "sticker" look)
  lib/
    fields.js          reads form columns, turns a row into a student
    grouping.js        auto-grouping logic
    store.jsx          app data, cohorts, autosave to the sheet
    api.js             talks to the Apps Script (sign in, load, save)
    io.js              Excel/CSV import, Google Sheet sync, exports
    dates.js           date helpers
  pages/
    Dashboard.jsx      home: stats, up next, who needs a nudge, charts
    Students.jsx       student list, profile, add student
    Groups.jsx         squads, auto-grouping, plan classes
    Schedule.jsx       weekly calendar, attendance for a class
    Import.jsx         "Setup": cohorts, import, form responses, backup
    Login.jsx          password screen
  components/ui.jsx    small shared pieces (avatar, modal, etc.)
apps-script/
  Code.gs              the Google Sheet "server" (paste into Apps Script)
public/
  sample-responses.csv sample data in the same format as the form
```

## Tech

React 19 + Vite, [SheetJS](https://sheetjs.com) for reading and writing Excel files,
Bricolage Grotesque font. Google Sheets + Apps Script as the free backend.
