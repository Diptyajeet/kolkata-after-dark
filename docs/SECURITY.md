# Security

## What could go wrong, and what stops it

| Threat | Protection | Where |
|---|---|---|
| An unapproved memory leaks | One public query with the status check. Property test with random histories | `server/memories.ts` |
| Somebody opens another person's item | The answer is "not found", the same as for an item that does not exist | `lockOwn` |
| A route forgets a check | Every JSON route is made by `route()`, which checks origin, sign-in, role, limit, then input | `server/http.ts` |
| Requests from other sites | Changes need the site's own `Origin`. Cookies are `SameSite=Lax`, HTTP-only, and secure on HTTPS | `server/http.ts`, `server/auth.ts` |
| Script injection | React escapes text. The policy allows only scripts with a fresh number for each page | `proxy.ts` |
| A harmful file | The type is read from the bytes. Photos are drawn again from pixels. Files come from another origin with `nosniff` and a sandbox policy | `server/pipeline.ts`, `edge/src/index.ts` |
| Hidden location in a photo | Removed by drawing it again. A test checks this | `server/pipeline.ts` |
| Reading private files | Only `public/` can be read. Files are copied there on approval and removed after | `server/files.ts` |
| Reusing an upload link | Signed for one name, type and size, and short-lived | `shared/src/token.ts` |
| Joining or flooding a live room | A token for a few minutes, an `Origin` check, 512 bytes a message, 60 messages in 10 seconds, 1000 people a room | `edge/src/index.ts`, `room.ts` |
| False calls between servers | The exact body is signed and the signature expires | `signBody` |
| Guessing sign-in links | Stored as a hash, work for ten minutes, limited requests | `server/auth.ts` |
| Becoming an admin | The address must be on `ADMIN_EMAILS` and proven by email | `getPerson` |

## Limits for each person

| Action | Limit |
|---|---|
| New or edited memory | 20 an hour |
| Uploads | 20 an hour |
| Reports | 10 an hour |
| Download or delete all data | 5 an hour |
| Sign-in links | 5 a minute |
| Reading a district | 240 a minute |

People without an account are counted by a hash of their network address that changes daily.

## Personal data

- Reading needs no account and sets no tracking cookies.
- Live positions are never stored.
- The sign-in library stores the network address and browser name with each session, and counts sign-in requests by address. This is needed for the limits. It is removed with the session, but it is not part of the data download.
- Error reports hold a message and a stack, never a memory or an email.
- "Delete my account" removes memories and files.

## Known gaps

1. **Sound files keep what is inside them.** They are not re-encoded, so a file made in another app may hold details such as a device name.
2. **Styles allow `unsafe-inline`.** The interface sets positions through style attributes. Scripts do not have this exception.
3. **A hidden photo can stay in a cache for 5 minutes.**
4. **The address of a visitor comes from a header.** Vercel overwrites `x-real-ip`. On another host, check that it does the same, or limits can be avoided.
5. **Files are not scanned for viruses.** Photos are redrawn. Sounds are only checked by type and size.
6. **Warning signs are simple patterns.** They help a moderator and decide nothing.
7. **`KAD_LOCAL=1` uses known secrets.** It is for a laptop only. Never set it on a server.
8. **No outside review has been done.**

Report a problem privately through GitHub: Security, then "Report a vulnerability", after the owner turns it on.
