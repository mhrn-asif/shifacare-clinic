import { query } from './db';

const shape = (r) => ({ id: r.id, role: r.role, content: r.content, meta: r.meta || {}, createdAt: r.created_at });

export async function addMessage(userId, role, content, meta = null) {
  const { rows } = await query(
    `INSERT INTO chat_messages (user_id, role, content, meta) VALUES ($1,$2,$3,$4)
     RETURNING id, role, content, meta, created_at`,
    [userId, role, content, meta ? JSON.stringify(meta) : null]
  );
  return shape(rows[0]);
}

/** Full history for the UI, with the live status of every confirmation card. */
export async function getHistory(userId, limit = 80) {
  const { rows } = await query(
    `SELECT id, role, content, meta, created_at FROM chat_messages WHERE user_id=$1 ORDER BY id DESC LIMIT $2`,
    [userId, limit]
  );
  const msgs = rows.reverse().map(shape);
  const ids = msgs.map((m) => m.meta?.card?.proposalId).filter(Boolean);
  if (ids.length) {
    const { rows: ps } = await query('SELECT id, status FROM proposals WHERE id = ANY($1::text[])', [ids]);
    const map = Object.fromEntries(ps.map((p) => [p.id, p.status]));
    msgs.forEach((m) => { if (m.meta?.card) m.meta.card.status = map[m.meta.card.proposalId] || 'PENDING'; });
  }
  return msgs;
}

/** Compact history for the LLM (text only). */
export async function getModelHistory(userId, limit = 14) {
  const { rows } = await query(
    `SELECT role, content FROM chat_messages WHERE user_id=$1 ORDER BY id DESC LIMIT $2`,
    [userId, limit]
  );
  return rows.reverse().map((r) => ({ role: r.role, content: r.content }));
}

export async function loadDraft(userId) {
  const { rows } = await query('SELECT draft FROM chat_state WHERE user_id=$1', [userId]);
  return rows[0]?.draft || {};
}
export async function saveDraft(userId, draft) {
  await query(
    `INSERT INTO chat_state (user_id, draft) VALUES ($1,$2)
     ON CONFLICT (user_id) DO UPDATE SET draft = EXCLUDED.draft`,
    [userId, JSON.stringify(draft || {})]
  );
}
export const clearDraft = (userId) => saveDraft(userId, {});
