# Changes

## v134 - five palettes, two axes, and every colour routed through a variable (26 Dec 2026)

He confirmed: "Want to have multiple themes if possible". So the theme is now two independent choices.

**Mode** - Dark / Light / Follow the phone (default Follow, which is the old behaviour).
**Palette** - Teal (today's colours, byte for byte, the default), Blue, Violet, Sand, Graphite.

The header button opens a picker: the mode row first, then one row per palette with three chips of that palette's
own colours and a tick on the current one. Settings carries the same mode chips plus a Palette row that opens the
picker and a line saying what is on now. Both are remembered per device in `localStorage` (`m_theme`, `m_palette`)
and stamped on `<html>` by the inline script in `<head>` before the first paint, so nothing flashes. Never synced.

**Meaning never moves with the palette.** New variables carry it: `--in` (money in, green), `--out` (money out,
red), `--out-text` (its readable text weight), `--warn` / `--warn-text` (the warning colour, over-plan and
"typed"). Teal keeps today's exact values for all of them, so the default is unchanged; every other palette leaves
them alone and only moves `--bg`, `--card`, `--ink`, `--muted`, `--line`, `--accent`, `--accent-soft`,
`--accent-text`, `--accent-ink`, `--accent-light` and the shadow.

**The sweep.** Every hard-coded colour in `css/app.css` outside the variable blocks is now a variable: the FAB
shadow, the pace box and its over-plan state, the three budget pills, the two plan tags, the "expected" and
"ambiguous" plan rows, `.up` / `.down`, the toast's button, and the transfer icon tile (`--tile-bg`, also in
`js/ui.js`). The translucent tints are `color-mix()` of the accent / out / warn variables, with the old literal as
the declaration before them, so a browser without `color-mix` still paints today's colour. The print stylesheet and
the modal backdrops keep their fixed black/white on purpose - they are not part of a theme.

Where: `css/app.css` (palette blocks, component rules), `js/ui.js` (`PALETTES`, `paletteChoice`, `setPalette`,
`themeSheetBody`, `openThemeSheet`), `js/main.js` (the button opens the picker), `js/pages.js` (Settings row),
`js/i18n.js` (themeMode, palette, paletteTeal/Blue/Violet/Sand/Graphite in en + ar), `index.html` (head script).
Undo: revert this commit - the two stored keys are then ignored and the app is back to teal, following the phone.
Adding a palette later is one CSS block pair, one i18n line and one row in `PALETTES`.

## v133 - Dark, Light, or Follow the phone (26 Dec 2026)

He asked at 10:40pm where dark and light are set, then: "A button changing themes". The app had no theme control
at all - it followed the phone through `@media (prefers-color-scheme:dark)` and nothing else.

**What he gets.** A sun / moon / half-circle button in the header beside the month arrows, and a Theme card at the
top of Settings with three chips (Follow the phone, Light, Dark) and a line under them saying which one is on. One
tap on the header button cycles Follow the phone -> Dark -> Light -> Follow the phone. The Settings card sets any of
the three directly. Follow the phone is the default and is exactly today's behaviour.

**How it is stored.** `localStorage.m_theme` only, per device. Never Firestore: this is how this phone should look,
not his data. A three-line inline script in `<head>`, before the stylesheet, sets `data-theme` on `<html>` so the
first paint is already the right theme and nothing flashes. "Follow the phone" leaves the attribute off, so the
existing media query keeps following the phone live - including when it flips at sunset, with no reload.

**Colours untouched.** The dark values are the same strings they were: each `@media (prefers-color-scheme:dark)`
block is now gated with `:not([data-theme=light])` and paired with an identical `[data-theme=dark]` block (and, for
the palette itself, `:root[data-theme=dark]`). The light values are unchanged. Nothing was restyled.

Where: `index.html` (head script, header button), `css/app.css` (the four dark blocks, `.themeBtn`), `js/ui.js`
(themeChoice / themeEffective / themeLabel / applyTheme / setTheme, the Settings chip handler, exported on
`window.UI`), `js/main.js` (the cycle and the live media-query listener), `js/pages.js` (the Settings card),
`js/i18n.js` (theme, themeAuto, themeLight, themeDark, themeNow in en + ar). Undo: revert this commit - the stored
`m_theme` key is simply ignored by the previous build.

## v131 - v132 - the daily card breathes: what he acts on stays, the rest folds away (26 Dec 2026)

His words: "too much in 1 card anything not crucial make it collabsable". The card had grown to nine
paragraphs of explanation around four figures.

**What stays visible (no tap):** the header DAILY BUDGET and its amount, Period total, Spent in the period
with what is left and days left, the one pace sentence ("You can spend EGP x a day for the remaining n days"),
and the Today row with its bar and today's figure. Nothing else.

**What folds, closed by default, one line each:** "How this is worked out" (the you-set-the-daily-amount
sentence, the one-time share note, the derived hint, Counting from start → end · days), "What is in these
figures · n" (the entry count, commitments already paid, the one-time line and its openable list, the rhythm
note, today's one-time share, the sum check), "This week", and "Expected saving this period" (the saving, the
"What a day has been costing you" paragraph and its projection).

No figure was removed, added or recomputed: every number on the card is the same number it was in v130, and
each one is now one tap away. Where: `js/ui.js` `budgetBlock()` (the `fold()` helper), `.budFold`/`.budFoldBody`
in `css/app.css`, `budFoldHow` / `budFoldWhat` / `budFoldSave` / `budFoldWeek` in `js/i18n.js` (en + ar).

**v132 - the state holds.** The outer folds remembered being opened across a re-render (a `foldState` map
written on every `toggle`), but the nested one-time list was built without reading it, so it snapped shut on
the next render while its parent stayed open. It now reads `foldState.once` like the others, so every
disclosure on the card stays exactly as he left it. Undo: revert this commit.

## v128 - v130 - the one-time line never vanishes, and Today stops punishing him for history (26 Dec 2026)

**v128.** The one-time line was absent whenever its set was empty, which read as a missing feature. It now
always prints something: the count and total and the openable list when there is one-time money; "Every
one-time payment in this period is also a commitment payment: {x} in {n} entries, counted once above and not
here" when the set is empty only because a commitment absorbed it; and "No one-time payments in this period."
when there are none at all.

