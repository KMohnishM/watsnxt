import * as webpushPkg from 'web-push';
import { getSql } from './db.js';

const webpush: typeof webpushPkg = (webpushPkg as any).default || webpushPkg;

export function getVapidPublicKey(): string {
  return process.env.VAPID_PUBLIC_KEY || '';
}

function configureWebPush(): boolean {
  const pub = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  const sub = process.env.VAPID_SUBJECT || 'mailto:admin@watsnxt.app';
  if (!pub || !priv) return false;
  webpush.setVapidDetails(sub, pub, priv);
  return true;
}

export async function sendPushToAll(payload: { title: string; body: string; url?: string }) {
  if (!configureWebPush()) return { sent: 0, configured: false };
  const sql = getSql();
  const subs = (await sql`SELECT endpoint, keys_json FROM push_subscriptions`) as any[];
  let sent = 0;

  for (const s of subs) {
    try {
      const keys = JSON.parse(s.keys_json);
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys },
        JSON.stringify(payload)
      );
      sent++;
    } catch (err: any) {
      if (err?.statusCode === 404 || err?.statusCode === 410) {
        await sql`DELETE FROM push_subscriptions WHERE endpoint = ${s.endpoint}`;
      }
    }
  }
  return { sent, total: subs.length, configured: true };
}
