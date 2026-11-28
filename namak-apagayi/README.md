# 🎄 ՆԱՄԱԿ ԱՊԱԳԱՅԻ ԻՆՁ

Digital Christmas time capsule for 11 participants. Each person writes a letter on their own phone
on 28.11.2026. It is sealed and can be opened only on **28.11.2027** (00:00 Yerevan time).

One page (`index.html`) runs in two modes.

| | Claude Artifact (live now) | Netlify site (server-side lock) |
|---|---|---|
| Link | https://claude.ai/artifact/NnxiFgwFxB2AWdWSvChChg | your `*.netlify.app` URL |
| Storage | Artifact shared database | Netlify Blobs |
| Who can write | claude.ai accounts the owner shared the artifact with | anyone with the link |
| Letter privacy | encrypted on the phone with the participant's key, plus per-person access rules | encrypted on the phone, plus optional SERVER_KEY layer |
| Date lock | page checks the store's server clock (client-side check) | **server refuses to return letters before the date** |
| 11-letter limit | checked by the page | enforced by the server |
| Admin | artifact owner sees count + encrypted backup | `/#admin` + ADMIN_TOKEN: count + encrypted backup |

## Privacy model (both modes)

* After sealing, the participant gets a secret key such as `K7QM-3XPA-9TRD-H2WE`.
  The letter is encrypted in the browser (PBKDF2-SHA256 250k → AES-256-GCM). Only ciphertext leaves the phone.
* Nobody can read a letter without that key, including the administrator. **A lost key cannot be recovered.**
* Participants can download an encrypted backup of their own letter. The admin can download an encrypted
  backup of all letters. Both open only with each participant's key.

## Deploy the server version (Netlify)

```bash
cd namak-apagayi
npm install
npx netlify-cli login           # or set NETLIFY_AUTH_TOKEN
npx netlify-cli init            # create/link a site
npx netlify-cli env:set ADMIN_TOKEN "<long random password>"
npx netlify-cli env:set SERVER_KEY "$(openssl rand -base64 32)"   # optional extra encryption layer
npx netlify-cli deploy --build --prod
```

The build writes `public/index.html` (the same page, switched to the `/api` backend).
Netlify Blobs needs no extra setup on Netlify.

API (`netlify/functions/api.mjs`):

* `GET /api/status`: count, max, server time
* `POST /api/seal {id, payload}`: stores ciphertext (`id` = SHA-256 of the participant key; 409 if it exists, 403 when 11 are stored, 423 after the opening date)
* `POST /api/open {id}`: **423 before 28.11.2027**, then returns the ciphertext
* `GET /api/admin`, `GET /api/admin/backup`: `Authorization: Bearer ADMIN_TOKEN`

## Limits of the Artifact version

* Each participant needs a claude.ai account, and the owner must share the artifact with them.
  On a personal plan that means inviting them by email as **Editors**. Editors can also publish new versions of the page.
  On Team/Enterprise plans, members can be given **Contributor** access instead.
* The opening date is checked by the page (using the store's server time), not by a server.
  A participant could technically decrypt their own letter early with their key and developer tools.
  Other people's letters stay unreadable without their keys.
* The artifact owner (or an Editor) could later publish looser access rules. The letters would still be
  encrypted with participant keys.
