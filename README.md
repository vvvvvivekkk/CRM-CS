# Class Squad

A small web app for a teacher who runs research classes in small groups ("squads" of 3–4).
She collects student details through a Google Form, and the app helps her:

- **import** the responses (Excel/CSV upload, or live sync from the Google Sheet)
- **make squads automatically** from domain, research level and shared free time
- **plan classes** for each squad (weekly, in one click)
- **mark attendance, scores and notes** for every class
- **track each student's research journey** (Joined → Topic picked → … → Published)
- **see quick stats** on the home screen and download an Excel report

It is **frontend only**: no server and no login. Data is saved in the browser (localStorage).

> ⚠️ Because data lives in one browser, use **Import → Backup file** regularly,
> and before switching laptops or clearing browser data.

---

## The registration form

All questions, types and options are in **[FORM.md](./FORM.md)**. Create the Google Form from it.
The app matches columns by keywords in the question titles, so keep those words.

## Run it on your computer

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install      # download the libraries (once)
npm run dev      # start the app at http://localhost:5173
```

To try it without real data: open **Import → Try it with 10 sample students**.

## Put it online (free)

```bash
npm run build    # makes a "dist" folder with the finished website
```

Upload `dist` to any static host. Easiest options:

- **Vercel / Netlify / Cloudflare Pages**: connect this GitHub repo. Build command `npm run build`, output folder `dist`.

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
    store.jsx          app data + saving to the browser
    io.js              Excel/CSV import, Google Sheet sync, exports
    dates.js           date helpers
  pages/
    Dashboard.jsx      home: stats, up next, who needs a nudge, charts
    Students.jsx       student list, profile, add student
    Groups.jsx         squads, auto-grouping, plan classes
    Schedule.jsx       weekly calendar, attendance for a class
    Import.jsx         upload, sync, backup, reset
  components/ui.jsx    small shared pieces (avatar, modal, etc.)
public/
  sample-responses.csv sample data in the same format as the form
```

## Tech

React 19 + Vite, [SheetJS](https://sheetjs.com) for reading and writing Excel files,
Bricolage Grotesque font. No backend.
