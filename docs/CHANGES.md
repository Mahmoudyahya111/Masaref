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
