# Supabase Backend Health Monitoring & Manual Project Recovery

## Important Limitation
> **Application-level monitoring cannot automatically resume a paused Supabase project.**
> Free-tier Supabase projects pause automatically after periods of inactivity. While MyLife OS continuously monitors reachability and protects user data locally in IndexedDB during downtime, only the project owner can restore a paused project manually through the Supabase Dashboard.

## How Health Monitoring Works
- MyLife OS performs a lightweight, read-only connectivity probe against `public.app_settings` (`SELECT id FROM app_settings WHERE id = 1 LIMIT 1`) with a 6-second timeout.
- No database passwords, `service_role` keys, or private user records are ever exposed to the frontend.
- Status shown in the **Admin Dashboard**:
  - **Online** — Database reachable (displays round-trip latency in `ms`).
  - **Temporarily unavailable** — Request timed out or returned HTTP `502`/`503`/`504` (common when paused or restarting).
  - **Connection error** — Network, DNS, or unexpected connectivity failure.
- **Data protection during outages:**
  - All user edits (diary entries, notes, tasks, habits, logs, expenses, goals) continue saving safely inside user-partitioned browser IndexedDB storage.
  - A non-blocking warning banner informs users without interrupting typing.
  - When connectivity returns to **Online**, queued changes retry synchronization safely.

## Manual Restoration Steps (Paused Supabase Project)
1. Sign in to the [Supabase Dashboard](https://supabase.com/dashboard).
2. Open your organization (**`RajaSab-tech`**) and select project **`mylife-os`** (`dzkzuravfjbiaxhpvbnm`).
3. If the project banner displays **"Project is paused"**, click **"Restore project"**.
4. Wait 1–3 minutes while PostgreSQL, Auth, Storage, and Edge Functions restart.
5. Confirm the project status shows **`ACTIVE_HEALTHY`** in the dashboard.
6. Return to MyLife OS → **Admin Dashboard** → click **Check Now** on the **Backend Health** card to verify status returns to **Online**.
7. Any changes entered by users while the project was paused will sync automatically once online (or via **Settings → Sync Now**).

## Optional External Admin Notifications
- By default, outages create **in-app notifications** inside MyLife OS.
- For external notifications (e.g., Slack, Discord, or email webhook), deploy a server-side alerting monitor or Edge Function with a server-only secret such as `ALERT_WEBHOOK_URL` (`supabase secrets set ALERT_WEBHOOK_URL=...`).
- Never place webhook URLs with embedded secrets, database passwords, or `service_role` keys inside frontend `VITE_*` variables.
