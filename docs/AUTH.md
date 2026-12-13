# Stage 3 - Authentication and roles

Implemented by hand (no auth library) in [`web/lib/auth.js`](../web/lib/auth.js).

## Password storage

- At registration the password is hashed with **bcrypt** (`bcryptjs`, cost 10). The hash contains
  the algorithm, the cost and a random salt: `$2b$10$<22-char salt><31-char hash>`.
- Only `users.password_hash` is stored, never the password. At login `bcrypt.compare` recomputes the hash.
- bcrypt is slow on purpose (tens of milliseconds per hash): brute-forcing a stolen hash is expensive.
  That is also why login is the slowest request in the load test.
- The fixtures use `crypt('Password123!', gen_salt('bf', 10))` from the `pgcrypto` extension,
  which produces the same bcrypt format, so they work with `bcryptjs`.
- Password rules: minimum 8 characters. Changing the password requires the current one.

## Sessions (server-side, stored in the database)

1. **Login** (`POST /api/auth/login`): after the password check a random 32-byte token is generated
   (`crypto.randomBytes`).
2. The token goes to the browser in the cookie `fc_session`; the table `sessions` stores only its
   **SHA-256 hash** and `expires_at` (7 days). A copy of the database cannot be used to log in.
3. **Every request**: the cookie token is hashed and looked up:
   ```sql
   SELECT u.id, u.email, u.full_name, r.name AS role
   FROM sessions s JOIN users u ON u.id = s.user_id JOIN roles r ON r.id = u.role_id
   WHERE s.token_hash = $1 AND s.expires_at > now() AND u.is_active
   ```
   No row = not logged in. `React.cache` makes this run once per request.
4. **Logout** deletes the session row and the cookie. Deactivating a user (`is_active = false`)
   invalidates all of his sessions immediately. The admin can delete single sessions.

Cookie flags: `HttpOnly` (JavaScript cannot read it), `SameSite=Lax` (not sent with cross-site POSTs),
`Secure` when `COOKIE_SECURE=true` (HTTPS), `Max-Age` 7 days.

## Roles and authorization

Three roles in the `roles` table: **admin**, **trainer**, **client**.

Authorization is always done on the server:

| Level | How |
|---|---|
| Pages | `requirePageUser(['trainer'])` in `app/trainer/layout.js` etc. redirects to `/login` or to the user's own area. |
| API routes | `requireUser(['client'])` returns **401** (not logged in) or **403** (wrong role). |
| Data | `lib/access.js`: a client only reaches his own rows (`WHERE client_id = <me>`); a trainer only the clients with an **active subscription** to him; the admin everything. Rows of other users answer **404** (they "do not exist" for you). |
| Subscription | Client tools require an active subscription: **402** otherwise (locked screen in the UI). |
| Fields | Values that must not come from the browser (`client_id` of a client, `trainer_id`, prices, commission) are set by the server. |

### What each role can do

| Action | Client | Trainer | Admin |
|---|:---:|:---:|:---:|
| Log food, sets, weight, photos | own | - | - (admin data pages) |
| See a client's diary, workouts, photos | own | own clients | all |
| Plan workouts, set goals, check-in schedule | tools-only: own workouts / goals | own clients | data pages |
| Subscribe / cancel | ✓ | - | data pages |
| Review a trainer | if he was a client | - | delete (moderation) |
| Edit / delete a food | own, not verified | own, not verified | all + verify / hide |
| Public profile, transformations | - | own | data pages |
| Settings, billing, all tables, platform reports | - | - | ✓ |

## Other protections

- **SQL injection**: every value is a parameter (`$1, $2 ...`); table / column names in the generic admin
  CRUD come only from the configuration file, never from the request.
- **Account enumeration**: same message for unknown email and wrong password, and a bcrypt comparison
  is done even when the email does not exist (same response time).
- **Uploads**: only JPG / PNG / WEBP / HEIC, max 10 MB, random file names, and the file path is checked
  against `../` (path traversal). Check-in photos are served only after an access check.
- Registration cannot create admins. `password_hash` is never returned by the API.

## Known limits

No rate limiting on login, no email verification or password reset, no CSRF token (SameSite=Lax only),
HTTP (not HTTPS) when running locally.