**v129 - the Today row.** Its allowance was `dayAllow + carry`, where `carry = daysBefore x dayAllow -
spentBefore`. With the daily figure now being what is left over the days left, every unspent or overspent pound
is already inside it, so banking the elapsed days on top counted history twice: his carry was about -2,900
against a 597.24 allowance, and today's allowance collapsed to a few pounds with a full red bar. Carry is gone
(`const carry = 0`), so today's allowance is the same number as the header, and the "includes EGP x carried
over" line no longer appears.

**v130 - the run-out projection.** It divided the period total by the rate INCLUDING the one-time share, so the
already-spent payment was charged into the days ahead and the card announced "At this pace you run out on 12
Jan 2027, 15 days early" beside a 548.83 allowance. The projection now uses the spending rate without the
share, so the sentence and the header agree.

**Pressed at 390** (19 Dec - 27 Jan, 40 days, 8 elapsed, 32 left, total 26,200, a 20,027.25 one-time payment on
22 Dec): "Daily budget · EGP 548.83", "You can spend EGP 548.83 a day for the remaining 32 days", "You are EGP
3,397.45 over this period's plan. 32 days left, so EGP 548.83 a day keeps the rest of the period on plan",
"Today · Nothing spent today." with no bar, "Today's share of one-time payments: EGP 500.68", and "One-time
payments · one entry · EGP 20,027.25 - tap to see it". Without any one-time payment: 674 / 674 and "No
one-time payments in this period."

**Undo:** restore `const carry = daysBefore * dayAllow - spentBefore;` and `total / pacePerDay` in the run-out
branch; the v128 sentences are additive and can be dropped alone.

## v125 - v127 - one one-time total, and the line opens into the entries it counts (26 Dec 2026)

