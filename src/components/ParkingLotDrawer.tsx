import React, { useState } from 'react';
import { X, Plus, ArrowRight, Trash2, Bookmark } from 'lucide-react';
import { useStore } from '../context/StoreContext';

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function ParkingLotDrawer({ open, onClose }: Props) {
  const { parkingLot, addParkingItem, deleteParkingItem, convertParkingToTask } = useStore();
  const [content, setContent] = useState('');

  if (!open) return null;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    await addParkingItem(content.trim(), 'global');
    setContent('');
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/30 backdrop-blur-xs">
      <div className="w-full max-w-md bg-linen dark:bg-slatebg border-l border-sand dark:border-slatebg-border h-full flex flex-col shadow-2xl">
        <div className="p-5 border-b border-sand dark:border-slatebg-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bookmark size={18} className="text-sage-dark dark:text-sage" />
            <div>
              <h2 className="text-base font-semibold">Parking Lot</h2>
              <p className="text-xs text-slate-400">Hold thoughts &amp; ideas without cluttering Today</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleAdd} className="p-4 border-b border-sand/70 dark:border-slatebg-border flex gap-2">
          <input
            type="text"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Park a thought, reminder, or idea..."
            className="calm-input flex-1 min-w-0"
            autoFocus
          />
          <button
            type="submit"
            className="px-3.5 py-2 rounded-xl bg-sage hover:bg-sage-dark text-white text-sm font-medium inline-flex items-center gap-1 shrink-0"
          >
            <Plus size={15} /> Park
          </button>
        </form>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {parkingLot.length === 0 ? (
            <div className="text-center text-xs text-slate-400 py-12">
              Nothing parked yet. Keep your head clear!
            </div>
          ) : (
            parkingLot.map((item) => (
              <div key={item.id} className="calm-card p-3.5 space-y-2">
                <p className="text-sm whitespace-pre-wrap">{item.content}</p>
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>
                    {new Date(item.created_at).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                    })}{' '}
                    · {item.source === 'focus' ? 'From Focus' : 'Quick note'}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => convertParkingToTask(item)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sage-soft dark:bg-sage/20 text-sage-dark dark:text-sage font-medium hover:bg-sage hover:text-white transition-colors"
                    >
                      To Today <ArrowRight size={11} />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteParkingItem(item.id)}
                      className="p-1 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
