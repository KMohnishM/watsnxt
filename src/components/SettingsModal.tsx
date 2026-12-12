import React, { useEffect, useRef, useState } from 'react';
import { X, Download, Upload, Database, Radio, Lock, Bell } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { api } from '../lib/api';
import {
  getCurrentPushSubscription,
  isPushSupported,
  subscribePushManager,
} from '../lib/push';

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function SettingsModal({ open, onClose }: Props) {
  const { exportJson, importJson, realtimeStatus, logout } = useStore();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);

  useEffect(() => {
    if (!open || !isPushSupported()) return;
    getCurrentPushSubscription().then((sub) => setPushSubscribed(Boolean(sub)));
  }, [open]);

  if (!open) return null;

  const handleTogglePush = async () => {
    if (!isPushSupported()) {
      setStatusMsg('Push notifications are not supported in this browser.');
      return;
    }
    setPushBusy(true);
    setStatusMsg(null);
    try {
      if (pushSubscribed) {
        const sub = await getCurrentPushSubscription();
        if (sub) {
          await api.unsubscribePush(sub.endpoint);
          await sub.unsubscribe();
        }
        setPushSubscribed(false);
        setStatusMsg('Push notifications disabled for this device.');
      } else {
        const { publicKey } = await api.getVapidPublicKey();
        if (!publicKey) throw new Error('VAPID key not configured on server.');
        const sub = await subscribePushManager(publicKey);
        await api.subscribePush(sub.toJSON());
        setPushSubscribed(true);
        setStatusMsg('Push notifications enabled!');
      }
    } catch (err: any) {
      setStatusMsg(err?.message || 'Could not update notification settings.');
    } finally {
      setPushBusy(false);
    }
  };

  const handleTestPush = async () => {
    setPushBusy(true);
    try {
      const res = await api.testPush();
      setStatusMsg(`Sent test notification (${res.sent} device${res.sent === 1 ? '' : 's'}).`);
    } catch (err: any) {
      setStatusMsg(err?.message || 'Failed to send test notification.');
    } finally {
      setPushBusy(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await importJson(file);
      setStatusMsg('Backup restored into Neon PostgreSQL successfully.');
    } catch {
      setStatusMsg('Could not import JSON file. Please check the file format.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/35 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md calm-card p-6 space-y-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">Data, Sync &amp; Notifications</h2>
          <button type="button" onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-600">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-2.5 text-xs">
          <div className="flex items-center justify-between p-3 rounded-xl bg-linen dark:bg-slatebg border border-sand dark:border-slatebg-border">
            <span className="inline-flex items-center gap-2 font-medium">
              <Database size={15} className="text-sage" /> Neon PostgreSQL
            </span>
            <span className="px-2 py-0.5 rounded-full bg-mint-soft text-teal-900 dark:bg-mint/20 dark:text-mint font-medium">
              Connected
            </span>
          </div>
          <div className="flex items-center justify-between p-3 rounded-xl bg-linen dark:bg-slatebg border border-sand dark:border-slatebg-border">
            <span className="inline-flex items-center gap-2 font-medium">
              <Radio size={15} className="text-sky-pastel" /> Neon Realtime
            </span>
            <span className="px-2 py-0.5 rounded-full bg-sky-soft text-sky-900 dark:bg-sky-pastel/20 dark:text-sky-pastel font-medium capitalize">
              {realtimeStatus}
            </span>
          </div>
          <div className="flex items-center justify-between p-3 rounded-xl bg-linen dark:bg-slatebg border border-sand dark:border-slatebg-border">
            <span className="inline-flex items-center gap-2 font-medium">
              <Bell size={15} className="text-apricot" /> Task &amp; Focus Alerts
            </span>
            <div className="flex items-center gap-1.5">
              {pushSubscribed && (
                <button
                  type="button"
                  disabled={pushBusy}
                  onClick={handleTestPush}
                  className="px-2 py-0.5 rounded-lg border border-sand dark:border-slatebg-border hover:bg-white dark:hover:bg-slatebg-card"
                >
                  Test
                </button>
              )}
              <button
                type="button"
                disabled={pushBusy}
                onClick={handleTogglePush}
                className={`px-2.5 py-0.5 rounded-full font-medium ${
                  pushSubscribed
                    ? 'bg-sage text-white'
                    : 'bg-white dark:bg-slatebg-card border border-sand dark:border-slatebg-border'
                }`}
              >
                {pushSubscribed ? 'Enabled' : 'Enable'}
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            onClick={exportJson}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sage hover:bg-sage-dark text-white text-sm font-medium transition-colors"
          >
            <Download size={16} /> Export JSON Backup
          </button>

          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-sand dark:border-slatebg-border hover:bg-linen dark:hover:bg-slatebg text-sm font-medium transition-colors"
          >
            <Upload size={16} /> Import JSON Backup
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              logout();
            }}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-rose-200 dark:border-rose-900/50 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-sm font-medium transition-colors"
          >
            <Lock size={15} /> Lock App
          </button>

          {statusMsg && <p className="text-xs text-sage-dark dark:text-sage text-center">{statusMsg}</p>}
        </div>
      </div>
    </div>
  );
}