His card named three different one-time totals on one screen: 20,027.25 (the spread line), 32,374.40 (the
rate line's 809.36 a day x 40) and 12,747.10 (the rhythm line).

**The cause, found by pressing it:** an entry can be marked one-time AND be the payment of a monthly
commitment. The card counted it once as that commitment and left it out of the one-time set; `varSpentFor()`
in `js/planner.js` counted every one-time entry without that test. So the planner's share was larger than the
card's by exactly the matched payment, and the rhythm line printed the leftover of a third subtraction. Pressed
on the test profile with two one-time payments, one in Food & drink and one in Electric (a commitment
category): the card showed one-time 20,027.25 and "Commitments already paid from your entries are counted once,
not here: EGP 12,747.15", while the rate line read the larger share - the same split he photographed.

**v125:** one definition, `e.once && !matched`, used by `compute()`, `varSpentFor()` and the card. Every line
on the card now reads values computed once in `budgetBlock()`: the one-time set and its sum, the rhythm-only
sum and its categories, the rate base, and the matched sum. The card no longer reads a share from the planner.

**v126:** the one-time line is a `<details>` that opens into the entries it counts - amount, date, category -
and the line itself carries the count: "One-time payments · 2 entries · EGP 21,274.35 - tap to see them". The
list is the source of the total: whatever it sums to is the figure every other line uses. Counts added where a
figure depends on them: "That is 10 entries in the period" under the spent row, and the number of entries
beside the rhythm note.

**v127:** "one entry" reads as one entry.

**Pressed at 390** (19 Dec - 27 Jan, 40 days, 8 elapsed, 32 left, total 26,200, a 20,027.25 one-time payment in
Food & drink and a 1,247.10 one in Vape, plus a 12,347.15 one in Electric which is a commitment): daily budget
541.04, spent 8,886.87, left 17,313.13 (they subtract), share 531.86 = 21,274.35 / 40, the list showing both
rows with their dates and categories, and the Electric payment named on the commitment line instead.

**Undo:** restore `const onceOuts = outs.filter(e => e.once);` in `js/planner.js` and the two
`vs.onceShare`/`vs.rhythmSpent` reads in `js/ui.js`; the `<details>` block can be dropped on its own.

## v124 - no holdback: the unelapsed share accrues day by day, it is explained and never deducted (26 Dec 2026)

v122 took the part of a one-time payment that had not been reached yet off what was left BEFORE dividing, and
that double counts: the future share was deducted from the allowance now, and then those same days arrive and
their share is counted into spending again. It is what collapsed his daily figure to 36.

**Now:** the daily figure is (period total - spent) / days left, where spent already carries the elapsed share
of any one-time payment. Nothing is held back; the unelapsed share simply accrues as its days arrive, so the
payment still lands exactly once across the period.

**The line that explains it, without deducting:** "One-time payments: EGP 20,027.25 spread over the 40 days of
the period at EGP 500.68 a day. EGP 4,005.45 of it is in the spending so far, and the rest arrives day by day."

**The identities, checked on every render, a failure printing a dash and a sentence instead of a figure:**
spent + the unelapsed share = ordinary spending + the payment; the share x the period's days = the one-time
total; the daily figure x the days left = what is left.

**Pressed at 390** (19 Dec - 27 Jan, 40 days, 8 elapsed, 32 left, total 26,200, a 20,027.25 one-time payment):
daily budget 548.83 = 17,562.55 / 32; spent 8,637.45; left 17,562.55 (26,200 - 8,637.45 exactly); 548.83 x 32
= 17,562.56, a piaster off the left figure from rounding and inside the identity's tolerance; week 500.68 of
3,841.81 = 548.83 x 7; saving 12,223.75. Entry deleted afterwards, card back to 695.74 / 4,632 / 21,567.81.

**Undo:** restore `const leftFree = Math.max(0, left - onceToCome);` and divide by that instead of `left`.

## v122 / v123 - the card's own sums subtract, and nothing prints before the entries have landed (26 Dec 2026)

His card at 6:29pm read "Spent in the period EGP 7,088.45 · EGP 3,089.75 left", and 26,200 - 7,088.45 is
19,111.55, not 3,089.75. The three lines that looked like three different snapshots were in fact one:

- plain spending 3,083, one-time payment 20,027.25 over 40 days = 500.68 a day
- spent = 3,083 + 8 days of the share (4,005.45) = 7,088.45
- the share still to come = 20,027.25 - 4,005.45 = 16,021.80
- left = 26,200 - 7,088.45 - 16,021.80 = 3,089.75
- rate = 3,083 / 8 = 385.38, plus 500.68 = 886.06

So it was not a load-order fault and not a cache: it was the model I put in at v117, which showed spending with
only the elapsed share while the left figure carried the whole payment, so the two could not subtract. The
arithmetic was right and the presentation was wrong.

**v122:** `left = period total - spent`, so the row always subtracts. The part of a one-time payment not yet
reached is named on its own line ("One-time payments still to come this period: EGP 16,021.80 - that is EGP
20,027.25 divided over the 40 days of the period, of which EGP 4,005.45 is already in the spending above") and
taken off BEFORE the daily figure is divided. Three identities are checked on every render - left = total -
spent, the share x the period's days = the one-time total, and the figures the rate is built from - and if any
fails the daily figure prints as a dash with a sentence saying so instead of a wrong number.

**v123:** `state.expensesReady` is set only after `DB.allExpenses()` has returned, and the card prints
"Loading your entries..." until it is true. Pressed: forcing the flag false renders the loading card with no
figures; restoring it renders the card as before.

**Worked example, pressed at 390** (19 Dec - 27 Jan, 40 days, 8 elapsed, 32 left, total 26,200, a 20,027.25
one-time payment): spent 8,637.45, 17,562.55 left (they subtract), the still-to-come line 16,021.80, daily
budget 48.15 = 1,540.75 / 32, today's share 500.68, rate 579 + 500.68 = 1,079.68, saving 12,223.75.

**Undo:** restore `const left = total - spent - onceToCome;`, drop the identity checks and the
`expensesReady` flag; nothing else depends on them.

## v117 - v121 - one denominator, a rate that adds up, and a Today row that means today (26 Dec 2026)

Follow-on from v114-v116, from his own card and two decisions.

**v117 - one denominator for the one-time payment.** It is divided over the period's days (1,000 over 39 days
= 25.64 a day). That single share is what the rate carries, and the spending so far carries the elapsed part of
it (8 days = 205.13), never the whole payment. The unelapsed part comes off what is left before the daily
figure is divided by the days remaining. `js/ui.js` (`budgetBlock`): `plainSum`/`sumIn` carry a window's own
share, `spent = plain + elapsed share`, `left = total - spent - the share still to come`. The plan pill carries
a note when a one-time payment is what tipped him behind it.

**v118 / v119 - the rate sentence adds up.** It printed the card's spending total beside a rate computed from
the variable spending: two different sums in one sentence, which is why his line read 1,194.73 next to 3,083.
It now prints the two parts and their total: "EGP 579 a day (EGP 4,632 in 8 days) + EGP 309.36 a day of
one-time payments = EGP 888.36 a day". Same in the saving card and the daily card.

**v120 - two daily numbers, each labelled with its question.** The allowance is what he actually has over the
days he actually has ("What you can spend today, and every day left in the period"); his own rate is what a
day has been costing him, with one-time money spread over the period ("What a day has been costing you"). The
arithmetic was not forced together: the allowance divides by the days remaining because that is the money he
has, and the rate divides the payment over the period because that is what a day costs him.

**Worked example, pressed at 390** (period 19 Dec - 27 Jan, 40 days, 8 elapsed, 32 left, total 26,200, income
56,731, one 12,374.40 one-time payment recorded): spent 7,106.88 (4,632 + 8-day share 2,474.88), 9,193.60
left, daily budget 287.30, today 309.36, week 309.36 of 2,011.10, rate 888.36 (579 + 309.36), projected
35,934.40, saving 19,876.60, and the pill note "The one-time payment share so far is EGP 2,474.88: without it
you would be ahead of the plan."

**v121 - "Today" is what he spent today.** The row was carrying the one-time payment's daily share, so it read
309.36 on a day he recorded no spending at all. It now counts only his own entries dated today, and the share
has its own line under it: "Today's share of one-time payments: EGP 25.64 - counted in the period, not in the
row above." Pressed in all four states: nothing spent (no share line), spending only, share only ("Nothing
spent today." plus the share line), and both.

**Read-only:** nothing of his is read differently, written, re-dated or deleted.

**Undo:** restore `const inPeriod = outs.filter(... && varOnly(e))` and `sumIn` with `varOnly`, drop the
`onceElapsed`/`onceToCome` block, and in `js/planner.js` restore `const rate = elapsed > 0 ? varSpent /
elapsed : 0;` with `const projected = canProject ? spent + rate * daysLeft : spent;`. The v120 label is
`t('plBudWhat')` and can be dropped on its own.

## v114 / v115 / v116 - a one-time payment is spread over the period, in the rate and in what is left (26 Dec 2026)

His words, spoken 5:46 and 5:47: "if I spend 1,000 and I put it as a one-time payment, it divides the 1,000 on
the period I put and then adds the daily charge according to what was left after the division", and "since I
spent an X amount per day, that just in turn means that on that day I spent for example a 50, so my daily
spending should be also adjusted accordingly".

**Before:** a one-time payment was excluded from the daily rate and from the card's spending, so it did not
touch the daily figure at all - the 1,000 was invisible until it showed up in the saving.

**Now, three parts:**
1. `js/ui.js` (`budgetBlock`): spending on the card is every entry of his except a commitment payment already
   counted once as a commitment. One-time money and out-of-rhythm money are money out of his pocket and now
   reduce what is left before the daily figure is divided by the days remaining. (`inPeriod` and `sumIn` no
   longer filter by `varOnly`.)
2. `js/planner.js` (`compute`): a one-time payment is divided evenly over the period's days and that share is
   part of his observed rate - 1,000 over 39 days = 25.64 a day, every day, including the days before he
   bought it. The projection is the rate over the whole period plus the rhythm spending that is not one-time,
   so the payment lands exactly once: never once in the rate and again in the projection.
3. `js/ui.js` (pace line) and `js/planner.js` (saving working): the rate printed is the variable spending over
   the elapsed days plus the one-time share, and the share is named in money.

**Worked example, pressed at 390** (period 19 Dec - 26 Jan, 39 days, 8 elapsed, 31 left, total 26,199.81,
income 56,731, one 1,000 one-time payment added mid-period): daily budget 695.74 → 663.48 (-32.26 = 1,000/31);
spent 4,632 → 5,632; left 21,567.81 → 20,567.81; rate 579 → 604.64 (+25.64 = 1,000/39); projected 22,981 →
23,981; saving 32,830 → 31,830. The entry was removed afterwards and every figure returned.

**Two denominators, deliberately:** the rate divides the payment by the period's days (what a period day
costs), the allowance divides what is left by the days remaining. Both are correct in their own frame and they
converge as the period ends. The plan pill now reads "behind the plan" on the day a one-time payment is
recorded, because the card's spending includes it and the pill compares spending with the elapsed plan.

