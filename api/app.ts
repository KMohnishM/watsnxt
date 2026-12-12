import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { createRealtime, rawSql } from '@neon/realtime/server';
import { ensureSchema, getDbName, getSql } from './db.js';
import { signToken, verifyPassword, verifyToken } from './auth.js';
import { getVapidPublicKey, sendPushToAll } from './push.js';

export const app = new Hono().basePath('/api');

app.use('*', cors());

app.onError((err, c) => {
  console.error('[watsnxt-api error]', err);
  return c.json({ error: err?.message ?? 'Internal Server Error' }, 500);
});

app.use('*', async (c, next) => {
  if (c.req.path === '/api/health' || c.req.path === '/api/auth/login') {
    return next();
  }
  const authHeader = c.req.header('Authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token || !verifyToken(token)) {
    return c.json({ error: 'Unauthorized' }, 401);
  }
  await ensureSchema();
  return next();
});

app.post('/auth/login', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const password = String(body?.password ?? '');
  if (!password || !verifyPassword(password)) {
    return c.json({ error: 'Invalid passcode' }, 401);
  }
  const { token, expiresAt } = signToken();
  return c.json({ token, expiresAt });
});

app.get('/auth/check', (c) => {
  return c.json({ authenticated: true });
});

app.get('/health', async (c) => {
  try {
    const sql = getSql();
    const res = await sql`SELECT 1 AS ok, current_database() AS db`;
    return c.json({
      status: 'ok',
      service: 'watsnxt',
      database: res[0]?.db ?? getDbName(),
      realtimeConfigured: Boolean(process.env.NEON_REALTIME_URL && process.env.NEON_REALTIME_SECRET),
    });
  } catch (err: any) {
    return c.json({ status: 'error', error: err?.message ?? 'DB error' }, 500);
  }
});

// Realtime capability sealing endpoint
app.get('/realtime/seal', async (c) => {
  const url = process.env.NEON_REALTIME_URL;
  const secret = process.env.NEON_REALTIME_SECRET;
  if (!url || !secret) {
    return c.json({ enabled: false, url: null, queries: {} });
  }
  const realtime = createRealtime({
    secret,
    db: getDbName(),
  });

  const [tasks, goals, milestones, focusSessions, parkingLot, reflections, scratchpad] =
    await Promise.all([
      realtime.seal({
        query: rawSql(
          'SELECT id, title, notes, status, category, effort, is_one_thing, is_up_next, scheduled_date, completed_at, sort_order, created_at FROM tasks ORDER BY sort_order ASC, created_at DESC'
        ),
      }),
      realtime.seal({
        query: rawSql(
          'SELECT id, title, description, why, lane, target_date, archived, sort_order, created_at FROM goals ORDER BY sort_order ASC, created_at DESC'
        ),
      }),
      realtime.seal({
        query: rawSql(
          'SELECT id, goal_id, title, completed, sort_order, created_at FROM milestones ORDER BY sort_order ASC, created_at ASC'
        ),
      }),
      realtime.seal({
        query: rawSql(
          'SELECT id, mode, duration_seconds, started_at, ended_at, note, created_at FROM focus_sessions ORDER BY created_at DESC LIMIT 200'
        ),
      }),
      realtime.seal({
        query: rawSql(
          'SELECT id, content, source, created_at FROM parking_lot ORDER BY created_at DESC'
        ),
      }),
      realtime.seal({
        query: rawSql(
          'SELECT date, notes, mood, updated_at FROM reflections ORDER BY date DESC LIMIT 60'
        ),
      }),
      realtime.seal({
        query: rawSql(
          "SELECT id, content, updated_at FROM scratchpad WHERE id = 'default'"
        ),
      }),
    ]);

  return c.json({
    enabled: true,
    url,
    queries: {
      tasks,
      goals,
      milestones,
      focusSessions,
      parkingLot,
      reflections,
      scratchpad,
    },
  });
});

// Bootstrap all state in one fast call
app.get('/state', async (c) => {
  const sql = getSql();
  const [tasks, goals, milestones, focusSessions, parkingLot, reflections, scratchpadRows] =
    await Promise.all([
      sql`SELECT * FROM tasks ORDER BY sort_order ASC, created_at DESC`,
      sql`SELECT * FROM goals ORDER BY sort_order ASC, created_at DESC`,
      sql`SELECT * FROM milestones ORDER BY sort_order ASC, created_at ASC`,
      sql`SELECT * FROM focus_sessions ORDER BY created_at DESC LIMIT 200`,
      sql`SELECT * FROM parking_lot ORDER BY created_at DESC`,
      sql`SELECT * FROM reflections ORDER BY date DESC LIMIT 60`,
      sql`SELECT * FROM scratchpad WHERE id = 'default'`,
    ]);

  return c.json({
    tasks,
    goals,
    milestones,
    focusSessions,
    parkingLot,
    reflections,
    scratchpad: scratchpadRows[0]?.content ?? '',
  });
});

