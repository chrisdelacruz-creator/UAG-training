# Manager Guide — UAG Phone Training Platform

**For:** Managers and admins at Universal Auto Plaza and Universal CDJR
**Covers:** Assigning training, reviewing roleplay recordings, tracking certificates, and using the manager dashboard.

This guide describes v3 features. If something here doesn't match what you're seeing in the app, it may not be built yet — check with Chris DelaCruz.

---

## Logging in

You log in the same way as trainees: pick your name from the dropdown on the login screen and enter your 4-digit code. Your role (manager or admin) determines what extra navigation you see — trainees won't see any of the manager tools described below.

---

## Assigning training

1. Go to **Admin → Modules**.
2. Find the module you want to assign, click **Assign**.
3. Choose either specific people or "entire store." If you pick "entire store," everyone currently active at that store gets the assignment — anyone added to the store later will need a separate assignment (it doesn't retroactively include new hires).
4. Optionally set a due date. If you don't set one, it just shows as outstanding with no urgency flag.
5. Assigned trainees will see it on their dashboard under "Assigned to you," and get a notification.

**If someone misses a due date:** the assignment flips to "overdue" automatically and both the trainee and you get notified. You don't need to chase it manually — check the dashboard's "Assignments at risk" section instead.

---

## Notifications

The bell icon in the top nav shows anything relevant to you: new assignments, overdue reminders, roleplay recordings ready for your review, and certificates issued to your team. Click it to see the list, click an item to jump straight to it, or "mark all read" to clear the count.

This is in-app only right now — nothing gets emailed or texted. If you don't check the app, you won't see it.

---

## Reviewing roleplay recordings

Some modules ask trainees to record themselves running through a phone scenario (audio only, not video).

1. Go to **Admin → Roleplay** to see the review queue.
2. Recordings waiting for your review are listed with the trainee name and module.
3. Play the recording, enter a score and any notes.
4. Submitting your review notifies the trainee and marks it reviewed.
5. If the attempt isn't good enough, mark it **needs retry** instead of scoring it — the trainee will see your notes and can record again. Their earlier attempt isn't deleted, so you can always look back at the history.

---

## Certificates

Certificates are issued automatically — you don't manually grant them. When a trainee finishes every module required for a given certificate (defined under **Admin → Certificates**, admin-only), the system generates it and the trainee can download it from their dashboard.

If you're an admin and need to define a new certificate (say, a new "CDJR Phone Skills Core" track), go to **Admin → Certificates** and pick which modules count toward it and which store(s) it applies to.

---

## Manager Dashboard

Go to **Admin → Reports** for the full picture. Managers see their own store; admins see both.

- **Completion overview** — how far along each module is, per store.
- **Assignments at risk** — who's overdue or coming due in the next 3 days.
- **Roleplay queue** — how many recordings are waiting on you.
- **Certificates issued** — recent completions, filterable by certificate type.
- **Inactive accounts** — anyone who hasn't logged in for 2+ weeks, or whose account is currently locked out (5 failed code attempts locks someone out for 5 minutes — if they're still locked, something's wrong and it's worth a quick check-in).

---

## Things this platform intentionally does not do (yet)

- No email or text notifications — everything is in-app only
- No video roleplay recordings — audio only
- Certificates use one fixed design per brand — no per-certificate customization
- No password reset self-service — if someone's locked out or forgot their code, an admin resets it from **Admin → Users**

If you need one of these, raise it with Chris — they're deliberate scope cuts for this version, not oversights.
