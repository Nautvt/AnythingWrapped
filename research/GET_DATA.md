# How to get your data

For the AI: explain **only the one the user picked**, for their phone or computer. Give the steps one by one and link the help page.

- Menus change. Checked on 3 December 2026. If it looks different on their screen, open the help page first. **Never make up a button.**
- Button names here are in English. Writing in another language? Give the English name too, and the link to the help page. A name you translated yourself may be wrong.
- The user does the steps. Don't ask for passwords, and don't log in for them.
- Ask for the smallest export that works: one chat, one calendar, no photos.
- Chats, mail and health are private. Say before they share it: "I will see this file. The finished wrapped only shows what you approve."
- A file can be big. With a terminal, read it there and don't print it all.

| I want a wrapped of | Go to |
|---|---|
| A chat | [WhatsApp](#whatsapp) |
| Steps, runs, rides | [Steps and sport](#steps-and-sport) |
| Work | [Email](#email), [GitHub and git](#github-and-git), [Calendar](#calendar), [Other work data](#other-work-data) |
| Music | [Spotify](#spotify) |
| Money | [Bank](#bank) |

## WhatsApp

| Where | Steps |
|---|---|
| iPhone | Open the chat. Tap the name on top. **Export chat**, **Without media**. Choose where to save it, such as Files |
| Android | Open the chat. Menu (three dots), **More**, **Export chat**, **Without media**. Choose where to send it |
| WhatsApp Web | Open the chat. Menu, **Export chat**. All messages or your own dates. **Export** |

- You get a text file, or a ZIP with a text file.
- No export button, or it is blocked? Then someone turned on **Restricted chat** or **Advanced chat privacy**. Respect that. Pick another chat, or ask them.
- A long chat can be cut off. So check the first date in the file. *(The limit is on no official page.)*
- Other people are in it too. Read `research/types/messages.md`.

Help: [iPhone](https://faq.whatsapp.com/1180414079177245/?cms_platform=iphone&lang=en), [Android](https://faq.whatsapp.com/1180414079177245/?cms_platform=android&lang=en), [Web](https://faq.whatsapp.com/1180414079177245/?cms_platform=web&lang=en), [blocked chats](https://faq.whatsapp.com/715385484388016/?cms_platform=android&lang=en)

## Steps and sport

| Where | Steps |
|---|---|
| iPhone, Apple Watch | Health app. **Summary**, your picture or initials, **Export All Health Data**. Choose where to save it |
| Samsung Health | More options, **Settings**, **Download personal data**, **Download**. Look in My Files, Downloads, Samsung Health |
| Google Health (was Fitbit) | [takeout.google.com](https://takeout.google.com). Select only **Google Health**. Create the export |
| Google Fit | [takeout.google.com](https://takeout.google.com). Select only **Fit**. Create the export. Usually the same day |
| Strava | Website. Settings, **My Account**, under "Download your account" **Get Started**, **Request download**. By email, can take a few hours |
| Garmin | Garmin's account page, **Export Your Data**, **Request Data Export**. By email, count on two days. *(Not checked: the page did not open.)* |

- The Apple file is big and is XML, a kind of text. It holds **all** health data, also heart rate and sleep. Use only what the user asked for.
- **Count steps once.** A phone and a watch both count the same walk. Use one source per moment, and say which in `how`.

Help: [Apple](https://support.apple.com/guide/iphone/share-your-health-data-iph5ede58c3d/ios), [Samsung](https://www.samsung.com/us/support/answer/ANS10001379/), [Google Health](https://support.google.com/fitbit/answer/14236615?hl=en), [Google Fit](https://support.google.com/fit/answer/3024190?hl=en), [Strava](https://support.strava.com/en-us/articles/15401919-how-do-i-export-my-strava-data), [Garmin](https://support.garmin.com/en-US/?faq=W1TvTPW8JZ6LfJSfK512Q8)

## Email

Is it a work account? Ask the user if their employer allows it.

| Where | Steps |
|---|---|
| Gmail | [takeout.google.com](https://takeout.google.com). Select only **Mail**, and only the labels you need. Create the export. Usually the same day |
| Outlook, new | Settings, **Files**, **Export** |
| Outlook, classic | **File**, **Open & Export**, **Import/Export**, as a `.pst` file. Only the past year is included, unless you change that |

- The export holds the full text of every mail. For a wrapped you only need date, sender, receiver and subject. **Read only those**, unless the user says otherwise.

Help: [Gmail](https://support.google.com/accounts/answer/3024190?hl=en), [Outlook.com](https://support.microsoft.com/en-us/office/export-your-outlook-com-mailbox-791e36bc-fa89-4166-a157-0d2155563368), [classic Outlook](https://support.microsoft.com/en-us/office/export-emails-contacts-and-calendar-items-to-outlook-using-a-pst-file-14252b52-3075-4e9b-be4e-ff9ef1068f91)

## GitHub and git

**One project.** In its folder. Ask which year and which author:

```bash
git log --all --since=2026-01-01 --date=iso-strict --pretty=format:'%H%x09%ad%x09%an%x09%s' --numstat > commits.tsv
```

**All your work on GitHub in the past year.** Needs the `gh` program, signed in by the user:

```bash
gh api graphql -f query='{viewer{contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}}}}' > github.json
```

**Without a terminal:** GitHub, Settings, Account, **Start export**. You get a link by email that works for 7 days.

- Save both files in `work/`. Private or work code? Names of projects and commit texts can be secret. Ask before showing them.

Help: [git log](https://git-scm.com/docs/git-log), [gh api](https://cli.github.com/manual/gh_api), [GitHub export](https://docs.github.com/en/get-started/archiving-your-github-personal-account-and-public-repositories/requesting-an-archive-of-your-personal-accounts-data)

## Calendar

| Where | Steps |
|---|---|
| Google, on a computer | Settings, **Import & export**, **Export**. You get a ZIP with one `.ics` file per calendar. A work admin may block it |
| Outlook on a computer | Select the calendar. **File**, **Save Calendar**. Choose dates and detail |

- Don't use "Publish" in Outlook.com. That shares the calendar with others.

Help: [Google](https://support.google.com/calendar/answer/37111?hl=en), [Outlook](https://support.microsoft.com/en-us/outlook/export-an-outlook-calendar-to-google-calendar)

## Other work data

Sales, support tickets, hours, orders, website visits: most programs have **Export** or **Download as CSV** near a list or report. Ask which program it is, and look up its help page.
Company numbers: ask if the user may share them before you make a link.

## Spotify

Account page on the website, **Account Privacy**, **Download your data**. Choose one:
- **Account data:** the past year.
- **Extended streaming history:** everything since you joined. Takes longer.

You get an email with a ZIP of JSON files. It can take days. *(How many is on no official page.)*

Help: [request it](https://support.spotify.com/us/article/data-rights-and-privacy-settings/), [what is in it](https://support.spotify.com/us/article/understanding-your-data/)

## Bank

Every bank is different. Look in the bank's website, at your payments, for **Export** or **Download**, and choose CSV. Remove your account number from the file if you like: a wrapped doesn't need it.
