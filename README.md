# Pangea Ops

Pangea's internal work OS: **Monday-style boards** for project management and a **CRM**, in one app with one login.

Built with Next.js 15 (App Router), Supabase (Postgres, Auth, Realtime, row-level security) and Tailwind. It's meant to run on Vercel and Supabase free tiers.

## What's in it

**Boards** (`/boards`)
- Boards built from templates (Project, Content calendar, Blank)
- Colored groups that you can collapse, rename, recolor or delete
- Custom columns: Status, Person, Date, Priority, Text, Numbers, Link, Checkbox. You can rename, reorder, resize and delete them, and edit status/priority labels.
- Inline editing in every cell. Status and priority summary bars per group, with number sums and checkbox counts.
- Item side panel with an **updates** thread (comments) and all of the item's fields
- **Kanban** view with lanes from any status or priority column; drag cards to change status
- Search, a "My items" filter, move to group, duplicate, delete
- Realtime: changes from teammates show up live

**CRM** (`/crm`)
- **Deals pipeline**: a drag-and-drop kanban across stages, with stage totals, open pipeline and won amounts, a list view, search and "My deals"
- Deal page: stage stepper, editable fields, an activity timeline (notes, calls, emails, meetings, tasks with due dates)
- **Companies** and **Contacts**: a list and a detail page for each, with related deals and activity. The company page also rolls up activity from its contacts and deals.
- **PM ↔ CRM link**: "Create task on a board" from any deal. Board items can be linked to a deal in the item panel.

**Team and access**
- Email+password or magic-link sign-in, invite-only
- An optional email-domain allow-list. When it's set, people outside the listed domains can sign in but see nothing.
- Every active team member can read and write everything, enforced in the database with RLS

## Setup (about 15 minutes)

1. **Create a Supabase project** at [supabase.com](https://supabase.com) (free tier is fine).
2. **Run the schema**: Supabase → SQL Editor → paste in `supabase/migrations/0001_init.sql` → Run.
3. **(Optional) Lock it to Pangea emails**: run
   ```sql
   insert into public.allowed_domains values ('itspangea.com');
   ```
4. **Turn off public sign-ups**: Authentication → Providers → Email → disable "Allow new users to sign up". (Invites still work.)
5. **Invite the team**: Authentication → Users → Invite user. Each person signs in with the magic link, then sets a password under Settings.
6. **Set redirect URLs**: Authentication → URL Configuration. Set the Site URL to your Vercel URL and add `https://<your-app>/auth/callback` to Redirect URLs.
7. **Deploy to Vercel**: import this repo and add two environment variables from Supabase → Project Settings → API:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`

### Local development

```bash
cp .env.example .env.local   # fill in the two values
npm install
npm run dev                  # http://localhost:3000
```

## Admin tasks (SQL editor)

```sql
-- deactivate someone who left
update public.profiles set is_active = false where email = 'someone@itspangea.com';
-- activate someone outside the allowed domain (e.g. a contractor)
update public.profiles set is_active = true where email = 'contractor@gmail.com';
-- rename / recolor / reorder pipeline stages
update public.pipeline_stages set name = 'Discovery' where name = 'Meeting';
```

## Project layout

```
supabase/migrations/0001_init.sql   schema, RLS, triggers, seed pipeline stages
src/app/(app)/boards                board list + board page (table / kanban)
src/app/(app)/crm                   deals, companies, contacts
src/components/board                useBoard hook (data + realtime), cells, group table, item panel, kanban
src/components/crm                  activity timeline, deal form, shared fields
src/lib                             supabase clients, types, defaults, team context
```

## Known limits / next ideas

- Pipeline totals add raw values across currencies. Keep deals in one currency, or add FX conversion.
- No automations yet (e.g. "when status → Done, notify owner"). Supabase database webhooks + an edge function are the natural place.
- Rows reorder via "Move to group", not drag-and-drop within the table.
- No file attachments, timeline/Gantt or calendar views yet.
