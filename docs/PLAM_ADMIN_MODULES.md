# PLAM Admin — Team Modules Integration

This document describes the team modules integrated into `/plam-admin` from the former
standalone PLAM PWA, using the existing Next.js app, Firebase project and design system.

## Modules

| Route                        | Access          | Purpose                                                                                                                                                                                                                                                             |
| ---------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/plam-admin/casos`          | `rescatista+`   | Operational case list built on top of `animals` + `animalPrivateInfo` (no duplicate case collection). Quick stage/zone updates, `nodisp` stage, litter creation, web visibility alerts and a combined timeline (with vet costs + vaccine status for finance users). |
| `/plam-admin/avisos`         | `rescatista+`   | Team chat with urgent messages, replies, reactions, animal linking, pending pickup/event chips and live updates.                                                                                                                                                    |
| `/plam-admin/para-vos`       | `rescatista+`   | In-app notification center: new cases, receipts, chat, pickups, events, adoptions and due follow-ups since the last visit, plus category toggles.                                                                                                                   |
| `/plam-admin/agenda`         | `rescatista+`   | Publication slot agenda (7 days + history), reserve/release/publish, `programado` state, "No lo publiqué", Google Calendar link, urgent slots, in-app reminders and the Events / adoption fairs view (`jornadas` + `jparts`).                                       |
| `/plam-admin/seguimientos`   | `rescatista+`   | Existing adoption follow-up dashboard enriched with follow-up outcomes, outcome filtering, WhatsApp links, castration tracking and optional team notices.                                                                                                           |
| `/plam-admin/colaboraciones` | `financeAccess` | Donation receipt submission, destination accounts, verification workflow and automatic accounting income creation.                                                                                                                                                  |
| `/plam-admin/insumos`        | `rescatista+`   | Supply inventory with stock movements, loans, history, low-stock alerts and optional animal event logging, plus sub-tabs for pickups ("Para levantar", `levantar`) and fundraiser cups (`tazas`, `tazaVentas`).                                                     |
| `/plam-admin/contabilidad`   | `financeAccess` | Finance accounts (UYU/USD, expense-only), balance, monthly KPIs, category breakdown and movements, plus sub-tabs for veterinary current accounts (`vets`, `vetMovements`) and vaccine requests (`vaccineRecords`, `vaccineLitters`).                                |
| `/plam-admin/perfil`         | `rescatista+`   | Notification preferences and web push activation.                                                                                                                                                                                                                   |

## Finance access

Finance modules are protected in three layers:

1. **UI**: nav items are hidden and route pages are wrapped in `FinanceGuard`.
2. **Auth context**: `/api/check-user` returns `financeAccess` (flag on `authorizedEmails` or
   superadmin role).
3. **Firestore rules**: `isFinance()` requires `role == 'superadmin'` or
   `financeAccess == true` on the user's `authorizedEmails` document. It protects `colab`,
   `financeAccounts`, `financeMovements`, `vets`, `vetMovements`, `vaccineRecords`,
   `vaccineLitters` and the `config/colab`, `config/fin`, `config/vetSettings` +
   `config/vaccineSettings` documents.

Only a `superadmin` can toggle `financeAccess` from `/plam-admin/usuarios`. Regular admins
cannot grant it to themselves or others.

## Access requests

Google-authenticated users who are not in `authorizedEmails` are no longer signed out
immediately. `/login` lets them submit an access request stored at
`accessRequests/{email}`. Admins see pending requests in `/plam-admin/usuarios` and can
approve (choosing a role) or discard them.

## Push notifications and automation (Spark plan, no Blaze)

Everything runs on Vercel + Firebase Spark (no Cloud Functions, no Cloud Scheduler):

- Public VAPID key: set `NEXT_PUBLIC_FIREBASE_VAPID_KEY` in `.env.local` and Vercel.
- Client: `/plam-admin/perfil` requests notification permission and stores the FCM token in
  `notificationSettings/{email}`.
- Service worker: `public/sw.js` receives the public Firebase web config via the
  registration query string and handles background push notifications and click actions.
- `POST /api/plam/notify`: called by the client after creating a chat/notice, uploading a
  receipt, creating a case, announcing a pickup or event, or releasing an agenda slot. It
  verifies the Firebase ID token, reads Firestore through the REST API and sends FCM HTTP v1
  messages using a service account JWT signed with Node `crypto` (no `firebase-admin`
  dependency). Notification preferences live in `notificationSettings/{email}` (`prefs` and
  `seen` markers for the `/plam-admin/para-vos` bell).
- `GET/POST /api/plam/cron`: protected by `CRON_SECRET`. Runs 30 minute agenda reminders and
  the daily follow-up summary (once per day after 9:05 in America/Montevideo). Call it every
  5 minutes with a free external scheduler such as cron-job.org:
  `https://www.porlosanimalesmaldonado.org/api/plam/cron?secret=<CRON_SECRET>` (or send the
  secret via `x-cron-secret` / `Authorization: Bearer`).

Server-only environment variables required on Vercel:

- `FIREBASE_SERVICE_ACCOUNT_EMAIL`
- `FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY` (keep `\n` line breaks; can be stored as a single
  line with escaped `\n`)
- `CRON_SECRET`

The old hourly website synchronization is gone: cases now read the same `animals` and
`animalPrivateInfo` collections used by the public site.

## Deploying Firestore rules

The Next.js app stays on Vercel. Firestore rules are deployed to the same Firebase project
(no Blaze plan required):

```bash
pnpm dlx firebase-tools deploy --only firestore:rules --project por-los-animales-maldona-c5cf0
```
