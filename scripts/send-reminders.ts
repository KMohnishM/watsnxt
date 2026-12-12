import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config();

import { ensureSchema, getSql } from '../api/db.js';
import { sendPushToAll } from '../api/push.js';

async function main() {
  await ensureSchema();
  const sql = getSql();
  const nowIso = new Date().toISOString();

  const dueTasks = (await sql`
    SELECT id, title, reminder_at FROM tasks
    WHERE status = 'pending'
      AND reminder_at != ''
      AND reminder_sent = FALSE
      AND reminder_at <= ${nowIso}
  `) as any[];

  console.log(`[watsnxt-reminders] Due tasks found: ${dueTasks.length}`);

  for (const t of dueTasks) {
    await sendPushToAll({
      title: 'watsnxt Reminder',
      body: t.title,
      url: '/',
    });
    await sql`UPDATE tasks SET reminder_sent = TRUE WHERE id = ${t.id}`;
  }
  process.exit(0);
}

main().catch((err) => {
  console.error('[watsnxt-reminders] Error:', err);
  process.exit(1);
});
