# Changes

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
