# Running the panel as a Dokploy Stack

`stack.yml` runs the panel on a Dokploy server, with Dokploy's Traefik in front. It expects a
Quarkino Core instance that already answers on a public https address, best on the same server;
core's own `deploy/dokploy` sets one up.

## The first deploy

1. **Point the domain at the server**, for example `admin.example.com`.
2. **Create a Stack** in Dokploy and paste `stack.yml` as its compose file. The image is public, so
   no registry credential is needed.
3. **Fill in the Environment tab** from `.env.example`. Two lines are yours: `API_PUBLIC_URL`, the
   API's public address, and `API_BASE_URL`, where the panel's server calls it. On one server that is
   `http://<core stack name>_api:4000`; `docker service ls` shows the name that ends in `_api`.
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
  with a release's or a commit's tag, change the tag first. The old container serves until the new one is healthy.
- **Going back**: set `PANEL_IMAGE` to the earlier tag and redeploy. The panel stores
  nothing, so there is no data to move.

## When something is wrong

- **The deploy stops with "set API_BASE_URL"**: the Environment tab has no value for it.
- **Every sign-in says the server cannot be reached**: the container cannot open `API_BASE_URL`. From a
  terminal on the service:
  `node -e "fetch(process.env.API_BASE_URL+'/health').then(r=>console.log(r.status),console.error)"`.
  An inner address with the wrong Stack name does this, and so does a public one on a server whose
  firewall refuses its own address.
- **Pictures and the logo do not load**: `API_PUBLIC_URL` is missing or is not the address the API
  serves them from.
- **Signing in works and the next page asks again**: the domain is open over http.
- **404 from Traefik**: the domain's service or port is not the one in step 4.

## Whose address the API sees

The API blocks an address after too many failed sign-ins, so it has to see each operator's own. The
panel reads it from what Traefik wrote and sends it on with every call. Two things make that work:

- `API_BASE_URL` is the inner address. Through the public one, Traefik replaces the operator's
  address with the panel's, and one operator's wrong passwords block everybody.
- The API's `TRUST_PROXY` is `true`, which is its default.

To check: sign in, then open System → Security → sign-ins. The newest row shows your own address.
