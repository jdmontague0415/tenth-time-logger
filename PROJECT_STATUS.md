# V1 verification

Node checks passed for rounding, transitions, duplicate taps, session recovery from serialized records, half-up ties, midnight, short and long DST days, invalid backups, Sheets table conversion and CSV escaping. Live Google API access and physical iPhone behavior require separate verification.

## iPhone acceptance checklist

- Install from Safari, launch online, then use airplane mode. Close and reopen from the icon. Check safe areas, small-screen keyboard, dark mode, labels and text sizes.
- Create a disposable task, lock for three minutes, return and verify 0.1 projected. Tap it again and switch rapidly. Confirm one active timer and matching boundaries after reopening. Stop and confirm breaks stay blank.
- Save two separate two-minute entries. Both stay visible at 0.0 and together contribute zero. Confirm overlap prompt, deletion, rename, archive, favorites, week navigation, copy and target.
- Try a task containing angle brackets and a leading equals sign. Verify literal display, safe CSV and Sheets text. Verify overnight warning and correction.
- Export and restore JSON. Confirm bad dates and duplicate IDs are refused. Check an unrelated profile starts empty. Test an update while tracking.
- With synthetic data only, follow README to connect, sync, disconnect network, edit, reconnect and retry. Check no duplicates, no anonymous Sheet access, no cached Google responses, restore and disconnect. Keep a JSON backup until verified.


GitHub Pages opened at 375 × 812 in Chrome. In a separate browser profile a synthetic task with angle brackets rendered as text, survived reload while running and stopped at 0.0 hours. OAuth configured in testing mode. Physical iOS, airplane mode and authorization still need verification.
