# Contributing

Keep the published calculation and the 2027 reconstruction modes distinct.
Never silently tune a new calendar from its own data and then describe it
as an independent validation. Record source year, timezone, provenance,
fit/holdout split and civil DST dates. Keep numerical constants synchronized
among ports, update canonical serialization digests only for an intentional
method change, and run tests for complete ordinary and leap years.

Do not commit third-party calendar images, PDFs, full CSVs, tokens, private
source data or contact information. Use external local verification scripts.
Submit discrepancies with date, mode, source link and observed/expected time.
For future-year claims, validate a truly separate, correct published calendar.
