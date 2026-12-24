// TEMPORARY helper until the sign-in/sign-up pages exist.
// 1) Run frontend + backend, open http://localhost:3000, open DevTools -> Console, paste this, press Enter.
// 2) Refresh the page: you are now logged in (the cookie is set on localhost:3000 via the rewrite).
fetch("/v1/auth/signup", {
  method: "POST",
  credentials: "include",
  headers: { "Content-Type": "application/json", "X-User-Timezone": Intl.DateTimeFormat().resolvedOptions().timeZone },
  body: JSON.stringify({
    firstName: "Harshitha", fullName: "Harshitha K", email: "you@example.com",
    password: "choose-a-password", timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  }),
}).then((r) => r.json()).then(console.log);
// Already signed up? use "/v1/auth/signin" with just { email, password }.