**Read-only:** no entry of his is read differently, written, re-dated or deleted; no figure is withheld.

**Undo:** in `js/ui.js` restore `const inPeriod = outs.filter(... && varOnly(e))`, `sumIn` with `varOnly`, and
`const pacePerDay = varSpent / elapsed;`; in `js/planner.js` restore `const rate = elapsed > 0 ? varSpent /
elapsed : 0;` and `const projected = canProject ? spent + rate * daysLeft : spent;`.

## v110 / v111 - the saving names the one-time money it has already taken off (26 Dec 2026)

His words: "whenever I put a money that is a one-time payment, it doesn't subtract from the savings because
technically since that money is out of my pocket, my savings would reduce. What I want is that even though
it's a one-time commitment, it gets divided by the period the budget is set on."

**What the arithmetic already did, and what it did not.** The payment was never missing from the saving. In
`compute()` it is inside `spent`, and `spent` is what the projection starts from, so the saving drops by the
full amount the moment it is recorded - once. It is also out of the daily rate (so the day of purchase is not
punished) and therefore not counted a second time through the rate. Pressed on the test profile: adding
1,200 on 23 Dec took spent 5,032 → 6,232, projected 22,981 → 24,181, saving 32,830 → 31,630, and left the
daily rate at 579. Removing it put every figure back.

What was wrong was that nothing said so, and "spread across the period" reads as "not counted". The daily
rate and the daily figure absorb the money over the rest of the period, which is the spreading he asked for;
spreading it into the rate *as well* would count it twice, because the rate is multiplied by the days left
and added to a spending total that already contains it.

**Now:** both the daily budget card and the planner's saving card carry one line in money:
"One-time payments already taken off this saving in full: EGP 1,200 in one entry - out of the daily rate,
never out of the saving." It disappears when there are none. The "Outside the daily rhythm" note no longer
names one-time payments among the categories whose money it totals, since they have their own line and their
own amount.

**Where:** `js/planner.js` (`compute()` returns `onceSpent` and `onceCount`; `dailySavingHtml()`;
`savingCard()`), `js/ui.js` (`rhythmNames()`), `js/i18n.js` (`plOnceOff`, `plOnceOffOne`), build v111.

**Read-only:** nothing in his records is read differently, written or re-dated. No figure is withheld.

**Undo:** drop the two `plOnceOff` note lines and the `onceSpent`/`onceCount` fields.

## v105 - the week is a slice of his period, not the calendar week (26 Dec 2026)

**What was still wrong after v104:** the row said "This week" but meant the calendar week (Saturday to
Friday) clipped to the period. His period starts on 20 Dec, so on Saturday 26 Dec the calendar week had just
begun: the row read "EGP 0" while the period above it read 3,047 of spending in the same seven days. Both
numbers were true of different windows, which is exactly the kind of contradiction that makes a card
untrustworthy.

**Now:** the week he is in is counted from the period's own start - the 7-day block of the period that
contains today - and the row carries its dates: "This week (20 Dec → 26 Dec)". A period of a week or less
still drops the row, because it would only repeat the spent row above.

**The allowance on it:** the daily figure times the week's own days, never more than the period has left,
with a sentence when the cap bites; the carry-over stays a today-only figure and is named as such rather than
folded in. Spending on the row uses the same basis as the spent row above, so the two can never disagree.

**Checked on his shape:** 20 Dec - 26 Dec, 4,632 spent against 4,702.53 allowed (671.79 x 7), 70.53 left in
the week; 4,702.53 x 4.57 weeks = 21,161 against 21,567.81 actually left, so the week and the period agree
instead of contradicting each other.

**Where:** `js/ui.js` (`budgetBlock()`), build v105.

**Undo:** restore the calendar-week block (`const back = (d.getDay() + 1) % 7;` ...) and the plain
`t('thisWeek')` label.

## v104 - the week row is seven days of the daily figure, and the two rows above it agree with it (26 Dec 2026)

His words: "The weekly spending does not look right as total i have around 23k so if i spend 10k will be over
in 2 weeks". His card read: period total 26,200, spent 3,047, 23,153 left, 32 days left, daily figure 723.53,
then "This week: EGP 0 of EGP 10,164.94".

**Two faults, both in the week row of the daily budget card (`budgetBlock()` in `js/ui.js`):**

1. **The week's spending used a different basis from the spent row above it.** The week summed only the
   variable figure (commitment payments and categories out of the rhythm excluded), while "Spent in the
   period" sums everything. So a week in which he paid a commitment read "EGP 0" under a period that read
   3,047. The week now sums the same entries as the period row, on the same test, so the two cannot disagree.
2. **The week's allowance was the daily figure over the window without any relation to what is left.** It is
   now the daily figure times the week's own days, capped at what the period has left, and when the cap bites
   the row says so in words. The carry-over is a today-only figure: it is not folded into the week, and when
   there is one the card says that instead of leaving him to wonder why today allows more than the week.

**Checked arithmetic on his numbers:** 723.53 x 7 = 5,064.71; 5,064.71 x (32/7) = 23,153 = exactly what he has
left, so the week and the period now agree. The old figure, 10,164.94, was about fourteen days of the daily
figure and no reading of the row above it could produce it.

