# Security and Privacy

## Scope

This application is a research prototype and is not intended
for production biometric authentication.

## Local research mode

- The backend binds to 127.0.0.1.
- Research templates and evaluation records are stored locally.
- Local databases and participant data are excluded from Git.
- Local API endpoints are intended for trusted research use.

## Protected demo mode

The protected demo is intended for supervised demonstrations.

- HTTP Basic Authentication protects the application and API.
- Remote demonstrations require HTTPS.
- SQLite uses an independent in-memory database.
- User and attempt listing endpoints are disabled.
- Research attempt logging is disabled.
- Existing enrollment templates cannot be overwritten.
- Enrollment capacity is limited to 20 users.
- Authenticated API requests are limited to 120 per minute.
- State-changing requests require the configured origin.
- Responses use Cache-Control: no-store.

## Environment variables

| Variable | Purpose |
|---|---|
| DEMO_MODE | Enables protected demo mode |
| DEMO_PASSWORD | Access password, at least 16 characters |
| DEMO_ORIGIN | Exact permitted origin |
| PORT | Demo server port |
| HOST | Demo server bind address |

The Basic Authentication username is `demo`.

Passwords must remain in server-side environment variables
and must never be committed to Git or embedded in client code.

## Validation

Automated integration tests cover access control, origin
validation, restricted endpoints, enrollment overwrite
protection, authorized deletion, and rate limiting.

## Limitations

- Browser-generated biometric evidence is trusted by the server.
- Shared demo credentials do not provide individual authorization.
- Authorized demo visitors can delete demo users.
- Rate limiting is global and applies after authentication.
- A synthetic rejected verification was processed without storing an attempt record. Accepted verification and local research logging require separate validation.
- In-memory storage is not a guarantee of secure memory erasure.
- Public deployment requires separate model licensing review.

The protected demo must not use real research databases.
