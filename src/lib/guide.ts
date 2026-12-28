/**
 * The User Guide's content. Every rule here was read from the code that enforces it, not from a brief:
 * marking from backend/app/soc.py (`grade`, `lab_summary`), order, first answer, restart, certificates and settings
 * from backend/app/main.py. If either file changes, change this one.
 *
 * `md` is the markdown subset components/md.tsx reads: paragraphs, lists, tables, **bold**, `code`. No links.
 */

export interface GuideSection { id: string; title: string; md: string }

/** What each menu item is for, keyed by nav id (components/app/nav.ts). An item with no line here is skipped, not invented. */
export const MENU_HELP: Record<string, string> = {
  dashboard: "Your next step, your progress and your score by alert type.",
  desk: "Where you do the work: every chapter's reading and task. You will spend most of your time here.",
  calendar: "Sixteen weeks from the day you signed up, as a suggested pace. It never locks anything. A task opens when the earlier tasks of its tier are submitted.",
  submissions: "Every task, by state, with its steps and, once submitted, its score.",
  library: "Sigma detection rules named in the chapters. Nearly all are marked experimental, and none is tuned for a real environment.",
  badges: "Badges worked out from your task record each time you open the page. No person awards them.",
  certificate: "One certificate per tier, once every task in the tier is passed, with a link anyone can check. SOC 101 also needs its capstone and its L1 triage exam passed.",
  cv: "A CV section compiled from the tasks, the capstone shift and the L1 triage exam you have passed.",
  career: "The SOC career ladder, and which chapters prepare which part of the L1 job.",
  certification: "External certifications a new analyst commonly takes, with links to the issuers. SOC Mentor issues none of them.",
  reports: "Totals worked out from your answered steps.",
  jobs: "Role profiles matched against your passed tasks, and live job-site searches. Not job listings.",
  guide: "This page.",
  settings: "Your name, your password, a download of your data, and account deletion. Reached from the account menu.",
  lab: "An optional lab on your own computer: install Wazuh, load the practice alerts and write searches over them. Not marked.",
};

