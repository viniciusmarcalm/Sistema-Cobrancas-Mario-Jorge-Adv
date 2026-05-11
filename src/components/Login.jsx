import { useState } from 'react';
import { Lock, Eye, EyeOff } from 'lucide-react';
import bybrainLogo from '../assets/bybrain-white.svg';

export const AUTH_KEY   = 'dc_cobrancas_auth';
export const AUTH_PASS  = 'doubleck@2024';   // senha padrão de acesso

export default function Login({ onLogin }) {
  const [password, setPassword] = useState('');
  const [showPwd,  setShowPwd]  = useState(false);
  const [error,    setError]    = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (password === AUTH_PASS) {
      localStorage.setItem(AUTH_KEY, '1');
      onLogin();
    } else {
      setError('Senha incorreta. Tente novamente.');
      setPassword('');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex items-center justify-center p-6">
      <div className="w-full max-w-sm">

        {/* Logo / branding */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center mb-4">
            <img src={bybrainLogo} alt="Bybrain" className="h-10 w-auto" />
          </div>
          <p className="text-blue-300 text-sm font-medium">DoubleCheck de Cobranças</p>
        </div>

        {/* Card de login */}
        <div className="bg-slate-800/80 backdrop-blur border border-slate-700 rounded-2xl p-7 shadow-2xl">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-5 text-center">
            Acesso ao Sistema
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1.5">
                Senha
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none" />
                <input
                  type={showPwd ? 'text' : 'password'}
                  value={password}
                  autoFocus
                  onChange={e => { setPassword(e.target.value); setError(''); }}
                  placeholder="••••••••••"
                  className="w-full pl-10 pr-10 py-2.5 bg-slate-700 border border-slate-600 rounded-xl text-white text-sm outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent placeholder-slate-600 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 cursor-pointer transition-colors"
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {error && (
                <p className="text-red-400 text-xs mt-1.5 flex items-center gap-1">
                  <span>⚠</span> {error}
                </p>
              )}
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white font-semibold text-sm rounded-xl transition-colors cursor-pointer shadow-lg shadow-blue-900/30"
            >
              Entrar
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-slate-600 mt-6">
          © {new Date().getFullYear()} DoubleCheck de Cobranças
        </p>
      </div>
    </div>
  );
}
