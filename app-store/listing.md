# App Store listing

Everything to copy into [App Store Connect](https://appstoreconnect.apple.com) for the first version of Fiala.
Screenshots are in `app-store/screenshots`. Google Play's version is in `app-store/google-play.md`.

This is written for the **store build** (`npm run native:sync:store`): the plain converter is in; Fiala Plus, vial
guides, the mixing guide, the converter's blend mode and dose steps are not. If you ever submit the version **without**
the converter, leave out everything marked **(converter)** below, and screenshot 8.

## App information

| Field | What to enter |
|---|---|
| Name | `Fiala: Peptide Tracker` |
| Subtitle | `Dose log, vials & reminders` |
| Bundle ID | `com.getfiala.app` |
| SKU (only you see it) | `fiala-ios` |
| Primary language | English (U.K.) |
| Primary category | Health & Fitness |
| Secondary category | Reference |
| Price | Free |
| Privacy policy URL | `https://getfiala.com/privacy.html` |
| Support URL | `https://getfiala.com/support.html` |
| Marketing URL | `https://getfiala.com` |
| Copyright | `2026` and your company's registered name |

## Promotional text

```text
Log every dose, see what's left in each vial and get a reminder when the next one is due. No account, no adverts, and your log stays on your phone.
```

## Keywords

```text
glp-1,injection,medication,reminder,syringe,units,converter,schedule,site,rotation,glossary,weight
```

Without the converter, use:

```text
glp-1,injection,medication,reminder,syringe,schedule,site,rotation,glossary,weight,research,journal
```

## Description

The **CONVERT UNITS** paragraph is **(converter)**.

```text
Fiala is a calm, private place to keep track of peptides: what you've taken, what's due next and what's left in each vial. It also explains 151 compounds in plain English, including how strong the evidence is for each one.

YOUR DAY ON ONE DIAL
Open Fiala and see what's due today, what you've already taken and when the next dose is.

LOG A DOSE IN SECONDS
Record the amount, time and notes. Tap the body map to note the injection site, and see which sites you've used recently so you can rotate them.

REMINDERS WHEN IT'S TIME
Set up your schedule once and get a notification when each dose is due.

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
Fiala is for education and personal record-keeping only. It isn't medical advice, and it doesn't diagnose, treat or recommend doses. Many peptides in the library aren't approved for human use. Always talk to a qualified healthcare professional before starting, stopping or changing any treatment.
```

## Screenshots

Upload them in number order. `iphone-6.9-inch` is for the 6.9-inch slot and `iphone-6.3-inch` for the 6.3-inch slot; App
Store Connect shows which one it needs. To make them again after the app's design changes, see the top of
`scripts/app-store-screenshots.cjs`.

## App Review information

Sign-in required: **No**. The contact name, phone number and email are yours to fill in there; don't save them in this
file.

Notes for the reviewer. The **ABOUT THE CONVERTER** section is **(converter)**.

```text
Fiala is a personal log and reference library. There is no account or sign-in, and every feature is available straight away. There is nothing to buy in the app.

WHAT IT DOES
- Track tab: the user logs doses, vials, schedules, measurements and side effects. All of it is stored on the device.
- Library tab: educational summaries of 151 compounds. Every entry states its regulatory status (for example "FDA-approved drug" or "Research compound") and has a "Sources" section with links to the official labels, regulators and studies it was checked against. Entries also link to searches of PubMed and ClinicalTrials.gov, plus DailyMed and the UK electronic medicines compendium for approved medicines.
- Library tab, "Stacks & blends": five pages about combinations people come across online or in trials, such as GLOW, KLOW and CagriSema. Each explains what is in it, how weak or strong the evidence is, the risks and whether it is approved. Where a page lists the contents of a typical vial, that describes the label. It is not a dose.
- News tab: a public list of headlines downloaded from getfiala.com. No user data is sent.

ABOUT THE CONVERTER (Convert tab)
The converter changes a dose that the user's clinician has already prescribed into units on a U-100 insulin syringe. The user types all three numbers: the amount in the vial, the water added and the prescribed dose. The result is concentration arithmetic only.
- It does not calculate, suggest or adjust a dose.
- It does not ask for age, weight, condition or any other patient information.
- It is not linked to any named drug.
- The screen tells the user to enter the dose their clinician has prescribed and that the tool does not recommend doses.
To try it: open Convert and enter 10 mg, 2 mL and 250 mcg. The result is 5 units.

WHAT IT DOES NOT DO
The app does not sell or supply any product, and does not link to sellers. It does not diagnose or recommend treatment. On first launch the user must confirm they understand it is not medical advice.

NOTIFICATIONS
Dose reminders are local notifications, scheduled on the device from the user's own schedule.
```

## Questions Apple asks

Only you can answer these, because you're declaring that they're true. This is what the app does today.

**App privacy: "Data Not Collected".** The app has no accounts, analytics or advertising, and nothing the user enters is
sent anywhere. Its one download is the news list.

**Age rating.** Say **frequent** for *Medical or Treatment Information*, because the library is about medicines. Say no to
user-generated content, web browsing, gambling, contests, violence and adult content.

**Encryption.** The app uses only the standard encryption built into iPhones (HTTPS). It already tells Apple so
(`ITSAppUsesNonExemptEncryption` in `Info.plist`), so uploads shouldn't stop to ask.

**Regulated medical device.** Get proper advice before answering this one. Fiala describes itself as record-keeping,
education and unit conversion, but whether the converter makes it a medical device in the UK, EU or US is a legal question.
Apple requires an answer because of the category and the medical content.

**EU trader status.** If you're a trader, Apple shows your address and contact details on the EU product page. You can
leave the EU out of the first release instead.

## What Apple may object to

| Rule | Why | What to do |
|---|---|---|
| 1.4.2, drug dosage calculators | They must come from an approved body, such as a drug manufacturer, hospital or pharmacy | Reply with the converter notes above. If they still refuse, submit the version without it (`npm run native:sync:no-converter`) |
| 1.4.1, medical information | Reviewers may want a source for each claim. Every library entry has a **Sources** section, straight after the evidence, with links to the official labels, regulators and studies its main facts were checked against, plus the month of the check. "How the library is written and checked" says no doctor or pharmacist has reviewed it | Open a few source links on the day you submit, in case a page has moved |
| 5.1.1(ix), regulated fields | Healthcare apps should come from a company, not a person | Use a company developer account |