**Where:** `js/ui.js` (`budgetBlock()`), `js/i18n.js` (`plWeekCap`, `plWeekCarryOnly`), build v104.

**Read-only:** nothing in his records is read differently, written, or re-dated; this is card arithmetic only.

**Undo:** restore `const wAllow = weekInWindow ? dayAllow * (ddiff(wFrom, wTo) + 1) : 0;` and
`const wSpent = weekInWindow ? sumIn(wFrom, (today < wTo ? today : wTo)) : 0;` and drop the two note lines.

## v102 - the daily rhythm has its own card, and a default from his own commitments (26 Dec 2026)

**What was wrong:** the per-category "counts in the daily rhythm" switch (v77) was a bare checkbox inside the
category-caps card, on by default, and drawn only for categories with spending in the current period. In
practice it was invisible, and nothing on screen said what flipping it did to his numbers.

**Where:** `js/planner.js` - `rhythmCard()` (new card, drawn after the saving card), `rhythmDefaultOut()`,
`rhythmWhy()`, `inRhythm()`; the checkbox is gone from `capsCard()`. `js/i18n.js` (English + Arabic),
`css/app.css` (`.planRCard`, `.planRRow`, `.planSwitch`, `.planRFoot`), build v102.

**The card:** every category with an entry in this period or the last 90 days, grouped into "In your daily
figure" and "Out of your daily figure". Each row carries the category, what it holds this period, the switch,
and one sentence saying where that state comes from and what it does - so he can read the state without
flipping the switch to find out.

**The default, and why:** a category that carries one of his monthly commitments starts OUT of the rhythm;
every other category starts IN. His commitments are his own categories (Rent, Gam3eya, Electric, Vape, Loan,
Feul), so the rule reads his own declaration rather than guessing from names or spellings, and it moves only
when he adds or removes a commitment - his daily figure cannot drift on its own. His own flip wins over the
default and is remembered per category; the row then says "You set this yourself."

**The footer:** what is outside the rhythm in money, his daily figure, and what it would be with every
category in - but only when that figure is honest. When one payment is 30% or more of the spending, or too
few days of the period have passed, it says so instead of printing a confident number.

**Read-only:** no entry is read differently, none is written, and no setting of his is changed. `planRhythm`
is the same key v77 used, and only explicit choices are stored in it.

**Undo:** remove `rhythmCard(r) +` from the `html` line in `Planner.render`, and put the checkbox line back in
`capsCard()` if wanted; the stored `planRhythm` can stay.

## 2026-12-25 - his monthly responsibilities, and the subtraction on screen (v35)

His words (voice note): "a section where I type in manually like monthly responsibilities that I have to pay ...
if my salary is X and I'm expected that some payments are fixed ... according to that, how much can I spend
according to the previous month's expenditure? After calculating that, how much would be saved?"

**Where:** `js/planner.js` - two new cards on the planner screen, `respCard()` and `ledgerCard()`, plus
`planFixed` as a new settings key (a list of `{id, name, amount, monthly, mk}`).

**The responsibilities:** he types a name and an amount and marks it "every month" with his own switch - the
app never guesses that from the name. An item he marks counts in every month; one he does not counts only in
the month he added it. He can flip the switch or remove an item, and a removal says plainly that his entries
are untouched.

**The subtraction, in this order:** money in this month; fixed monthly responsibilities; what is left to
spend; last month's spending; the saving if this month looks like last month. Each line carries a tag -
"your records" for the two that come from his entries, "you typed this" for the two he entered - so he can see
which numbers are his records and which are his own typing.

**No double counting:** last month's spending is used exactly as recorded, so a rent he logged as an entry is
already inside it and the fixed list is not taken out a second time. The card says that in one line.

**Not enough to say:** no income recorded and none set, or no spending last month - each gets its own sentence
instead of a number. The pace-based saving (his own daily rate) still shows beside it when the month has
enough recorded.

**Undo:** delete the `ledgerCard(r) + respCard(r) +` part of the `html` line in `Planner.render`, and the
handlers below it. The `planFixed` key can stay; nothing else reads it.

**Not touched:** no stored entry, no setting of his.

## 2026-12-25 - the saving figure sits inside his daily budget card (v34)

His words: "I meant also the cirrent daily budget needs to see how much spent in a day and according to that
how much am i expected to save".

**Where:** `js/ui.js` `budgetBlock()` (the card on Home and on Insights) calls
`window.Planner.dailySavingHtml()`; the computation and the words live in `js/planner.js`.

**What it adds to that card:** a row "Expected saving this month" with the amount and what it is a share of,
and under it the arithmetic in one line - what he spent so far this month, over how many days, the rate that
gives a day, the days left and where the month ends up. The Today row above it already says what he spent
today against what today allows; nothing there changed.

For a month that has ended the row shows the actual figure (money in minus money spent) and says so, instead
of projecting. With no income recorded and none set, or under five entries, the row says that instead of a
number. The planner screen still carries the full working, the budget and the category caps.

**Undo:** remove the `(window.Planner ? window.Planner.dailySavingHtml() : '')` line from `budgetBlock()`.

**Not touched:** no stored entry, no setting, and the daily budget's own arithmetic is unchanged.

## 2026-12-25 - a new build actually reaches the phone (build marker v33)

Found while pressing the planner live: the page said `v32`, loaded `js/planner.js` (new) and still ran the
old `js/ui.js`, so the planner card did not appear. GitHub Pages sends `max-age=600` on the HTML and the
scripts, and two things trusted it:

- `sw.js` install precached `FILES` with an ordinary fetch, so a file the browser already held was copied
  into the new build's cache - new build, last build's script.
- the build check in `js/main.js` (and the reload in `sw.js` activate) replaced the URL with the same
  address, so the browser answered from its HTTP cache and the same old page came back.

**Now:** the precache requests go out with `cache: 'reload'`; both reloads add a timestamp parameter so the
address the browser is asked for is one it has never cached; and the build check reloads at most twice
(`r=1`, `r=2`) so a half-finished deploy can never turn into a reload loop.

**Undo:** in `sw.js` restore `c.addAll(FILES)` and drop the `u.searchParams.set('t', ...)` line; in
`js/main.js` restore the two-line `u.searchParams.set('v', j.build); location.replace(u.href);`.

