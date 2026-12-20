# Masareef on Firebase — what he does, and what the app does

## His part (about five minutes, all in the browser)

1. Go to console.firebase.google.com and sign in with the Google account he wants to own the data.
2. "Create a project" → name it `masareef` → turn Google Analytics off → Create project.
3. Left menu: Build → Authentication → Get started → Sign-in method → Google → Enable → Save.
4. Build → Firestore Database → Create database → location `eur3` (Europe) → Start in production mode.
5. Project settings (gear icon) → Your apps → the `</>` web icon → nickname `masareef` → Register app. It shows a `firebaseConfig` block; send that block over. It is public by design and safe to share — the security rules, not the config, are what protect the data.
6. Firestore → Rules tab → paste the rules below → Publish.

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /u/{uid}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```

7. On the phone, open the app and tap "Sign in with Google" once. That is the only login step he ever does.

## What the app does with it

- Data lives under `u/{uid}/entries/{id}`, `u/{uid}/receipts/{id}`, `u/{uid}/statements/{id}`, `u/{uid}/meta/settings`.
- Rules above mean only his signed-in account can read or write that tree. The config in the page is not a credential; a stranger who copies it gets nothing without his Google account.
- Receipt photos are compressed on the phone (about 150–250 KB) and stored as a field on the receipt document, because Firebase Storage now needs the paid Blaze plan for new projects. Statement originals stay on the phone; the parsed lines and totals sync.
- Sync is unchanged from the design already built: write locally first, queue the change in IndexedDB, push the queue in the background, pull anything newer than the last sync, soft deletes so nothing resurrects.
- No network, no account, a paused project, a revoked rule — the outbox just grows. Logging never waits and never loses an entry.

## If he picks Postgres instead

Neon behind a Cloudflare Worker. The connection string lives in the Worker's environment, the app talks to the Worker over HTTPS, the Worker checks his sign-in and asserts the user id. Never the connection string in the page.
