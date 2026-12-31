# Releasing the panel

A person decides when. Everything on `main` has passed the whole gate in the merge queue, so a
release only names a commit, builds its image and says so.

1. Check that the default core in `.github/workflows/journeys.yml` is the release of Quarkino Core
   the panel is made for, and that the journeys passed against it. The release notes name it.
2. Actions → **Release** → Run workflow, on `main`, with the version and no `v`: `1.0.0-rc.1` for a
   candidate, `1.0.0` for a stable release.

It refuses a version that another commit has, and a commit the merge queue has not tested. Then it
builds the image, starts it, and publishes:

- the git tag `v1.0.0-rc.1` and a GitHub release, marked as a pre-release for a candidate;
- `ghcr.io/quarkinocom/quarkino-panel:1.0.0-rc.1`, which never moves;
- for a stable release only, `1.0`, `1` and `latest`.

If a run fails half-way, run it again before anything else is merged: what is done stays.

`gh attestation verify oci://ghcr.io/quarkinocom/quarkino-panel:1.0.0-rc.1 --repo quarkinocom/quarkino-panel`
says which workflow and commit an image came from.

To put a release on a server, see [`deploy/dokploy`](../deploy/dokploy/README.md).
