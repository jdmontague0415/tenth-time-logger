# Tenth

A single-device work log. [Launch Tenth](https://jdmontague0415.github.io/tenth-time-logger/). In Safari tap Share → Add to Home Screen → Add. Open the installed icon while online and let it finish loading. Use the icon consistently. Safari and installed copies may have separate storage.

Type a new name under Quick select and press Create & start. Tap another card to switch or Stop for breaks. Tap activity to correct a session. For a historical entry first create its task in Tasks, then use Manual entry on Today or Time Card. Time Card includes live projections. Stop before copying final totals.

Each session rounds independently at three minutes, nine minutes and subsequent six-minute midpoints. A session spanning midnight distributes the rounded total in proportion to elapsed milliseconds using cumulative rounding. Times use the reporting zone. Check edits during the repeated fall-back hour. The date editor cannot distinguish the two occurrences of a newly entered ambiguous local time.

## Privacy and recovery

No server account needed. IndexedDB is unencrypted and may be evicted. GitHub Pages projects on the same hostname share a browser origin. Only host trusted code there. Keep device access private, follow employer policy, export JSON regularly and store it securely. CSV exports include deletion flags in the detail file. JSON and Sheets retain deleted records for synchronization. Clear local data also removes the local recovery snapshot. It leaves exported files and the remote sheet intact.

## Optional private Google backup

For the deployed personal installation, the project and client are configured. In Settings choose Connect Google Sheets, keep the prefilled ID, leave the existing sheet blank and tap Save. Authorize the designated test account. For a separate deployment follow the steps below.

1. In [Google Cloud](https://console.cloud.google.com/) choose the intended personal account. Create a dedicated project named Tenth. Enable Google Sheets API and Google Drive API in APIs & Services → Library.
2. In Google Auth Platform configure Branding with Tenth and your email. Select External and Testing under Audience, add your personal email as a test user. Under Data Access add only https://www.googleapis.com/auth/drive.file .
3. Create a Web application OAuth client under Clients. Add https://jdmontague0415.github.io as an authorized JavaScript origin without a path. No redirect URL is needed for this popup flow. Keep the client secret out of the app.
4. In the installed app select Settings → Connect Google Sheets. Enter only the web client ID ending in .apps.googleusercontent.com. Leave sheet ID empty for a new private Tenth Time Log. Allow popups and sign in. Confirm Restricted sharing and verify a disposable entry in all tabs before relying on backup.
5. On a replacement phone use the same OAuth project and account. Enter the existing file ID between /d/ and /edit in its Sheets URL when connecting. Confirm restore after reviewing counts. On a linked phone choose Sign in again and cancel the upload prompt before restoring. Recover pre-restore backup rolls back the most recent local replacement.
6. Keep the sheet unshared and app-managed. Do not edit tabs directly. Each successful atomic upload replaces the four tables using typed literal cells. Completed sessions feed the summary. Active entries retain their start. Only use one writer. Reauthorize after closing or expiry because tokens are memory-only. Failed writes leave local data intact. Reconnect and retry. Disconnect stops local synchronization. Revoke the app separately in your Google account if desired.

## Development

No build. Serve the directory on localhost or HTTPS. Run `node test.mjs` with Node 22+. Publish main at repository root with GitHub Pages. Increment the cache name in sw.js for every release and keep its file list current. The version 1 database holds a transactional snapshot and one pre-restore copy. Add future migrations in onupgradeneeded. Never commit exports or credentials.