export const SECTIONS: GuideSection[] = [
  {
    id: "what",
    title: "What SOC Mentor is",
    md: `SOC Mentor teaches alert triage, the work of a first-level (L1) SOC analyst. It has 25 chapters in two tiers:

- **SOC 100 · Bridge**, 8 chapters: what you need before a first shift. Logs, Windows, Linux, networking, identity, the tools, and getting the first job.
- **SOC 101 · Triage**, 17 chapters: the L1 job itself. The first ninety seconds, the seven-step triage loop, verdict language, why alerts lie, evidence capture, the Big Six playbooks, two chapters on AI threats, SIEM mechanics, ticket writing, MSSP triage and surviving the floor.

Every chapter has a reading and a task. Each step of the task is checked automatically, the moment you answer, against an answer key. Each task has an id such as T5.1 and a title.

Three things to know before you start:

- **No person reviews your work.** Written answers may be marked by an AI model, and the mark says so. Everything else is marked against an answer key. An answer key gives the same score every time; a written answer may not.
- **There is no live SOC range.** The alerts and logs are written for this platform and shown on the page. They use made-up hosts, users and \`.example\` domains.
- **Volumes 2 to 4 are not built.** Some chapters point ahead to them. Those chapters do not exist here yet.`,
  },
  {
    id: "desk",
    title: "The Working Desk",
    md: `The desk is arranged as **week → task → steps**.

1. Pick a week from the strip at the top. Weeks 1 to 4 are SOC 100 and weeks 5 to 16 are SOC 101.
2. Open a task. Its id and title are on the week's list, for example T5.1. The task's page lists its steps, one line each.
3. Read the chapter. The reading is the first step and carries no points.
4. Work the task steps in order. A step opens in a window: its evidence (an alert, a table, log lines or a note) is on the left and your answer is beside it on the right. On a phone a switch at the top moves between the two. **Read first** names where the step's facts are.
5. Press Check my answer. Your first answer is final. The step then shows the right answer and the reason for it.
6. Reply to the task's message in Mail. One message arrives part way through, and it has its own row in the step list. It holds the next step until you answer it, and your reply is worth 10 points.
7. When every step and your reply are done, press Submit. Submitting seals the task and releases your score.

On every step, **Show me how** walks you through it: what to do, where the facts are (it waits while you open each place yourself), one practice question that is not marked and can be tried again, then where to finish. It never opens anything for you and never touches your answer. It starts by itself the first time you open each step; close it with × or Escape, and press its button to run it again, as often as you like. Beside it, **Step help** gives what to do, a **Why** note and up to two **Hints**, one at a time. A hint never gives the answer and costs no points. The toolbar at the foot is your workstation. Each name on it is an application, and each window shows which one it belongs to:

| Application | What opens |
|---|---|
| **Queue** | The task's alerts side by side, and the handover notes. |
| **Logs** | The machine, network, sign-in and email records your steps have given you. It is not a live search. |
| **Threat Intel** | Intel and sandbox records, rule notes, the Detection Library and the ATT&CK reference. |
| **Client Records** | The client's file: what is approved, expected or scheduled. |
| **Service Desk** | Tickets others wrote, your own notes and the defang helper. In SOC 100, which has no tickets, it is called **Notes**. |
| **Runbooks** | The chapter reading, the playbooks and the **Glossary** for SOC terms. |
| **Mail** | Messages about your tasks, and your reply. |

The evidence applications hold what you have reached so far. Use them before you answer. Where a screen lets you run a search for real, it is called **SIEM**. **Home** takes you to your tasks and scores. **Desk guide**, the last cell, opens this guide beside your work and can show the first-visit tour again.

Inside a task the order is fixed: you cannot answer step 4 before steps 1 to 3. Between tasks, a task opens when every earlier task of its tier is submitted, whether or not it was passed. SOC 100 and SOC 101 are separate: SOC 101 does not need SOC 100. The Calendar gives a suggested pace and never locks anything.`,
  },
  {
    id: "steps",
    title: "The seven kinds of step",
    md: `| Kind | What you do | How it is marked |
|---|---|---|
| **Read** | Read the material and confirm. | No points. |
| **Choose one** | Choose one option. | All of the step's points for the right option, none for any other. |
| **Tick all** | Tick every option that applies. | Each right tick earns an equal share of the points. Each wrong tick cancels one right tick. The score never goes below zero. |
| **Fill in** | Type a short value in each field. | The points are split equally between the fields. Capitals and extra spaces are ignored. Otherwise the value must match the answer or one of its accepted spellings. |
| **Verdict** | Give a verdict on the alert, say whether you escalate, and tick the ATT&CK techniques. | The verdict is worth half the points, the escalate decision a fifth, the techniques three tenths. |
| **Write** | Write text, such as a ticket, a handover or a tuning note. | Checked for length, then marked by an AI model or, when it is off, for the facts it must contain. See below. |
| **Search** | Type a search over the step's table, run it and read the rows it returns. | Your search is run and its rows are compared with the rows the key expects. Exactly those rows earn all of the step's points, however the search is written. Any other set earns none. |

**Verdicts.** There are four: TP true positive, BTP benign true positive, FP false positive, IND indeterminate (not enough evidence to say).

**When L1 may close a true positive.** L1 escalates every true positive, except one that a control already stopped, with no user action and nothing left to contain. L1 closes that one with a ticket that says what stopped it.

**Techniques on a verdict step.** A technique names a behaviour, not a verdict. Tick every listed technique that the behaviour matches, even when it turns out to be approved or harmless; the verdict is where you say whether it was hostile. Choose none only when no behaviour you can see matches a listed technique, for example when what the alert names did not happen. Tick Valid Accounts when an account is misused, or when the account's use is itself what the alert reports. An ordinary sign-in in the background does not count. Your share is the number of techniques you ticked correctly, divided by the number of techniques that either you or the answer key ticked. A missed technique and an extra one both cost you. Some steps also accept a technique without requiring it: ticking it or leaving it out loses nothing.

**Written answers.** Each write step has a minimum word count and a list of facts the answer must contain, for example the host name, the verdict and the next action. Under the minimum, the step scores zero. At or over it, each fact found earns an equal share of the points. A fact is found when your text contains one of the accepted words or phrases for it. That is the keyword check. When an AI model is switched on it marks the answer against the same facts instead, with two further lines: clear (the reader it is for follows it on the first reading) and complete (it answers all that the question asks). Each line earns an equal share. The result is labelled as the model's; it can be wrong. No person marks it either way. Some written steps also check for advice that is the opposite of the method. An answer that gives it earns at most half the points, does not pass the step, and is told why. After you answer, the step shows a model answer and the facts it looked for, so you can compare. Only the first 6,000 characters of a written answer are kept.`,
  },
  {
    id: "marking",
    title: "How a task is marked",
    md: `- **A task is worth 110 points**: 100 shared between its steps, and 10 for your reply to the message in Mail. Tasks you submitted before Mail replies were scored stay out of 100.
- **The pass mark is 80% of the task's total**, which is 88 of 110. You pass when every step is answered, you replied to the message, you submitted the task, your total reaches the pass mark and you got no critical step wrong.
- **Your score is released when you submit.** Until then each step shows its own result, but the task shows no total.
- **Your first answer to a step stands.** Once you press Check my answer, the answer is recorded and cannot be changed. Read the evidence before you answer.
- **Steps go in order.** A step opens when every step before it is answered. The step after the message in Mail opens when you have replied.
- **A wrong critical step fails the task whatever the score.** Some verdict steps are critical: giving the wrong verdict, or the wrong escalate decision, on a real high-severity attack fails the task. Some choose-one steps are critical too, such as a containment choice that leaves the attacker in. The step itself is not labelled.
- **A step can earn part of its points.** Tick all, fill in, verdict and write steps all give partial credit.

Scores are platform figures worked out from your answers. They are not a reviewer's decision.`,
  },
  {
    id: "restart",
    title: "Starting a task again",
    md: `Once you have submitted a task you can start it again, passed or not. Before you submit, you cannot.

- **All your answers to that task are cleared**, including your Mail reply and the submission. The first answer rule then applies afresh.
- **The attempt is counted.** Your record shows which attempt a result came from.
- **The task's data is the same.** There are no variants yet, so on a retry you have already seen the answers and the reasons. A pass on a second attempt shows you learned the reasons. It is not the same as a first-attempt pass, and the record says which it was.
- **A certificate not yet issued is held back** until you pass the task again. This applies even if you start again a task you had passed. A certificate already issued stays.`,
  },
  {
    id: "certificates",
    title: "Certificates",
    md: `There is one certificate per tier: one for SOC 100 and one for SOC 101.

- You earn it when **every task in the tier is passed**: 8 tasks for SOC 100, 17 for SOC 101.
- The two tasks on AI threats, T9.3 and T12.2, were added later and count like any other. A SOC 101 certificate issued before they counted stays valid.
- SOC 101 also needs a **passed capstone shift** (week 15) and a **passed L1 triage exam** (week 16). The capstone allows three attempts and the exam three sittings. The Certificate page lists what is still missing. A certificate issued before 22 December 2026, when these two started to count, stays valid.
- Once it is issued it stays. Until then, starting a task in the tier again holds it back until that task is passed again.
- Each certificate has a **public verify link**. Anyone with the link can check it without signing in. The link shows your name, the tier, the number of chapters, the date you started and the date it was issued. It never shows your email or your answers.
- The certificate shows the name in your Settings. Change the name and the certificate changes with it.
- If you delete your account, the link says the certificate is not valid.

The certificate records that you passed this programme's automatically checked tasks. It is not one of the external certifications on the Certification page, and no outside body issues or recognises it.`,
  },
  {
    id: "settings",
    title: "Settings and your data",
    md: `- **Name.** Change the name shown in the app and on your certificates.
- **Password.** Enter your current password and a new one. A new password needs at least 10 characters, with an upper-case letter, a lower-case letter, a digit and a symbol.
- **Download my data.** A file with everything held about you: your record and the answers you gave. It contains no password and no answer key.
- **Delete account.** Type your account's email address and your password to confirm. The account and every answer are deleted at once, and this cannot be undone. Any certificate link stops working.

You stay signed in for 7 days, then sign in again. After 10 failed sign-ins for one email address, sign-in for it is blocked for 15 minutes.`,
  },
  {
    // Added 22 Dec 2026 with the page app/app/lab/page.tsx. Nothing here is enforced by code: the lab is outside the app.
    id: "lab",
    title: "The home lab (optional)",
    md: `Most desk steps check your answer against a key. A few ask you to type a search and run it over a table of events: the step scores on whether your search returns the right rows. The **Home Lab** page, in the menu under Reference, goes further: you install Wazuh, a free SIEM, on your own computer, load the alerts of two practice triage sets into it and answer questions by writing the searches yourself.

- **It is optional and not marked.** No task, queue, exam or certificate needs it, and nothing you do in it is sent to SOC Mentor.
- **It needs a capable computer.** The Wazuh documentation asks for at least 8 GB of memory, 4 processor cores and 50 GB of disk.
- **A good time for it** is once you have worked your first triage queue, because the lab uses the same kind of alert.
- **Nobody at SOC Mentor has run it from start to finish yet.** Every command on the page was written from the Wazuh documentation and is marked as not yet run. The answers were counted from the alert file by a script.

The file holds alerts only. It has no verdict, priority or cause in it, and no exam or capstone alert.`,
  },
];

