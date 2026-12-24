# Changes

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
