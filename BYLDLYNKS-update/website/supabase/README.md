# BYLDLYNKS × Supabase

The website is connected to the project at `https://wujzluraszwnpphdfmdz.supabase.co`
(see [`config.js`](config.js)). The key there is the **publishable** key, which is safe in the browser.
Never put the **secret** key or the database password in any file.

## Database files (run in order in SQL Editor → New query → Run)
| File | What it does | Status |
|---|---|---|
| [`schema.sql`](schema.sql) | All 23 tables, security rules, triggers, starter categories | ✅ already run |
| [`002_permissions_and_contact.sql`](002_permissions_and_contact.sql) | Lets the website use the tables (RLS still protects rows), keeps phone numbers private, adds `contact_messages` | ✅ run (16 Dec 2026) |
| [`003_messaging.sql`](003_messaging.sql) | Real messaging: safer rules for joining a chat, live delivery of new messages | ✅ run (16 Dec 2026) |

**Changing the database later:** save each change as the next numbered file (`004_...sql`, and so on) in this folder, so GitHub always shows how the database was built.

## Auth settings (Supabase → Authentication)
- **URL Configuration:**
  - Site URL: `https://tmosetlha.github.io/FIXORA_PROTOTYPE_MOCKBOARDS/`
  - Under **Redirect URLs**, add `https://tmosetlha.github.io/FIXORA_PROTOTYPE_MOCKBOARDS/**` (with the `**` at the end). This is where the "confirm your email" link sends people; after clicking it they land straight in their dashboard.
- **Sign In / Providers → Email:**
  - With **Confirm email** on, new users must click a link before they can log in.
  - While testing, you can turn it off so sign-up goes straight to the dashboard.
  - Supabase's built-in email sender only allows a few emails per hour. For real launch, add your own SMTP under Authentication → Emails.

## Password reset
**Works now, by link:** the default Supabase email contains a reset link. Clicking it opens the site at "choose a new password", and after saving you're logged straight into your dashboard.

**To send a code instead (optional):** Supabase only lets you edit email templates after you connect your own email service
(Authentication → Emails → **SMTP Settings**; for example Resend, Brevo or your domain's email). Then open **Templates → Reset password** and replace the body with:
```html
<h2>Reset your BYLDLYNKS password</h2>
<p>Your code is:</p>
<p style="font-size:28px;font-weight:bold;letter-spacing:6px">{{ .Token }}</p>
<p>Type it into the BYLDLYNKS website to choose a new password. It expires soon. If you didn't ask for this, ignore this email.</p>
```
The site accepts either: the link, or the 6-digit code typed into the reset pop-up.

## How the website uses it
| Page | What happens |
|---|---|
| Register | Name, email, phone, password → choose role → `auth.signUp`. The database creates the profile automatically. |
| Login | `auth.signInWithPassword` → reads your role → opens your dashboard (admins choose one) |
| Dashboards | [`dashboard-auth.js`](dashboard-auth.js) sends signed-out people home and wrong roles to their own dashboard. Log out ends the Supabase session. |
| Home page | If you're already signed in, "Log in" becomes "My dashboard" |
| Contact form | Saved to `contact_messages`. Only admins can read them, in Table Editor. |
| Forgot password | Email → code → new password (typed twice) → logged straight into your dashboard |
| Dashboards → Messages | Real chats saved in `conversations` / `messages`; “New message” finds people by name; pros can “Message client” on a real job |

To switch back to prototype mode (no database), set `enabled: false` in `config.js`.

## Make yourself an admin
Create your account first (register on the site, or Authentication → Users → Add user), then run:
```sql
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = 'you@example.com');
```
