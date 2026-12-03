# 웹 베타 2단계 (로그인, 기기 간 이어짐, 회원 탈퇴) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A person can sign in (Google, Apple, Kakao, Naver), see the same notes on every device, keep working offline, and delete their account from inside the app.

**Architecture:** Signing in is optional; without it the app works exactly as in stage 1. Notes are flattened into small independent *items* (one per sector, idea and block) stored in one Supabase table protected by row-level security. A sync engine in `app/src/sync/` watches the zustand store, marks changed items dirty, pushes them, pulls what other devices wrote, and applies it to the store; the server stamps every write, so the last write to arrive wins per item. The engine talks to a small `Remote` interface, so it is tested against an in-memory fake; `supabaseRemote.ts` is the thin real adapter.

**Tech Stack:** @supabase/supabase-js (auth with PKCE, PostgREST, Realtime), Postgres row-level security, the existing Vite/React/zustand app, Vitest.

**Spec:** `docs/design.md` (sections 구조 > 이어지는 방식, 배포 방향 > 회원 탈퇴).

## Global Constraints

- The app must work with no account and with the Supabase env values absent (login UI hidden); no stage-1 test may change meaning.
- Only the publishable key is used in the app. No secret key anywhere in the repo.
- A person can read and write only their own rows (enforced by the database, not the app).
- A change appears on screen first, is saved on the device, then uploaded; offline changes are kept and uploaded later.
- Same item edited on two devices: the later write wins. Different items: both are kept.
- Account deletion is available inside the app and removes the account and every stored note.
- All user-facing text is Korean.
- Env names: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`. Table name `items`. Sync bookkeeping in localStorage key `idea-map-sync-v1`.
- This environment cannot reach supabase.co: everything touching the real service is verified by the person in a browser, and the hand-off message must say so.

## Review Focus

1. Two devices created notes offline: ids must not collide (new idea and block ids are unique across devices), and both sets survive the merge.
2. A different person signs in on the same device: the first person's notes must not be uploaded into the second account.
3. A pull arrives while a local change to the same item is still waiting to upload: the local change is not overwritten, and still uploads.
4. Upload fails (offline, expired session, server error): the change stays queued across reloads and retries; nothing is lost and no loop hammers the server.
5. A row from the server has a shape the app does not expect: it is repaired or skipped, never crashes the screen (reuse stage-1 repair).

---

### Task 1: Database script

**Files:** Create `supabase/migrations/0001_items.sql`, `supabase/README.md`

- [ ] **Step 1:** SQL, idempotent, safe to paste into the SQL Editor:
  - `items(user_id uuid not null default auth.uid() references auth.users on delete cascade, kind text check in ('sector','idea','block'), id text, data jsonb not null default '{}', deleted boolean not null default false, updated_at timestamptz not null default now(), primary key (user_id, kind, id))`, index on `(user_id, updated_at)`.
  - Trigger `before insert or update` sets `updated_at = clock_timestamp()` (clients cannot choose the time).
  - RLS enabled; one policy for `authenticated`: `using (user_id = auth.uid()) with check (user_id = auth.uid())`. No access for `anon`.
  - `alter publication supabase_realtime add table items` (guarded so a second run does not fail).
  - `delete_account()` — `security definer`, `set search_path = ''`, deletes `auth.users` row where `id = auth.uid()` (items go by cascade); `revoke all … from public, anon; grant execute … to authenticated`.
- [ ] **Step 2:** README in Korean: where to paste it, how to check it worked, how to turn on each login provider and which redirect URL to register. Commit.

### Task 2: Ids that are unique across devices

**Files:** Modify `app/src/store/store.ts`; Test `app/src/store/store.test.ts`

**Interfaces:** Produces `newId(taken: (id: number) => boolean): number` in `app/src/lib/id.ts` — `Date.now() * 1000 + random(0–999)`, bumped until not taken; always `> 1e12`, a safe integer, and increasing with time.

- [ ] **Step 1: Failing tests** — `newId` twice in the same millisecond gives different values; result is a safe integer greater than every sample id; `addIdea` and `addBlock` ids come from it (two stores seeded identically and adding a block each get different ids — simulate by calling `newId` with `Math.random` stubbed to different values).
- [ ] **Step 2:** Run — FAIL. **Step 3:** Implement; `addBlock`/`addIdea` use `newId`. **Step 4:** Run — PASS. Commit.

### Task 3: Items — flatten and rebuild

**Files:** Create `app/src/sync/items.ts`; Test `items.test.ts`

**Interfaces:**
- `interface Item { kind: 'sector'|'idea'|'block'; id: string; data: Record<string, unknown>; deleted?: boolean }`
- `keyOf(i: Pick<Item,'kind'|'id'>): string` → `"block:1:101"` style (`kind + ':' + id`); block id is `` `${ideaId}:${blockId}` ``
- `flatten(d: Data): Map<string, Item>` — sector data `{name,c,tpl,pos}`; idea data `{s,t,auto,links,strokes}`; block data = the block without `h` (measured per device)
- `rebuild(items: Iterable<Item>, heights?: Map<string, number>): Data` — ignores deleted items and blocks whose idea is missing; sectors by `pos` then id; ideas and blocks by numeric id; passes the result through stage-1 `repair` (export it from `persist.ts` as `repairData`); if no sector survives, the sample sectors are used
- `diff(a: Map<string, Item>, b: Map<string, Item>): string[]` — keys added, removed, or whose data differs (deep compare by JSON)

- [ ] **Step 1: Failing tests** — `rebuild(flatten(sample))` equals sample with every `h` removed; moving a sector changes exactly the sectors whose `pos` changed; editing one block's lines → `diff` is that block's key only; removing a block → its key; a block item with `data: {type:'hologram'}` or `data: null` is dropped by `rebuild`; a block whose idea item is absent is dropped; all-sectors-deleted falls back to sample sectors.
- [ ] **Step 2–4:** FAIL → implement → PASS. Commit.

### Task 4: Sync engine

**Files:** Create `app/src/sync/engine.ts`, `app/src/sync/remote.ts` (interface + `FakeRemote` for tests in `engine.test.ts` only); Test `engine.test.ts`

**Interfaces:**
- `interface RemoteRow extends Item { updated_at: string }`
- `interface Remote { pull(since: string | null): Promise<RemoteRow[]>; push(items: Item[]): Promise<RemoteRow[]>; subscribe(onRow: (r: RemoteRow) => void): () => void }` — `pull` returns rows with `updated_at > since` ordered ascending; `push` upserts and returns the stored rows
- `type SyncStatus = 'off'|'syncing'|'synced'|'offline'|'error'`
- `createEngine(opts: { remote: Remote; userId: string; getData(): Data; setData(d: Data): void; subscribe(fn: () => void): () => void; storage: Storage; onStatus(s: SyncStatus): void; debounceMs?: number }): { start(): Promise<void>; stop(): void; flush(): Promise<boolean>; pending(): number }`
- Bookkeeping `{ user, cursor, dirty: string[] }` under `idea-map-sync-v1`.

Behaviour the tests pin:
- **First link on a device** (`user` not recorded, or recorded user differs): pull everything. If the recorded user differs from `userId`, local notes are discarded and replaced by the server's (never uploaded). Otherwise local items whose key the server does not have become dirty and are uploaded; for keys both have, the server's copy wins.
- **Local change:** store subscription diffs the flattened state against the last known one, adds keys to `dirty`, persists bookkeeping, and schedules a push after `debounceMs` (default 800). A key missing locally is pushed as `deleted: true`.
- **Push:** sends dirty items in chunks of 100; on success removes from `dirty` only keys whose item did not change again meanwhile; on failure keeps them, sets status `offline` (when `navigator.onLine === false`) or `error`, and retries on the next change, on `online`, or after 30 s — never more than one push in flight.
- **Pull / realtime row:** rows whose key is dirty are skipped (the local change will overwrite); others replace or delete the local item; `cursor` advances to the newest `updated_at` seen; the store is updated once per batch through `setData(rebuild(…))`, keeping local block heights; engine-applied changes are not marked dirty.
- `stop()` cancels timers and the subscription; nothing runs after it.

- [ ] **Step 1: Failing tests** (fake timers, `FakeRemote` holding a Map and a manual clock):
  1. two engines (two "devices", separate storages and stores) on one remote: device A renames an idea → after flush and B's pull, B shows the name
  2. A and B each add a different block offline, then both sync → both blocks on both devices
  3. A and B edit the same block; B pushes later → both end with B's text
  4. B has a dirty edit to a block; a pull brings A's older edit of that block → B keeps its text, and after B's push A gets B's text
  5. push rejects → `pending() > 0`, status `error`; a new engine created on the same storage (reload) still has it pending and uploads once the remote works
  6. device signed in as user 1 with local notes, then engine for user 2 starts → store equals user 2's server notes; user 1's items were not pushed to user 2
  7. deleting an idea on A removes it (and its blocks) on B
  8. a remote row with `data: null` does not throw and is ignored
  9. after `stop()`, a store change causes no push
- [ ] **Step 2–4:** FAIL → implement → PASS. Commit.

### Task 5: Supabase adapter and auth store

**Files:** Create `app/src/sync/supabase.ts` (client or `null` when env is absent; `auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true }`), `app/src/sync/supabaseRemote.ts`, `app/src/sync/session.ts`, `app/.env`; Test `session.test.ts`

**Interfaces:**
- `supabaseRemote(client, userId): Remote` — `pull`: `from('items').select('kind,id,data,deleted,updated_at').gt('updated_at', since).order('updated_at').range(...)` paged by 1000; `push`: `upsert(rows, { onConflict: 'user_id,kind,id' }).select(...)`; `subscribe`: `channel('items:' + userId).on('postgres_changes', { event: '*', schema: 'public', table: 'items', filter: 'user_id=eq.' + userId }, …)`
- `useSession` (zustand): `{ available: boolean; user: { id: string; email: string | null } | null; status: SyncStatus; pending: number; signIn(provider: 'google'|'apple'|'kakao'|'custom:naver'): Promise<void>; signOut(force?: boolean): Promise<'done'|'unsynced'>; deleteAccount(): Promise<boolean> }`
- `initSession(client, deps)` wires `onAuthStateChange` → start/stop the engine; exported for tests with a fake client.
- `signOut`: flush first; if changes are still pending and `force` is not set, return `'unsynced'` and stay signed in; otherwise sign out, clear bookkeeping, and reset the device to the example notes.
- `deleteAccount`: `client.rpc('delete_account')`; on success sign out locally, clear bookkeeping, reset to examples, return `true`; on failure change nothing and return `false`.

- [ ] **Step 1: Failing tests** with a fake client: auth event `SIGNED_IN` → `user` set and engine started; `signOut()` with pending changes → `'unsynced'`, still signed in; `signOut(true)` → user null, storage keys cleared, store back to sample; `deleteAccount()` when rpc errors → `false` and still signed in; when it succeeds → user null and store back to sample; `available` is false when the client is null and `signIn` does nothing.
- [ ] **Step 2–4:** FAIL → implement → PASS. Commit.

### Task 6: Login and account UI

**Files:** Create `app/src/components/AccountButton.tsx`, `LoginDialog.tsx`, `AccountDialog.tsx`; Modify `AppPage.tsx`, `Landing.tsx`, `Legal.tsx`, `main.tsx`, `styles.css`; Test `AccountButton.test.tsx`

- Header (AppPage `.top`, right side): signed out → button `로그인`; signed in → button showing the status: `모두 저장됨` / `올리는 중…` / `오프라인 · N개 대기` / `이어지지 않음 · 다시 시도`. Hidden entirely when `available` is false.
- `LoginDialog`: title `로그인`, line `로그인하면 다른 기기에서도 같은 노트를 볼 수 있어요. 로그인하지 않아도 이 기기에서는 계속 쓸 수 있어요.`, buttons `Google로 계속하기`, `Apple로 계속하기`, `카카오로 계속하기`, `네이버로 계속하기`, a line linking 개인정보처리방침 and 이용약관, and an error line `로그인을 시작하지 못했어요. 잠시 후 다시 시도해 주세요.` when `signIn` throws.
- `AccountDialog`: the email, sync status sentence, `로그아웃`, and `회원 탈퇴`. 로그아웃 with unsynced changes shows `아직 올라가지 않은 변경이 N개 있어요. 지금 로그아웃하면 이 변경은 사라져요.` with `그래도 로그아웃` / `취소`. 회원 탈퇴 opens a confirm step: `계정과 서버에 저장된 모든 노트가 지워지고 되돌릴 수 없어요.` and the person must type `탈퇴` to enable `탈퇴하기`; failure shows `탈퇴하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.`
- Footer text in AppPage: signed in → `노트는 이 기기와 계정에 저장돼요.`; signed out stays as is.
- Privacy page section 3 changes from "추가되면" to what is collected now when signing in (provider account id, email, saved notes; purpose; kept until 회원 탈퇴; stored with Supabase; 탈퇴 is in the account menu). Terms gets `베타 기간에는 무료이며, 정식 출시 때 유료로 바뀔 수 있습니다. 바뀌기 전에 알립니다.`

- [ ] **Step 1: Failing tests** — unavailable → no `로그인` button; signed out → `로그인` opens the dialog with the four provider buttons, clicking `카카오로 계속하기` calls `signIn('kakao')`; signed in with `pending: 2, status: 'offline'` → button reads `오프라인 · 2개 대기`; 로그아웃 returning `'unsynced'` shows the warning and `그래도 로그아웃` calls `signOut(true)`; `탈퇴하기` is disabled until `탈퇴` is typed, then calls `deleteAccount`.
- [ ] **Step 2–4:** FAIL → implement → PASS. `npm test`, `npx tsc -b`, `npm run build`, `npm run e2e` (stage-1 smoke must still pass; preview server has no Supabase reachability, so login is not exercised). Commit.

### Task 7: Hand-off documents

**Files:** Modify `README.md`, `docs/design.md`, `supabase/README.md`

- [ ] **Step 1:** What the person must do, in order, in Korean: run the SQL; choose where the beta is hosted (needed for login redirect URLs); register that URL in Supabase Auth URL settings; turn on Google first (then Kakao, Apple, Naver as `custom:naver`), each with links to the provider's console. Note what is unverified: nothing here has run against the real project; Naver's profile format may not map; photos are synced inside the note data for now (file storage is the next stage). Commit.
