# Backend Error Handling Guidelines

## Upstream Proxy Errors

1. **Preserve Upstream Status & Body**: Whenever `KOMODO_UPSTREAM` answers with any HTTP status (`2xx`, `3xx`, `4xx`, `5xx`), forward status code, headers (including multi-value `Set-Cookie`), and body verbatim without rewriting error JSON. Komodo UI relies on Core's exact `{ error, trace }` payload and status (`401`/`403`/`429`) to detect refused tokens, disabled users, and re-authentication requirements.
2. **Upstream Unreachable / Connection Refused / Timeout**:
   - Return HTTP `502 Bad Gateway` (or `504 Gateway Timeout` on timeout) with JSON body:
     ```json
     {
       "error": "Upstream Komodo Core unreachable",
       "code": "UPSTREAM_UNREACHABLE",
       "upstream": "http://127.0.0.1:9120"
     }
     ```
   - Never leak stack traces, credentials, or internal socket errors in production responses.
   - Note: Because `mogh_auth_client` distinguishes Core's own `401`/`403` from proxy `502`/`504`, returning `502`/`504` ensures the UI enters `WaitingForCore` retry mode instead of falsely logging the user out!
3. **WebSocket Upgrade Failures**:
   - If the upstream socket refuses connection or closes before `101 Switching Protocols`, return a clean HTTP `502 Bad Gateway` response on the raw client socket and destroy both sockets cleanly without leaving leaked file descriptors.
   - Wire bidirectional `error` and `close` handlers so closing either side immediately terminates the peer socket.
4. **Static File & Path Validation Errors**:
   - Any path resolving outside `STATIC_DIR` returns `403 Forbidden`.
   - Non-GET/HEAD requests on unknown non-API paths return `405 Method Not Allowed`.
   - Missing `web/dist/index.html` returns `503 Service Unavailable` with a clear actionable message.