**Not touched:** no stored entry, no setting.

## 2026-12-25 - a budget planner, and what his own daily rate would leave him

His words: "want to budget planner to count spendings etc also let me know according to daily spendature how much would i save",
then "Dont delete any of my entries please".

**Read-only on his records.** The planner never adds, edits, re-dates or deletes an entry. It reads
`DB.allExpenses()` and nothing else. The only rows it writes are its own settings keys:
`planMonthly` (a budget for the month), `planIncome` (a monthly income he can set, used only when no
income is recorded that month) and `planCats` (an optional cap per category). None of them is an entry.

**Where:** new file `js/planner.js`; wired in `js/ui.js` (`load` reads the planner settings,
`renderHome` adds the card, `render` draws the planner screen, `popstate` goes back to Home),
`js/i18n.js` (English + Arabic strings), `css/app.css` (planner styles), `index.html` (script tag,
build `v32`), `sw.js` (build `v32`, new file in the offline cache), `version.json` (`v32`).

**What it does**
- A card on Home: spent against the month's budget, what is left, and the amount a day that leaves for
  the rest of the month, plus the saving figure when it can be worked out.
- A planner screen (open it from that card): the month's budget and the monthly income he sets; how the
  month is going (spent, left, days left, safe amount a day); the saving worked out step by step from
  his own daily rate; what changes that figure; and an optional cap per category with his own average
  from the previous three months as the suggestion.
