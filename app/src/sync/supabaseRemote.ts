import type { SupabaseClient } from '@supabase/supabase-js'
import type { Item } from './items'
import { Rejected, type Remote, type RemoteRow } from './remote'

const COLS = 'kind,id,data,deleted,updated_at'
const PAGE = 1000

/** The sync engine's view of the `items` table. Row-level security limits every call to the signed-in person's rows. */
export function supabaseRemote(client: SupabaseClient, userId: string): Remote {
  return {
    async pull(since) {
      const out: RemoteRow[] = []
      for (let from = 0; ; from += PAGE) {
        let q = client.from('items').select(COLS).eq('user_id', userId)
        if (since) q = q.gte('updated_at', since)
        const { data, error } = await q.order('updated_at', { ascending: true }).order('kind').order('id').range(from, from + PAGE - 1)
        if (error) throw error
        out.push(...((data ?? []) as RemoteRow[]))
        if (!data || data.length < PAGE) return out
      }
    },
    async push(items: Item[]) {
      const rows = items.map((i) => ({ user_id: userId, kind: i.kind, id: i.id, data: i.data, deleted: !!i.deleted }))
      const { data, error, status } = await client.from('items').upsert(rows, { onConflict: 'user_id,kind,id' }).select(COLS)
      // 4xx other than sign-in, timeout and rate-limit answers means these rows will never be accepted as they are.
      if (error) throw status >= 400 && status < 500 && ![401, 403, 408, 429].includes(status) ? new Rejected(error.message) : error
      return (data ?? []) as RemoteRow[]
    },
    subscribe(onRow, onConnect) {
      const channel = client
        .channel('items:' + userId)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'items', filter: 'user_id=eq.' + userId }, (payload) => {
          const row = payload.new as Partial<RemoteRow> | null
          if (row && typeof row.kind === 'string' && typeof row.id === 'string') onRow(row as RemoteRow)
        })
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') onConnect?.()
        })
      return () => void client.removeChannel(channel)
    },
  }
}