// TASKS CRUD
app.post('/tasks', async (c) => {
  const body = await c.req.json();
  const sql = getSql();
  const id = body.id || crypto.randomUUID();
  const now = new Date().toISOString();

  if (body.is_one_thing) {
    await sql`UPDATE tasks SET is_one_thing = FALSE WHERE is_one_thing = TRUE`;
  }

  const rows = await sql`
    INSERT INTO tasks (id, title, notes, status, category, effort, is_one_thing, is_up_next, scheduled_date, completed_at, sort_order, created_at, reminder_at, reminder_sent)
    VALUES (
      ${id},
      ${body.title},
      ${body.notes ?? ''},
      ${body.status ?? 'pending'},
      ${body.category ?? 'Personal'},
      ${body.effort ?? 'Normal'},
      ${Boolean(body.is_one_thing)},
      ${Boolean(body.is_up_next)},
      ${body.scheduled_date ?? ''},
      ${body.completed_at ?? null},
      ${body.sort_order ?? 0},
      ${body.created_at ?? now},
      ${body.reminder_at ?? ''},
      ${Boolean(body.reminder_sent)}
    )
    RETURNING *
  `;
  return c.json(rows[0], 201);
});

app.patch('/tasks/:id', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json();
  const sql = getSql();

  const existing = await sql`SELECT * FROM tasks WHERE id = ${id}`;
  if (!existing.length) return c.json({ error: 'Task not found' }, 404);
  const cur = existing[0];

  if (body.is_one_thing === true) {
    await sql`UPDATE tasks SET is_one_thing = FALSE WHERE id != ${id} AND is_one_thing = TRUE`;
  }

  const nextStatus = body.status ?? cur.status;
  let completedAt = cur.completed_at;
  if (body.completed_at !== undefined) {
    completedAt = body.completed_at;
  } else if (body.status === 'completed' && cur.status !== 'completed') {
    completedAt = new Date().toISOString();
  } else if (body.status === 'pending') {
    completedAt = null;
  }

  const nextReminderAt = body.reminder_at !== undefined ? body.reminder_at : cur.reminder_at;
  const nextReminderSent =
    body.reminder_at !== undefined && body.reminder_at !== cur.reminder_at
      ? false
      : body.reminder_sent !== undefined
      ? Boolean(body.reminder_sent)
      : cur.reminder_sent;

  const rows = await sql`
    UPDATE tasks SET
      title = ${body.title ?? cur.title},
      notes = ${body.notes ?? cur.notes},
      status = ${nextStatus},
      category = ${body.category ?? cur.category},
      effort = ${body.effort ?? cur.effort},
      is_one_thing = ${body.is_one_thing !== undefined ? Boolean(body.is_one_thing) : cur.is_one_thing},
      is_up_next = ${body.is_up_next !== undefined ? Boolean(body.is_up_next) : cur.is_up_next},
      scheduled_date = ${body.scheduled_date !== undefined ? body.scheduled_date : cur.scheduled_date},
      completed_at = ${completedAt},
      sort_order = ${body.sort_order ?? cur.sort_order},
      reminder_at = ${nextReminderAt},
      reminder_sent = ${nextReminderSent}
    WHERE id = ${id}
    RETURNING *
  `;
  return c.json(rows[0]);
});

app.delete('/tasks/:id', async (c) => {
  const id = c.req.param('id');
  const sql = getSql();
  await sql`DELETE FROM tasks WHERE id = ${id}`;
  return c.json({ ok: true });
});

// GOALS & MILESTONES CRUD
app.post('/goals', async (c) => {
  const body = await c.req.json();
  const sql = getSql();
  const id = body.id || crypto.randomUUID();
  const now = new Date().toISOString();
  const rows = await sql`
    INSERT INTO goals (id, title, description, why, lane, target_date, archived, sort_order, created_at)
    VALUES (
      ${id},
      ${body.title},
      ${body.description ?? ''},
      ${body.why ?? ''},
      ${body.lane ?? 'month'},
      ${body.target_date ?? ''},
      ${Boolean(body.archived)},
      ${body.sort_order ?? 0},
      ${body.created_at ?? now}
    )
    RETURNING *
  `;
  return c.json(rows[0], 201);
});