- The saving is: money in this month minus (spent so far + this month's rate per day × days left). The
  rate is his month-to-date spending divided by the days elapsed, so a no-spend day lowers it.
  Transfers between his own accounts are not spending, using the same `isMove` test as the budget card.
- It says so plainly instead of inventing a number: under 5 entries or under 5 elapsed days, nothing
  recorded yet, or no income recorded and none set - each has its own sentence, and no figure.

**Before:** the app had a daily amount with a start and end date, and a spent-so-far line. There was no
monthly budget, no per-category cap, and no projection of what the month would end at or what would be
left over.

**After:** both, computed from what he already records. Nothing is seeded, nothing is estimated from a
rule of thumb; a category with no past month shows "No past month yet" instead of a suggested cap.

**Undo:** remove the `<script src="js/planner.js">` line from `index.html` and the three `Planner`
lines in `js/ui.js`; the app falls back to what it did before. The settings keys can stay; nothing reads
them. No entry was ever touched, so there is nothing to restore.

## 2026-12-24 - a transfer between your own pots is not spending

His words: "for masareef transfers should not count from daily budget dont adjust or change anything now just correct this".

**Where:** the Daily budget card on the home screen. `js/ui.js`, the `isMove` test that `isOut` uses,
which is what `budgetBlock()` sums for "spent" in the budget period.

**Before:** an entry counted as a transfer only if it was saved with the move flag (`dir === 'move'`).
A transfer that arrived any other way - an imported statement line, or an older entry carrying the
`transfer` category without the move flag - was summed as spending and ate into the daily budget.

**After:** a transfer is recognised by classification: the move flag OR the transfer category, so a
future kind of transfer using either is excluded without another edit.

**Not touched:** no stored entry was changed, re-dated, backfilled or rewritten.

**A transfer that carries a fee:** the transfer itself is excluded; a fee recorded as its own expense
entry is still a cost and still counts.

**Undo:** in `js/ui.js` restore `const isMove = e => (e.dir || 'out') === 'move';`

**Not changed, worth a decision:** `js/insights.js` and `js/report.js` also exclude transfers, but only
when they carry the move flag. The same one-line change there would exclude the category too.

## 2026-12-24 - the same classification in the report and the monthly insights

**js/report.js** (the printable statement): `isMove` now recognises the transfer category as well as
the move flag. Transfers were already listed there on their own line - the statement's account table
and the "moving money between your own accounts is not spending (n)" note - and they still are: the
newly recognised ones join that line instead of being counted as spending. Nothing disappears from
the statement; it moves from the spending total to the transfer line.
**Before:** an imported transfer counted as money out in the statement totals and was not listed as a
transfer. **After:** it is listed as a transfer and stays out of the totals.

**js/insights.js** (the monthly insights): `isMove` changed the same way. The insights never listed
transfers - they only subtracted them - so nothing vanishes that was visible before; imported
transfers simply stop counting as spending in the monthly totals, the category breakdown and the
unusual-expense check.
**Undo, both files:** restore `const isMove = e => (e.dir || 'out') === 'move';`
**Not touched:** no stored entry was changed, re-dated or rewritten.

## v65 - a page load always asks the network (25 Dec 2026)
The service worker's cache name is tied to its own build marker, and that marker had stopped being bumped while
the rest of the app moved on, so every build after v61 was served from the old cache: the app the browser ran was
v61 while the site was v64. Fixed by bumping the worker's marker with the build and making navigation requests
network-first (cache only when offline). Undo: revert this commit; the app returns to cache-first navigation.

## v66 - one build number for the whole app (25 Dec 2026)
The build marker was bumped in version.json and some files but not in index.html, so the page kept loading
js/*.js?b=v61 while the site said v64. Every build from v62 to v65 was therefore invisible to any browser that had
the app cached - including his. `scripts/bump.sh vNN` now sets the marker in index.html (inline marker and every
asset URL), sw.js and version.json from one number and prints what it set. Undo: revert this commit.

## v67 - the address is read at boot (25 Dec 2026)
v66 wrote the page into the address but the boot path renders directly, so the address was never read back on load.
The read now happens on the first render, so `#plan`, `#insights`, `#import`, `#settings` survive a reload.
Undo: revert this commit; every reload returns to Home.

## v68 - the planner writes its address, and boot reads it (25 Dec 2026)
The planner opened by setting the tab directly, so it never wrote `#plan`; boot now also reads the address itself
before the first render. Reload lands on the page he was on, with the same period (the period is his saved
daily-budget dates, so it comes back with the page). Undo: revert this commit.

## v70 - one spending figure, and a picker he can read (25 Dec 2026)
The guard line under the saving card printed the period's total spending while the rate line printed the variable
figure, so two different "spent" numbers appeared on one screen (78,652.25 vs 65,086.25). The guard now prints the
same variable figure and names what is out of it ("of which commitments, out of the rate: 13,566").
The commitment picker is no longer a <select>: it is a scrollable list, one line per entry, amount first, then date,
then description, closest in amount first. Undo: revert this commit.

## v71 - the card obeys the same rule, and the entry list stops shouting (25 Dec 2026)
The daily budget card still counted commitment payments as day-to-day spending, so the card and the planner could
tell him two different stories. The card's remaining figure, its per-day allowance, its today and week rows and its
on-track state now all use the same variable figure the planner uses (Planner.varSpentFor), with one quiet note
naming what is out of it. The commitment entry list is a collapsed line ("pick a different entry") that opens on a
press; nothing renders under a commitment until he asks. Undo: revert this commit.

## v72 - every picker row says what it is (25 Dec 2026)
Each entry in the commitment picker now carries its category on the second line, with his comment after it when he
wrote one, and "no category" when the entry has none - so a row is never just an amount and a date. Undo: revert.

## v73 - the category line is readable in both modes, and "not paid" says which kind of not paid (25 Dec 2026)
The new picker styles used variable names the app does not define (--txt/--mut/--card), so they fell back to a dark
navy that vanished on the dark card. They now use the app's own tokens (--ink, --muted, --line, --card): category in
--ink at 600 weight, date and comment in --muted, readable in both schemes.
Also: a commitment with nothing in its category inside the period now says when the last payment in that category
was, if it fell in the 60 days before the period started - so "pending" can be told apart from "paid, but the period
dates are wrong". Undo: revert this commit.

## v74 - his spelling is allowed to differ by one letter (25 Dec 2026)
His category list has "Feul" for fuel, so a commitment typed "Fuel" would never have matched. After an exact
normalised match fails, a commitment now matches a category whose English or Arabic name is one edit away (a typo or
a swapped pair), and only when exactly one category is that close. Undo: revert this commit.

## v75 - several entries per commitment, ticked and unticked (25 Dec 2026)
The entry list under a commitment is a multi-select: every press toggles one entry in or out, ticked rows carry a
check and the accent background, the list stays open while he works through it, and the commitment's total is its
category entries plus everything he ticked himself, with the same partial rule (paid so far, left, last payment).
An entry he unticks is excluded even when it sits in the commitment's category. Every linked entry, not just the
first, is out of the variable spending figure. Undo: revert this commit.

## v76 - no keys on screen, no "allowance of zero", no duplicate week row (25 Dec 2026)
A missing dictionary key now falls back to the other language and then to its own words, never to the key itself
(plGuardOut was missing in English and printed as "plGuardOut"); every key the app uses is present in English and
Arabic, and anything still missing is recorded in window.__missingKeys.
When he is over the period's plan the card no longer prints a per-day allowance of zero with a huge deduction under
it: the today row shows what he spent today, and one sentence says how far over the plan he is, how many days are
left and what a day can cost from here to finish on plan.
The week row is dropped when the week window is the whole elapsed period, because it only repeated the spent row.
Undo: revert this commit.

## v77 - a one-time payment stays out of the daily figure (25 Dec 2026)
An entry can be marked as a one-time payment: on the entry sheet ("One-time payment"), and with one press on the
chip in the commitment's entry list, so months of existing records do not have to be re-entered. A one-time entry
counts in the month, in the period total and in the period's spending, and stays out of the daily rate, the daily
allowance and the today and week rows. The per-category switch ("counts in the daily rhythm", on by default) does the
same for a whole category. The card names what is outside the daily figure and how much it accounts for. Undo: revert.

## v78 - a one-time payment is spread over the period, not excluded (25 Dec 2026)
His rule, and it supersedes v77 for one-time payments: the amount is divided by the number of days in the period and
added to every day's allowance (300 over 39 days = 7.69 a day), so the day of the purchase is not punished and the
money is still counted once in the period total. A payment made part-way through still spreads over the whole period.
The card says it in one line. Categories switched off keep the v77 rule (out of the daily figure, still in the
period). Commitments keep their own rule. Undo: revert this commit.

## v79 - fix: the day allowance is computed before the carry uses it (25 Dec 2026)
v78 read the spread day-allowance before it was defined, so Home rendered empty for about two minutes. Moved the
one-time spread above the carry. Nothing else changed. Undo: revert this commit.

## v81 - fix: two missing commas broke the dictionary (25 Dec 2026)
The strings added in v80 were missing a comma in each language, which is a syntax error for the whole i18n file, so
the app was broken for about two minutes. Commas added; every build now runs node --check on the changed files first.
Undo: revert this commit.

## v83 - an entry can become a monthly commitment (25 Dec 2026)
The entry sheet has a "Monthly commitment" switch beside "One-time payment". Switched on, the entry joins the
commitments list with its name taken from the comment (or the category) and its amount from the entry, already
linked to that entry, so it reads paid on its date and the same category matches it in later periods. The switch is
filled from storage when the sheet opens, so it never shows off for a commitment that exists. Switched off, he is
asked first, in plain words, and only the commitment goes away: the entry is never changed or deleted.
The "Add" form stays for a commitment he owes and has not recorded yet. Undo: revert this commit.

## v84 - the spread line no longer says EGP twice (25 Dec 2026)
The money formatter already prints the currency, so the sentence now reads "One-time payments EGP 300 spread over 39
days = EGP 7.69 a day" instead of "EGP EGP 300". Undo: revert.

## v85 - the saving card names only the commitments (25 Dec 2026)
The guard line under the saving card counted every entry outside the rate, including one-time payments, so it said
13,866 where the daily budget card said 13,566. It now counts the commitment-matched entries only, like the card.
Undo: revert this commit.

## v86 - the saving figure is shown with its caveat, and the withheld state says why (25 Dec 2026)
Rule chosen: a young period is a caveat, not a reason to hide the number he asked for. The figure is shown with one
line - "Worked out from 6 of 39 days - early days move this figure a lot." - and it is withheld only when a single
payment dominates the period's spending (30% or more of it) or when there is no income recorded to save from.
The withheld state now lists the reasons that are actually true, one short clause each: days elapsed of the total,
the dominating payment's share, and missing income - so "too early to project" can no longer mean three different
things at once. The largest-payment line names the category when he wrote no comment, instead of printing a gap.
The commitments note under "spent in the period" now takes its figure from the same computation as the guard line,
so the two can never disagree again. Undo: revert this commit.

## v87 - the largest-payment line names the category (25 Dec 2026)
v86 fixed the label inside the planner but the daily budget card has its own copy of the line, so it still printed
"EGP 1,200 · · 2026-12-22" for an entry with no comment. It now prints the category there too. Undo: revert.

## v88 - the card no longer says "too early" while showing a projection (25 Dec 2026)
With the saving figure now shown on a young period, the pace line above it still said "too early in the period to
project a daily rate". It now gives the rate and says how few days it rests on - "Spent EGP 4,133.10 in 6 days =
EGP 688.85 a day - worked out from 6 of 39 days, early days move this figure a lot" - and keeps the old withheld
sentence only when one payment dominates the spending. Undo: revert this commit.

## v89 - one saving figure, and no commitment counted twice (25 Dec 2026)
The projection already contains the commitments his entries paid (their entries are inside the period's spending),
so subtracting the whole commitment total from income counted them a second time. What comes off income now is only
what is still to pay: the commitment total minus what his entries paid (his numbers: 15,120 - 12,146 = 2,974, the
same figure the "still owed" line shows). One saving figure is shown, after what is still to pay; the number before
it appears only as a labelled line in the working ("Before your unpaid commitments"), never as a second answer and
not as a percentage. Undo: revert this commit.

## v90 - the hypothetical budget saving is gone (25 Dec 2026)
"If you stay inside your EGP 9,000 budget: you would save EGP 3,000" answered a question he did not ask and put a
third saving figure on one screen. Removed; the planner keeps one saving number and the working behind it, and the
daily budget card already says whether he is inside his budget. Undo: revert this commit.

## v91 - the last card clears the round add button at 390 (25 Dec 2026)
At 390 the floating add button sat on top of the last card on Home - the planner card's "Open the planner" was half
covered. The page now reserves 104px at the bottom instead of 72px, so the last card scrolls clear of the button.
Undo: revert this commit.

## v92 - "no income" says what it found, and Settings shows the build (25 Dec 2026)
His income entry is correct (Received, 56,731, category Salary, 2026-12-20 - the period's first day) and the app
finds it: pressed on v91 with exactly that entry, the planner reads "Found the salary entry you recorded: EGP 56,731
· 2026-12-20" and the saving comes out at 14,745.85. So the period start is inclusive and the income lookup works.
To make a case like his diagnosable from the screen instead of by guesswork: when no income is found, the card now
names the nearest income entry it did see and says it is outside the period. Settings now prints the app version, so
"which build are you on" is answerable from his phone. Undo: revert this commit.

## v94 - the saving is never withheld (25 Dec 2026)
He has now been shown "too early to project" twice for two different reasons, which from where he sits is the feature
not working. The figure is always shown, with the warning beside it as a readable line: "Worked out from 7 of 39 days
at EGP X a day" and, when one payment dominates, "One payment of EGP 1,200 is 34% of what you have spent, so treat
this as rough" - plus a second labelled projection with that payment left out, so he can see which he believes.
The only case without a figure is a period with no day-to-day spending to rate at all, and no income to save from.
Undo: revert this commit.

## v95 - the pace line uses the same words as the caveat (25 Dec 2026)
With the saving no longer withheld, the pace line above it still said "a daily rate would mislead: 34%" while the
rate was printed underneath. It now gives the rate and the same warning sentence as the caveat under the figure.
Undo: revert this commit.

## v96 - refunds: a Received entry that names the expense it refunds (25 Dec 2026)
A Received entry in the Refund category now asks "Refund of" and lists his expense entries, newest first, with amount,
category and date, searchable by amount, category, date or comment. The link carries an amount, so a partial refund is
the normal case. The refunded expense's cost falls by that amount (fully refunded = not spending), so period spending
and the plan fall with it; the refund itself never counts as income and never enters the period total. Nothing is
deleted or rewritten - the refund is its own entry and the link changes the arithmetic. An unlinked refund stays out
of income and can be attached later. Undo: revert this commit.

## v97 - v96 carried the note but not the code; this is the refund code (25 Dec 2026)
The v96 commit landed only its CHANGES entry - the code patch aborted on a failed anchor - so no refund code shipped
in it. This commit carries the actual change: the "Refund of" picker on a Received entry in the Refund category, the
link carrying an amount, the refunded expense's cost falling by that amount, refunds kept out of income, and a note
listing refunds that are not yet attached. Undo: revert this commit.

## v98 - the refund picker shows what he paid, not what is left (25 Dec 2026)
A fully refunded expense appeared in the picker as "EGP 0", which reads as if it never cost anything. The picker now
lists the original amounts and tags an expense that already came back with "already refunded EGP X", and the refunded
amount defaults to what is still un-refunded. Undo: revert this commit.

## v99 - the refund save no longer hangs (25 Dec 2026)
The chosen refund target was held in a variable inside openSheet, but save() is a separate function, so reading it
from save() threw a ReferenceError after the button had been set to "Saving...". The entry never saved and the button
never came back. The choice now lives at module scope, and the save path runs inside try/finally so no error can leave
the button pending again. Undo: revert this commit.

## v100 - the save button always comes back (25 Dec 2026)
v99 fixed the out-of-scope refund variable but its own patch shipped without the button reset. The save path now runs
inside try/finally and puts the button back to "Save" whatever happens, so no error can leave it on "Saving...".
Undo: revert this commit.

## v101 - a refund can never net off more than it was, and the field remembers (25 Dec 2026)
Editing a saved refund showed an empty "Refunded amount" field, and a typed amount larger than the refund itself was
accepted (600 netted off a 500 refund). The field now fills from the saved entry, and the saved amount is the smallest
of what he typed, the refund entry's own amount, and the expense's cost. Undo: revert this commit.
