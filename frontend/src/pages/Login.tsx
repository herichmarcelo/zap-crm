import React, { useState } from 'react';
import { Mail, Lock, MessageSquare, ArrowRight, Loader2 } from 'lucide-react';
import { API_URL } from '../config';

interface LoginProps {
  onLogin: (token: string, user: any) => void;
}

export const Login = ({ onLogin }: LoginProps) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    const emailTrim = String(email).trim().toLowerCase();
    const passwordTrim = String(password).trim();

    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailTrim, password: passwordTrim }),
      });

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error('Credenciais inválidas');
        }
        if (response.status === 502 || response.status === 503 || response.status === 504) {
          throw new Error(
            'Servidor da API offline ou inacessível (erro de proxy). Inicie o backend: na pasta backend rode npm run start:dev (porta 3000) e tente de novo.',
          );
        }
        const t = await response.text().catch(() => '');
        const raw = t?.trim() || '';
        let detail = raw;
        if (raw.startsWith('{')) {
          try {
            const j = JSON.parse(raw) as { message?: string | string[] };
            if (Array.isArray(j.message)) detail = j.message.join(', ');
            else if (typeof j.message === 'string' && j.message.trim()) detail = j.message;
          } catch {
            /* mantém raw */
          }
        }
        throw new Error(detail || `Erro ${response.status} ao conectar à API`);
      }

      const data = await response.json();
      onLogin(data.access_token, data.user);
    } catch (err: unknown) {
      if (err instanceof TypeError && String(err.message).toLowerCase().includes('fetch')) {
        setError(
          'Não foi possível conectar à API. Confirme se o backend está rodando (npm run start:dev na pasta backend, porta 3000).',
        );
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('Falha no login. Tente novamente.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F0F2F5] flex items-center justify-center p-6 relative overflow-hidden font-sans">
      {/* Abstract Background Shapes */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-emerald-500/10 blur-[120px] rounded-full animate-pulse"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-blue-500/10 blur-[120px] rounded-full animate-pulse" style={{ animationDelay: '2s' }}></div>

      <div className="w-full max-w-[440px] relative z-10">
        <div className="bg-white/70 backdrop-blur-2xl border border-white/50 rounded-[2.5rem] shadow-2xl p-10 lg:p-12 overflow-hidden relative">
          {/* Logo Header */}
          <div className="text-center mb-10">
            <div className="w-16 h-16 bg-[#00A884] rounded-2xl flex items-center justify-center text-white shadow-xl shadow-emerald-200 mx-auto mb-6 transform hover:rotate-6 transition-transform">
              <MessageSquare className="w-8 h-8" />
            </div>
            <h1 className="text-3xl font-black text-slate-900 tracking-tighter uppercase italic">ZAP-CRM</h1>
            <p className="text-slate-500 text-xs font-bold uppercase tracking-[0.2em] mt-2">Acesso Restrito ao Painel</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-4">
              <div className="relative group">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 group-focus-within:text-[#00A884] transition-colors" />
                <input 
                  type="email" 
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Seu e-mail" 
                  className="w-full pl-12 pr-4 py-4 bg-white/50 border border-slate-100 rounded-2xl outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-[#008F70] transition-all font-medium placeholder:text-slate-400"
                  required
                />
              </div>

              <div className="relative group">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 group-focus-within:text-[#00A884] transition-colors" />
                <input 
                  type="password" 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Senha de acesso" 
                  className="w-full pl-12 pr-4 py-4 bg-white/50 border border-slate-100 rounded-2xl outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-[#008F70] transition-all font-medium placeholder:text-slate-400"
                  required
                />
              </div>
            </div>

            {error && (
              <div className="p-4 bg-rose-50 border border-rose-100 rounded-xl text-rose-700 text-xs font-semibold leading-snug text-center animate-in fade-in slide-in-from-top-2">
                {error}
              </div>
            )}

            <button 
              type="submit" 
              disabled={loading}
              className="w-full py-4 bg-[#00A884] text-white rounded-2xl font-black uppercase tracking-[0.2em] text-xs shadow-xl shadow-emerald-200 hover:bg-[#008F70] hover:shadow-emerald-300 transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-3 group"
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  Entrar no Sistema
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </>
              )}
            </button>
          </form>

          <div className="mt-10 text-center">
             <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-loose">
               Novo por aqui? 
               <span className="text-[#00A884] cursor-pointer ml-1 hover:underline">Solicite acesso</span>
             </p>
          </div>

          <div className="absolute top-0 right-0 p-4">
             <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse shadow-lg shadow-emerald-500"></div>
          </div>
        </div>
        
        <p className="text-center mt-8 text-[9px] font-black text-slate-400 uppercase tracking-[0.3em]">
          Powered by DeepMind Advanced Agentic Coding
        </p>
      </div>
    </div>
  );
};
