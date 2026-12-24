# Running the panel as a Dokploy Stack

`stack.yml` runs the panel on a Dokploy server, with Dokploy's Traefik in front. It expects a
Quarkino Core instance that already answers on a public https address; core's own
`deploy/dokploy` sets one up.

## The first deploy

1. **Point the domain at the server**, for example `admin.example.com`.
2. **Create a Stack** in Dokploy and paste `stack.yml` as its compose file. The image is public, so
   no registry credential is needed.
3. **Fill in the Environment tab** from `.env.example`. `API_BASE_URL` is the only line you must
   change.
4. **Add the domain**: Domains → service `quarkino-panel`, port `3000`, HTTPS on. The panel does not
   work over plain http: its session cookies are `Secure`, and the browser drops them.
5. **Deploy**, open the domain, and sign in with the owner's account of the API.

## On the API's side

In the API's Stack, set `ADMIN_APP_URL=https://admin.example.com`, or the link in a password-reset
email opens the API's address. The panel needs no entry in `CORS_ORIGIN`: the browser only ever
calls the panel, and the panel's server calls the API.

Passkeys are tied to an address as well. Before anybody registers one, set
`security_webauthn_rp_id` (`admin.example.com`) and `security_webauthn_origin`
(`https://admin.example.com`) in the panel's settings.

## Day to day

- **A new version**: redeploy the Stack. With `PANEL_IMAGE` on `main` that brings the newest build;
  with a commit's tag, change the tag first. The old container serves until the new one is healthy.
- **Going back**: set `PANEL_IMAGE` to the earlier commit's tag and redeploy. The panel stores
  nothing, so there is no data to move.

## When something is wrong

- **The deploy stops with "set API_BASE_URL"**: the Environment tab has no value for it.
- **Every sign-in says the server cannot be reached**: the container cannot open `API_BASE_URL`. From a
  terminal on the service:
  `node -e "fetch(process.env.API_BASE_URL+'/health').then(r=>console.log(r.status),console.error)"`.
  On one server, a firewall that refuses its own public address does this.
- **Signing in works and the next page asks again**: the domain is open over http.
- **404 from Traefik**: the domain's service or port is not the one in step 4.

## One address for everybody

The API sees every operator at the panel server's address, not their own. So the sign-in log shows
one address, and a block on it, or the limit on failed sign-ins, falls on everybody at once.
