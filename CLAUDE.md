# St. Paul's Chapel Community Choir website

Next.js 15 (App Router), Prisma/MySQL, MUI in the admin, Tailwind on the public
site. Live at https://hispraises.org.

- Admin, worship aids, data model: `docs/admin-and-backend.md`
- Server, deploying, rollback: `deploy.md`

## Every change, in this order

Every change goes through all of these steps, **however small or visual-only**.
Nothing is committed, pushed or deployed before steps 3 and 4 have passed. If a
step can't be done (for example MySQL is down), **stop and tell the user**; never
work around it.

1. **Understand.** Ask when a choice changes what gets built. Read live data
   (read-only) before changing anything that depends on it.
2. **Build, using agents on the main model** (leave `model` unset). Sonnet is only for
   reviewing and testing. At most five agents at once, one per piece of work. Brief
   each with these rules.
3. **Test locally**, as below.
4. **Sonnet review, until clean.** A Sonnet agent reviews the diff, as below. Fix real
   findings and repeat the tests they affect. If the fixes were substantial, review
   again.
5. **Commit and push** to `main`. Update the docs when behaviour changes.
6. **Deploy** with `SSH_KEY=~/.ssh/id_ed255_new bash deploy/deploy-bundle.sh`. It
   needs a clean checkout equal to GitHub's `main`, backs up the database, applies
   migrations and keeps the previous release.
7. **Verify live.** Service active, no new errors in `journalctl -u stpauls-choir`,
   changed pages load and show the change.
8. **Report** in plain words: what changed, what was and was not tested, and
   anything the user must do.

## Testing locally

Check MySQL first: `/Applications/XAMPP/xamppfiles/bin/mysqladmin -u root ping`. If it
isn't alive, stop and ask the user to start it
(`sudo /Applications/XAMPP/xamppfiles/xampp startmysql`).

```bash
npx prisma migrate deploy
npm run dev              # http://localhost:3100
npm run typecheck && npm run lint
npm run build            # stop the dev server first: both write to .next
```

- **Click every new or changed button in a real browser** (headless Chrome over the
  DevTools protocol is fine) and check where it lands and what was saved. Reading
  the code, or posting to an action directly, is not enough.
- Cover the normal path, bad input, missing records, and signed-out or wrong-role
  access.
- For anything printed, generate the PDF and look at its pages.
- Look at changed pages at phone and desktop widths.
- Recheck features that share the changed code.
- Remove test data afterwards.

## The Sonnet review

Use the Agent tool with `model: "sonnet"`, one combined review per round. Give it the diff, including untracked
files, and the intended behaviour. Do not give it your own test conclusions.

- Look for: correctness, regressions, permissions, data loss, races, migrations,
  and form or button state.
- It must not edit files, touch a database or start servers. It may run `tsc`.
- It reports findings most severe first, each marked CONFIRMED or PLAUSIBLE.
- Check each finding before acting on it. Note why any are left.

It does not replace the browser test: a review once passed a button that did not work.

## Git

- Never force-push, and never `git stash`.
- Batch related fixes into one push.
- Commit messages say what changed and why, in plain words.

## Things that have caught us out

- Never name a form field `id` in a form with named submit buttons. It shadows
  `form.id`, and React drops the clicked button's value. Use `concertId`, `itemId`.
- A form action resets uncontrolled fields, even when it fails. Control them.
- Next serves only the `public/` files present at start-up, so uploaded images must
  be embedded in printed pages (`src/lib/server/poster.ts`).
- Times are Nairobi time. A concert at 00:00 means "time to be confirmed".

## Server and live data

- The droplet is shared with other live systems. Touch only `/var/www/choir`,
  `/var/lib/choir-uploads`, `/root/choir-backups` and `stpauls-choir`.
- Never remove SSH keys from the droplet; other machines use them.
- Before editing live data: read the rows, back them up, change only what was asked,
  then read them back.
- Never print or commit passwords, tokens, `.env` values or members' personal details.
- If a permission check refuses an agent an action, tell the user. Don't do it for it.
