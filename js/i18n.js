/* Masareef — tiny i18n (en / ar) */
(function () {
  const dict = {
    en: {
      appName: 'Masareef',
      tabHome: 'Home', tabInsights: 'Insights', tabImport: 'Import', tabSettings: 'Settings',
      addExpense: 'Add expense', editExpense: 'Edit expense',
      amount: 'Amount', category: 'Category', note: 'Note (optional)', date: 'Date',
      receipt: 'Receipt photo', addPhoto: '📷 Add receipt photo', retake: 'Receipt attached',
      save: 'Save', cancel: 'Cancel', delete: 'Delete', close: 'Close', done: 'Done',
      today: 'Today', yesterday: 'Yesterday',
      whereMoneyWent: 'Where the money went', noSpend: 'Nothing logged this month yet.',
      noSpendHint: 'Tap + to log your first expense.',
      entries: 'Entries', total: 'Total', thisMonth: 'This month',
      saved: 'Saved', deleted: 'Deleted', updated: 'Updated',
      insights: 'Insights', monthVsLast: 'This month vs last month', avgDay: 'Average per day',
      biggest: 'Biggest single expense', topCats: 'Top categories', unusual: 'Unusual',
      noUnusual: 'Nothing unusual this month.', vsLast: 'vs last month',
      noSpendDays: 'No-spend days', busiestDay: 'Most expensive weekday',
      needTwoMonths: 'Log a bit more and month-to-month changes will show here.',
      importTitle: 'Import a statement', importHint: 'Bank PDF, wallet or InstaPay screenshot, CSV, or paste the text. Nothing is saved until you review it.',
      pickFile: 'Choose a file', orPaste: 'Or paste statement text',
      parse: 'Read statement', parsing: 'Reading…', ocrWorking: 'Reading the image, this takes a few seconds…',
      found: 'Found', foundLines: 'transactions', foundLines1: 'transaction', noLines: 'no transactions', addSelected: 'Add selected', noneFound: 'No transactions found. Try a clearer file, or paste the text.',
      review: 'Review before saving', statementLog: 'Imported statements', noStatements: 'No statements imported yet.',
      settings: 'Settings', language: 'Language', budget: 'Monthly budget', budgetHint: 'Leave 0 for none',
      currency: 'Currency', categories: 'Categories', backup: 'Backup', exportBackup: 'Export backup (JSON)',
      importBackup: 'Restore from backup', exportCsv: 'Export CSV', clearAll: 'Delete all data',
      clearConfirm: 'Delete every expense on this device? This cannot be undone.',
      storage: 'Storage', storageOk: 'Your data is saved on this device and kept between visits.',
      newCat: 'New category name', addCat: 'Add category',
      removed: 'Removed', backupDone: 'Backup downloaded', restored: 'Backup restored',
      restoredBad: 'That file is not a Masareef backup.',
      scan: 'Scanning', page: 'Page', of: 'of',
      importDone: 'Imported', statementsSaved: 'statement(s) saved to the log',
      errFile: 'Could not read that file.', errEmpty: 'The file had no readable text.',
      hintPdf: 'If the PDF is a scan (an image), export a screenshot instead.',
      insightTop: 'Most of your money went to', insightUp: 'Spending rose', insightDown: 'Spending fell',
      overBudget: 'Over budget by', leftInBudget: 'Left in budget',
      receiptsOn: 'Receipt attached', seeReceipt: 'Tap to view receipt',
      sourceManual: 'Manual', sourceStatement: 'Statement', month: 'Month',
      noEntriesDay: 'No expenses', quickAdd: 'Quick add',
      editCats: 'Long-press to rename, tap × to remove.',
      delCatConfirm: 'Remove this category? Existing expenses keep their name.',
      budgetLeft: 'Budget left', budgetSpent: 'spent of',
      dayTotal: 'Day total', entriesCount: 'Entries',
      ofTotal: 'of total', change: 'change', other: 'Other',
      addIncome: 'Add money received',
      spent: 'Spent', received: 'Received', moneyIn: 'Money in', moneyOut: 'Money out', netLabel: 'Net',
      monthSummary: 'This month',
      statement: 'Statement', moneyIn: 'Money in', moneyOut: 'Money out', net: 'Net',
      savePdf: 'Save as PDF', openOriginal: 'Open original file', back: 'Back',
      sync: 'Cloud sync', syncSignedIn: 'Synced to your Google account', syncSignedOut: 'Not connected',
      syncSignIn: 'Sign in with Google', syncSignOut: 'Sign out', syncPending: 'waiting to upload',
      syncLocal: 'Everything is on this phone. Cloud sync is off.',
      install: 'Install', installTitle: 'Put Masareef on your home screen', installHint: 'Opens full screen like a normal app and works offline.'
    },
    ar: {
      appName: 'مصاريف',
      tabHome: 'الرئيسية', tabInsights: 'تحليل', tabImport: 'استيراد', tabSettings: 'الإعدادات',
      addExpense: 'إضافة مصروف', editExpense: 'تعديل المصروف',
      amount: 'المبلغ', category: 'الفئة', note: 'ملاحظة (اختياري)', date: 'التاريخ',
      receipt: 'صورة الإيصال', addPhoto: '📷 إضافة صورة إيصال', retake: 'الإيصال مرفق',
      save: 'حفظ', cancel: 'إلغاء', delete: 'حذف', close: 'إغلاق', done: 'تم',
      today: 'اليوم', yesterday: 'أمس',
      whereMoneyWent: 'فين راحت الفلوس', noSpend: 'مفيش مصاريف الشهر ده.',
      noSpendHint: 'اضغط + وسجّل أول مصروف.',
      entries: 'العمليات', total: 'الإجمالي', thisMonth: 'الشهر ده',
      saved: 'تم الحفظ', deleted: 'تم الحذف', updated: 'تم التعديل',
      insights: 'تحليل', monthVsLast: 'الشهر ده مقابل اللي فات', avgDay: 'المتوسط اليومي',
      biggest: 'أكبر مصروف', topCats: 'أكبر الفئات', unusual: 'غير معتاد',
      noUnusual: 'مفيش حاجة غريبة الشهر ده.', vsLast: 'مقابل الشهر اللي فات',
      noSpendDays: 'أيام بدون مصاريف', busiestDay: 'أغلى يوم في الأسبوع',
      needTwoMonths: 'سجّل شوية كمان وهتلاقي المقارنة الشهرية هنا.',
      importTitle: 'استيراد كشف حساب', importHint: 'كشف بنك PDF، سكرين شوت محفظة أو إنستاباي، CSV، أو الصق النص. مفيش حاجة بتتحفظ قبل ما تراجعها.',
      pickFile: 'اختر ملف', orPaste: 'أو الصق نص الكشف',
      parse: 'اقرأ الكشف', parsing: 'جاري القراءة…', ocrWorking: 'بقرأ الصورة، خد شوية ثواني…',
      found: 'تم إيجاد', foundLines: 'عمليات', foundLines1: 'عملية', noLines: 'بدون عمليات', addSelected: 'أضف المحدد', noneFound: 'مفيش عمليات. جرّب ملف أوضح أو الصق النص.',
      review: 'راجع قبل الحفظ', statementLog: 'الكشوف المستوردة', noStatements: 'مفيش كشوف مستوردة.',
      settings: 'الإعدادات', language: 'اللغة', budget: 'ميزانية الشهر', budgetHint: 'سيبها 0 لو مفيش',
      currency: 'العملة', categories: 'الفئات', backup: 'نسخة احتياطية', exportBackup: 'تصدير نسخة (JSON)',
      importBackup: 'استرجاع من نسخة', exportCsv: 'تصدير CSV', clearAll: 'حذف كل البيانات',
      clearConfirm: 'تحذف كل المصاريف من الجهاز؟ مفيش رجوع.',
      storage: 'التخزين', storageOk: 'بياناتك محفوظة على الجهاز وبتفضل موجودة.',
      newCat: 'اسم فئة جديدة', addCat: 'إضافة فئة',
      removed: 'تم الحذف', backupDone: 'تم تنزيل النسخة', restored: 'تم الاسترجاع',
      restoredBad: 'الملف ده مش نسخة مصاريف.',
      scan: 'جاري المسح', page: 'صفحة', of: 'من',
      importDone: 'تم استيراد', statementsSaved: 'كشف في السجل',
      errFile: 'مش قادر أقرأ الملف.', errEmpty: 'الملف مفيهوش نص مقروء.',
      hintPdf: 'لو الـPDF صورة مسحوبة، خد سكرين شوت بدلًا منه.',
      insightTop: 'معظم فلوسك راحت لـ', insightUp: 'المصاريف زادت', insightDown: 'المصاريف قلت',
      overBudget: 'زيادة عن الميزانية بـ', leftInBudget: 'فاضل من الميزانية',
      receiptsOn: 'إيصال مرفق', seeReceipt: 'اضغط لعرض الإيصال',
      sourceManual: 'يدوي', sourceStatement: 'كشف', month: 'الشهر',
      noEntriesDay: 'مفيش مصاريف', quickAdd: 'إضافة سريعة',
      editCats: 'اضغط مطوّل لتغيير الاسم، و × للحذف.',
      delCatConfirm: 'تحذف الفئة؟ المصاريف القديمة هتفضل باسمها.',
      budgetLeft: 'فاضل من الميزانية', budgetSpent: 'مصروف من',
      dayTotal: 'إجمالي اليوم', entriesCount: 'عمليات',
      ofTotal: 'من الإجمالي', change: 'تغيير', other: 'أخرى',
      addIncome: 'إضافة دخل',
      spent: 'صرفت', received: 'استلمت', moneyIn: 'داخل', moneyOut: 'خارج', netLabel: 'الصافي',
      monthSummary: 'الشهر ده',
      statement: 'كشف حساب', moneyIn: 'داخل', moneyOut: 'خارج', net: 'الصافي',
      savePdf: 'حفظ PDF', openOriginal: 'افتح الملف الأصلي', back: 'رجوع',
      sync: 'المزامنة', syncSignedIn: 'متزامن مع حساب جوجل', syncSignedOut: 'غير متصل',
      syncSignIn: 'تسجيل الدخول بجوجل', syncSignOut: 'تسجيل الخروج', syncPending: 'في انتظار الرفع',
      syncLocal: 'كل حاجة على الجهاز. المزامنة مقفولة.',
      install: 'تثبيت', installTitle: 'ثبّت مصاريف على الشاشة الرئيسية', installHint: 'بيفتح ملء الشاشة زي أي تطبيق وبيشتغل بدون نت.'
    }
  };
  let lang = 'en';
  function t(key) {
    const d = dict[lang] || dict.en;
    return d[key] != null ? d[key] : (dict.en[key] != null ? dict.en[key] : key);
  }
  function setLang(l) {
    lang = dict[l] ? l : 'en';
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const k = el.getAttribute('data-i18n');
      el.textContent = t(k);
    });
  }
  function getLang() { return lang; }
  window.I18N = { t, setLang, getLang, dict };
})();
