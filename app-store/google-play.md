# Google Play listing

Everything to copy into [Play Console](https://play.google.com/console) for the first version of Fiala. The App Store's
version is in `app-store/listing.md`.

This is written for the **store build** (`npm run native:sync:store`). If you ever submit the version **without** the
converter, leave out the **CONVERT UNITS** paragraph and screenshot 8.

## Store listing

| Field | What to enter |
|---|---|
| App name | `Fiala: Peptide Tracker` |
| App or game | App |
| Free or paid | Free |
| Category | Health & Fitness |
| Email | `support@getfiala.com` |
| Website | `https://getfiala.com` |
| Privacy policy | `https://getfiala.com/privacy.html` |
| App icon | `public/icons/icon-512.png` |
| Feature graphic | `app-store/feature-graphic.png` |
| Phone screenshots | `app-store/screenshots/android-phone`, in number order |

Leave the tablet screenshots empty.

### Short description

```text
Log doses, track vials and get reminders. 151 compounds in plain English.
```

### Full description

The first sentence under **IMPORTANT** is wording [Google asks for](https://support.google.com/googleplay/android-developer/answer/16679511)
from health apps that aren't medical devices, so keep it word for word. It's also you declaring that Fiala isn't a medical
device: get proper advice on that first (see "Regulated medical device" in `app-store/listing.md`).

```text
Fiala is a calm, private place to keep track of peptides: what you've taken, what's due next and what's left in each vial. It also explains 151 compounds in plain English, including how strong the evidence is for each one.

YOUR DAY ON ONE DIAL
Open Fiala and see what's due today, what you've already taken and when the next dose is.

LOG A DOSE IN SECONDS
Record the amount, time and notes. Tap the body map to note the injection site, and see which sites you've used recently so you can rotate them.

REMINDERS WHEN IT'S TIME
Set up your schedule once and get a notification for each dose. Allow "Alarms & reminders" for Fiala if you want them on the minute.

KNOW WHAT'S LEFT IN EVERY VIAL
Add a vial when you mix it. Fiala counts down the doses, estimates when it will run out and shows when to discard it.

A LIBRARY IN PLAIN ENGLISH
Look up what a compound is, how it works, known side effects, who should avoid it and its research stage. Each entry shows whether it's an approved medicine or still a research compound, and links to official databases such as PubMed and ClinicalTrials.gov.

CONVERT UNITS
Enter the amount in your vial, the water added and the dose you've been prescribed. Fiala shows what that comes to in units on an insulin syringe. It does the maths only and never suggests a dose.

SEE YOUR PROGRESS
Chart your weight and waist, and note side effects to talk through with your clinician.

PRIVATE BY DESIGN
There's no account and no advertising. Your log stays on your phone unless you choose to export or back it up.

IMPORTANT
Fiala is not a medical device and does not diagnose, treat, cure, or prevent any medical condition. It is for education and personal record-keeping only, and it never recommends doses. Many peptides in the library aren't approved for human use. Always talk to a qualified healthcare professional before starting, stopping or changing any treatment.
```

## App content

Only you can answer these, because you're declaring that they're true. This is what the app does today.

| Question | Answer |
|---|---|
| App access | Everything is available without signing in |
| Ads | No ads |
| Content rating | Health or reference app. Say yes if asked about references to medicines or drugs, and no to violence, sexual content, gambling and people messaging each other |
| Target audience | 18 and over |
| News app | No. The News tab lists study and regulator headlines, but news isn't what the app is for |
| Data safety | No user data collected or shared. [Google's rule](https://support.google.com/googleplay/android-developer/answer/10787469) is that data which stays on the phone doesn't count as collected. The app's one download is the public news list |
| Health apps | **Medication and treatment management**, and **Medical reference and education**. Tick the weight option too if it's offered |
| Medical device | Get advice first, as above |
| Government app, financial features | No |

## What Google may object to

| Rule | Why | What to do |
|---|---|---|
| [Unapproved substances](https://support.google.com/googleplay/android-developer/answer/16679511) | Google bans apps that promote or sell them, and that can include products regulators have warned about. The library covers many that aren't approved, and pages such as GLOW and KLOW are about blends sold online | Explain that Fiala is a reference: it sells nothing, links to no sellers, says plainly what isn't approved and lists the risks. If they still refuse, the blend pages are the first thing to take out |
| Health claims | They must match medical consensus | Point to the evidence and risk sections on each page |

## Accounts and testing

Use an organisation account. [Personal accounts](https://support.google.com/googleplay/android-developer/answer/14151465)
opened since November 2023 must first run a test with at least 12 people for 14 days in a row.