app.patch('/goals/:id', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json();
  const sql = getSql();
  const existing = await sql`SELECT * FROM goals WHERE id = ${id}`;
  if (!existing.length) return c.json({ error: 'Goal not found' }, 404);
  const cur = existing[0];

  const rows = await sql`
    UPDATE goals SET
      title = ${body.title ?? cur.title},
      description = ${body.description ?? cur.description},
      why = ${body.why ?? cur.why},
      lane = ${body.lane ?? cur.lane},
      target_date = ${body.target_date !== undefined ? body.target_date : cur.target_date},
      archived = ${body.archived !== undefined ? Boolean(body.archived) : cur.archived},
      sort_order = ${body.sort_order ?? cur.sort_order}
    WHERE id = ${id}
    RETURNING *
  `;
  return c.json(rows[0]);
});

app.delete('/goals/:id', async (c) => {
  const id = c.req.param('id');
  const sql = getSql();
  await sql`DELETE FROM goals WHERE id = ${id}`;
  return c.json({ ok: true });
});

app.post('/milestones', async (c) => {
  const body = await c.req.json();
  const sql = getSql();
  const id = body.id || crypto.randomUUID();
  const now = new Date().toISOString();
  const rows = await sql`
    INSERT INTO milestones (id, goal_id, title, completed, sort_order, created_at)
    VALUES (${id}, ${body.goal_id}, ${body.title}, ${Boolean(body.completed)}, ${body.sort_order ?? 0}, ${body.created_at ?? now})
    RETURNING *
  `;
  return c.json(rows[0], 201);
});

app.patch('/milestones/:id', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json();
  const sql = getSql();
  const existing = await sql`SELECT * FROM milestones WHERE id = ${id}`;
  if (!existing.length) return c.json({ error: 'Milestone not found' }, 404);
  const cur = existing[0];
  const rows = await sql`
    UPDATE milestones SET
      title = ${body.title ?? cur.title},
      completed = ${body.completed !== undefined ? Boolean(body.completed) : cur.completed},
      sort_order = ${body.sort_order ?? cur.sort_order}
    WHERE id = ${id}
    RETURNING *
  `;
  return c.json(rows[0]);
});

app.delete('/milestones/:id', async (c) => {
  const id = c.req.param('id');
  const sql = getSql();
  await sql`DELETE FROM milestones WHERE id = ${id}`;
  return c.json({ ok: true });
});

// FOCUS SESSIONS
app.post('/focus-sessions', async (c) => {
  const body = await c.req.json();
  const sql = getSql();
  const id = body.id || crypto.randomUUID();
  const now = new Date().toISOString();
  const rows = await sql`
    INSERT INTO focus_sessions (id, mode, duration_seconds, started_at, ended_at, note, created_at)
    VALUES (${id}, ${body.mode}, ${body.duration_seconds}, ${body.started_at}, ${body.ended_at}, ${body.note ?? ''}, ${body.created_at ?? now})
    RETURNING *
  `;
  return c.json(rows[0], 201);
});

app.delete('/focus-sessions/:id', async (c) => {
  const id = c.req.param('id');
  const sql = getSql();
  await sql`DELETE FROM focus_sessions WHERE id = ${id}`;
  return c.json({ ok: true });
});

// PARKING LOT
app.post('/parking-lot', async (c) => {
  const body = await c.req.json();
  const sql = getSql();
  const id = body.id || crypto.randomUUID();
  const now = new Date().toISOString();
  const rows = await sql`
    INSERT INTO parking_lot (id, content, source, created_at)
    VALUES (${id}, ${body.content}, ${body.source ?? 'global'}, ${body.created_at ?? now})
    RETURNING *
  `;
  return c.json(rows[0], 201);
});

app.delete('/parking-lot/:id', async (c) => {
  const id = c.req.param('id');
  const sql = getSql();
  await sql`DELETE FROM parking_lot WHERE id = ${id}`;
  return c.json({ ok: true });
});

// REFLECTIONS
app.put('/reflections/:date', async (c) => {
  const date = c.req.param('date');
  const body = await c.req.json();
  const sql = getSql();
  const now = new Date().toISOString();
  const rows = await sql`
    INSERT INTO reflections (date, notes, mood, updated_at)
    VALUES (${date}, ${body.notes ?? ''}, ${body.mood ?? 'calm'}, ${now})
    ON CONFLICT (date) DO UPDATE SET
      notes = EXCLUDED.notes,
      mood = EXCLUDED.mood,
      updated_at = EXCLUDED.updated_at
    RETURNING *
  `;
  return c.json(rows[0]);
});

