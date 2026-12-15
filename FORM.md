# Student Registration Form (Google Form)

Create these questions in Google Forms **with exactly these titles**. The app matches
spreadsheet columns by these titles, so small wording changes are fine but keep the key
words (e.g. "phone", "email", "research experience").

Turn on: *Settings → Responses → Collect email addresses: Off* (we ask it ourselves),
and link the form to a Google Sheet (*Responses → Link to Sheets*).

---

## Section 1 — About you

| # | Question title | Type | Required | Options / notes |
|---|---|---|---|---|
| 1 | Full name | Short answer | Yes | |
| 2 | Phone number (WhatsApp) | Short answer | Yes | Validation: Number, or regex `^[+0-9 ]{10,15}$` |
| 3 | Email address | Short answer | Yes | Validation: Text → Email |
| 4 | City / Country | Short answer | No | Helps with time zones / offline classes |

## Section 2 — Background

| # | Question title | Type | Required | Options / notes |
|---|---|---|---|---|
| 5 | You are a | Multiple choice | Yes | Student · Working professional |
| 6 | College / Company name | Short answer | Yes | |
| 7 | Degree and year / Job role | Short answer | Yes | e.g. "B.Tech CSE, 3rd year" or "Data Analyst" |
| 8 | Years of work experience | Dropdown | No | 0 · <1 · 1–2 · 3–5 · 5+ (students pick 0) |
| 9 | LinkedIn profile | Short answer | No | |

## Section 3 — Interests and level

| # | Question title | Type | Required | Options / notes |
|---|---|---|---|---|
| 10 | Primary domain of interest | Multiple choice | Yes | Machine Learning · Deep Learning · NLP / LLMs · Computer Vision · Generative AI / Agents · Data Science & Analytics · Robotics / IoT · Other |
| 11 | Research experience (0-5) | Linear scale 0–5 | Yes | 0 = never read a research paper · 1 = read a few papers · 2 = reproduced a paper/project · 3 = did a research project · 4 = wrote a paper draft · 5 = published a paper |
| 12 | Programming skill (0-5) | Linear scale 0–5 | Yes | 0 = no coding · 5 = build full projects alone |
| 13 | Have you published or submitted a paper? | Multiple choice | Yes | No · Working on one · Submitted · Published |
| 14 | What is your main goal? | Multiple choice | Yes | Learn how research works · Publish a paper · College project or thesis · Profile for MS/PhD · Job skills |
| 15 | Any topic or idea in mind? | Paragraph | No | |

## Section 4 — Availability

| # | Question title | Type | Required | Options / notes |
|---|---|---|---|---|
| 16 | Preferred days | Checkboxes | Yes | Monday … Sunday |
| 17 | Preferred time slots | Checkboxes | Yes | Morning (7-10 AM) · Afternoon (12-3 PM) · Evening (5-8 PM) · Night (8-11 PM) |
| 18 | Hours per week you can give | Multiple choice | Yes | 2-3 hours · 4-6 hours · 7+ hours |
| 19 | Preferred mode | Multiple choice | Yes | Online · Offline · Either |
| 20 | Friend you want to be grouped with | Short answer | No | Friend's full name, if any |

## Section 5 — Final

| # | Question title | Type | Required | Options / notes |
|---|---|---|---|---|
| 21 | How did you hear about us? | Multiple choice | No | Instagram · LinkedIn · WhatsApp · Friend · College · Other |
| 22 | Anything else we should know? | Paragraph | No | |
| 23 | Consent | Checkbox | Yes | "I agree that my details are used for class scheduling and progress tracking." |

---

## Why each field matters for grouping

- **Domain + research experience + programming skill** → students in a group are at a similar level and on the same topic.
- **Preferred days + time slots** → a group only forms if all members share one day+time.
- **Friend** → shown in the app so the teacher can keep friends together manually.
- **Goal + hours per week** → helps set the pace for each group.

## Getting the data into the app

1. **Excel/CSV**: in the Sheet, *File → Download → .xlsx or .csv*, then *Import → Upload file* in the app.
2. **Live sync**: in the Sheet, *File → Share → Publish to web → (responses sheet) → CSV → Publish*.
   Paste that link in the app's *Import* tab and press *Sync*. New responses are added, existing
   ones (same email or phone) are updated.
