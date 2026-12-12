import React, { useState } from 'react';
import { Lock, Eye, EyeOff } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export default function PasscodeGate() {
  const { login } = useStore();
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password || loading) return;
    setLoading(true);
    setError(null);
    try {
      await login(password);
    } catch {
      setError('Incorrect passcode. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-linen dark:bg-slatebg text-slate-800 dark:text-slate-100">
      <div className="w-full max-w-sm calm-card p-7 space-y-6 shadow-xl">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-sage/15 border border-sage/30 flex items-center justify-center mx-auto text-sage-dark dark:text-sage">
            <Lock size={20} />
          </div>
          <h1 className="text-xl font-semibold tracking-tight">watsnxt</h1>
          <p className="text-xs text-slate-400">
            Enter your personal passcode · Remembered for 30 days
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="relative">
            <input
              type={show ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Passcode"
              autoFocus
              required
              className="calm-input w-full pr-10"
            />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              aria-label="Toggle visibility"
            >
              {show ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>

          {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-sage hover:bg-sage-dark text-white text-sm font-medium transition-colors disabled:opacity-60"
          >
            {loading ? 'Unlocking...' : 'Unlock'}
          </button>
        </form>
      </div>
    </div>
  );
}