export interface Faq { q: string; a: string }

export const FAQ: Faq[] = [
  { q: "Can I change an answer after I check it?", a: "No. The first answer to each step is the one recorded. Sending another answer returns the first result. The only way to answer again is to start the whole task again, which you can only do after you submit it." },
  { q: "I scored enough points and the task still says not passed. Why?", a: "You got a critical step wrong. A real high-severity attack closed or not escalated, or a containment choice that leaves the attacker in, fails the task whatever the total." },
  { q: "My written answer was good. Why did it score low?", a: "The keyword check looks for length and for specific facts, by their words. It cannot judge quality, and an AI model, when it marks the answer, can be wrong. If you described the host without naming it, or implied the verdict without stating it, the fact was not found. Compare your text with the model answer and the list of facts shown under the step." },
  { q: "I typed the right thing in a fill-in field and it was marked wrong.", a: "Capitals and extra spaces are ignored, but the value must otherwise match the answer or one of its accepted spellings. A typo, or a longer phrase around the right value, is marked wrong. Type the value alone, as it appears in the evidence." },
  { q: "I failed a task. What now?", a: "Read the reason under every step first. Then start the task again. The data is the same on a retry and the attempt is counted on your record." },
  { q: "Do I have to do the chapters in order?", a: "Yes, within a tier. A task opens when every earlier task of its tier is submitted. It does not have to be passed. SOC 100 and SOC 101 are separate, so SOC 101 does not need SOC 100. The Calendar is only a suggested pace and locks nothing. Inside a task, steps must be answered in order." },
  { q: "Does anyone review my work?", a: "No. No person marks or reads your answers. Every score except a written answer comes from an automatic check against an answer key. A written answer may be marked by an AI model, labelled as such, or by a keyword check when the model is off." },
  { q: "Are the alerts and logs real?", a: "No. They were written for this platform, with made-up hosts, users and domains. That is why you should describe this as training-platform work when you show it to an employer." },
  { q: "Can I put this on my CV?", a: "Yes, as practice on data written for a training platform, and say so. The My CV page compiles it from your passed tasks, and task T4.2 covers how to present it. Do not claim experience with a SIEM or EDR product from these tasks: you did not operate one here." },
  { q: "Will I lose my certificate?", a: "Not once it is issued, unless you delete your account: then it is gone for good. Before it is issued, starting a task in that tier again holds it back until you pass that task again." },
  { q: "I forgot my password.", a: "On the sign-in page choose Forgot?, enter your email address and we send you a reset code. Your new password needs at least 10 characters, with an upper-case letter, a lower-case letter, a digit and a symbol." },
  { q: "Why was I signed out?", a: "A sign-in lasts 7 days. Sign in again and your record is as you left it." },
  { q: "Does SOC Mentor prepare me for Security+, BTL1 or another exam?", a: "Not specifically. Some chapters cover the same subjects, and the Certification page shows which. SOC Mentor is not affiliated with any exam body." },
  { q: "Are the jobs on Matching Jobs real openings?", a: "There are no openings on that page. It shows role profiles, and links that run a live search on a job site. The listings you then see belong to that site." },
  { q: "Can I say I have used a SIEM after this?", a: "Not as a product. The SIEM screen on the desk works like the search page of the Wazuh dashboard, but it is our own practice screen over training data, and you should say so. The optional Home Lab has you install Wazuh on your own computer, load the practice alerts and search them. If you finish it, describe it as exactly that, a home lab on training data. It is not work experience." },
];