// SCRATCHPAD
app.put('/scratchpad', async (c) => {
  const body = await c.req.json();
  const sql = getSql();
  const now = new Date().toISOString();
  const rows = await sql`
    INSERT INTO scratchpad (id, content, updated_at)
    VALUES ('default', ${body.content ?? ''}, ${now})
    ON CONFLICT (id) DO UPDATE SET
      content = EXCLUDED.content,
      updated_at = EXCLUDED.updated_at
    RETURNING *
  `;
  return c.json(rows[0]);
});

// JSON IMPORT (Bulk restore)
app.post('/import', async (c) => {
  const body = await c.req.json();
  const sql = getSql();

  if (Array.isArray(body.tasks)) {
    for (const t of body.tasks) {
      await sql`
        INSERT INTO tasks (id, title, notes, status, category, effort, is_one_thing, is_up_next, scheduled_date, completed_at, sort_order, created_at)
        VALUES (${t.id}, ${t.title}, ${t.notes ?? ''}, ${t.status ?? 'pending'}, ${t.category ?? 'Personal'}, ${t.effort ?? 'Normal'}, ${Boolean(t.is_one_thing)}, ${Boolean(t.is_up_next)}, ${t.scheduled_date ?? ''}, ${t.completed_at ?? null}, ${t.sort_order ?? 0}, ${t.created_at ?? new Date().toISOString()})
        ON CONFLICT (id) DO NOTHING
      `;
    }
  }
  if (Array.isArray(body.goals)) {
    for (const g of body.goals) {
      await sql`
        INSERT INTO goals (id, title, description, why, lane, target_date, archived, sort_order, created_at)
        VALUES (${g.id}, ${g.title}, ${g.description ?? ''}, ${g.why ?? ''}, ${g.lane ?? 'month'}, ${g.target_date ?? ''}, ${Boolean(g.archived)}, ${g.sort_order ?? 0}, ${g.created_at ?? new Date().toISOString()})
        ON CONFLICT (id) DO NOTHING
      `;
    }
  }
  if (Array.isArray(body.milestones)) {
    for (const m of body.milestones) {
      await sql`
        INSERT INTO milestones (id, goal_id, title, completed, sort_order, created_at)
        VALUES (${m.id}, ${m.goal_id}, ${m.title}, ${Boolean(m.completed)}, ${m.sort_order ?? 0}, ${m.created_at ?? new Date().toISOString()})
        ON CONFLICT (id) DO NOTHING
      `;
    }
  }
  if (Array.isArray(body.focusSessions)) {
    for (const s of body.focusSessions) {
      await sql`
        INSERT INTO focus_sessions (id, mode, duration_seconds, started_at, ended_at, note, created_at)
        VALUES (${s.id}, ${s.mode}, ${s.duration_seconds}, ${s.started_at}, ${s.ended_at}, ${s.note ?? ''}, ${s.created_at ?? new Date().toISOString()})
        ON CONFLICT (id) DO NOTHING
      `;
    }
  }
  if (Array.isArray(body.parkingLot)) {
    for (const p of body.parkingLot) {
      await sql`
        INSERT INTO parking_lot (id, content, source, created_at)
        VALUES (${p.id}, ${p.content}, ${p.source ?? 'global'}, ${p.created_at ?? new Date().toISOString()})
        ON CONFLICT (id) DO NOTHING
      `;
    }
  }
  return c.json({ ok: true });
});

// PUSH NOTIFICATIONS & REMINDERS
app.get('/push/public-key', (c) => {
  return c.json({ publicKey: getVapidPublicKey() });
});

app.post('/push/subscribe', async (c) => {
  const body = await c.req.json();
  const sql = getSql();
  if (!body?.endpoint || !body?.keys) {
    return c.json({ error: 'Invalid subscription' }, 400);
  }
  await sql`
    INSERT INTO push_subscriptions (endpoint, keys_json, created_at)
    VALUES (${body.endpoint}, ${JSON.stringify(body.keys)}, ${new Date().toISOString()})
    ON CONFLICT (endpoint) DO UPDATE SET keys_json = EXCLUDED.keys_json
  `;
  return c.json({ ok: true });
});

app.post('/push/unsubscribe', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const sql = getSql();
  if (body?.endpoint) {
    await sql`DELETE FROM push_subscriptions WHERE endpoint = ${body.endpoint}`;
  }
  return c.json({ ok: true });
});

app.post('/push/test', async (c) => {
  const result = await sendPushToAll({
    title: 'watsnxt',
    body: 'Notifications are active on this device.',
    url: '/',
  });
  return c.json(result);
});
