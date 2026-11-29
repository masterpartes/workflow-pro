import React, { useState } from 'react';
import { supabase } from '@/api/base44Client';

// Sin registro: los usuarios se crean a mano en Supabase.
export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const entrar = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setError('Correo o contraseña incorrectos.');
    setBusy(false);
  };

  const campo = 'w-full rounded-md border border-slate-300 px-3 py-2 text-sm';

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <form onSubmit={entrar} className="w-full max-w-sm space-y-3 rounded-xl border bg-white p-6 shadow-sm">
        <h1 className="text-lg font-semibold text-slate-800">Master Partes</h1>
        <input className={campo} type="email" autoComplete="username" placeholder="Correo"
          value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input className={campo} type="password" autoComplete="current-password" placeholder="Contraseña"
          value={password} onChange={(e) => setPassword(e.target.value)} required />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button type="submit" disabled={busy}
          className="w-full rounded-md bg-slate-800 py-2 text-sm font-medium text-white disabled:opacity-50">
          {busy ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </div>
  );
}
