# Backend Logging Guidelines

## Format & Levels

- Emit concise, structured single-line logs to `stdout` / `stderr` (`[ISO-timestamp] [LEVEL] message ...`).
- Levels controlled by `LOG_LEVEL` (`error`, `warn`, `info`, `debug`; default `info`).
- On startup, log:
  - Listening `HOST:PORT` (e.g., `0.0.0.0:19204`)
  - Normalized `KOMODO_UPSTREAM` origin (protocol + host + port only; strip any accidental userinfo!)
  - Static directory presence check

## Strict Redaction Rules

NEVER log any of the following:
- `Authorization`, `Cookie`, `Set-Cookie`, `X-API-KEY`, `X-API-SECRET`, `X-API-SIGNATURE`, or any post-quantum signature headers
- Query string values on `/auth/*` or `/?token=...` (strip query params from logged URLs!)
- Request or response bodies (which may contain passwords, TOTP secrets, private signing keys, secret variables, or container env vars)
