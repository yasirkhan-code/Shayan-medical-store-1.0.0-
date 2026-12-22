import { useEffect, useState, type FormEvent } from 'react';
import { api } from './lib/api';
import type { Lang } from './lib/i18n';
import { Shell } from './components/Shell';
import { StaffLogin } from './components/StaffLogin';
import { Storefront } from './pages/Storefront';
import { Dashboard } from './pages/Dashboard';
import { CatalogueManager } from './pages/CatalogueManager';
import { ReferenceLibrary } from './pages/ReferenceLibrary';
import { ModulePage } from './pages/Modules';
import { POS } from './pages/POS';

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('shayan_token') ?? '');
  const [loginMode, setLoginMode] = useState(false), [user, setUser] = useState<any>(null);
  const [email, setEmail] = useState('owner@shayan.local'), [password, setPassword] = useState('');
  const [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const [page, setPage] = useState('dashboard'), [lang, setLang] = useState<Lang>('en');
  useEffect(() => {
    if (token) api<any>('/auth/me').then(r => setUser(r.user)).catch(() => { localStorage.removeItem('shayan_token'); setToken(''); setUser(null); });
  }, [token]);
  const login = async (e: FormEvent) => {
    e.preventDefault(); if (busy) return; setBusy(true); setError('');
    try {
      const r = await api<any>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
      localStorage.setItem('shayan_token', r.token); setToken(r.token); setUser(r.user); setPassword(''); setPage('dashboard');
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const logout = () => { localStorage.removeItem('shayan_token'); setToken(''); setUser(null); setLoginMode(false); setPage('dashboard'); };
  const preview = new URLSearchParams(window.location.search).has('preview');
  if ((!token && !loginMode) || preview) return <Storefront onStaff={() => {
    if (preview) window.location.href = window.location.pathname; else { setError(''); setLoginMode(true); }
  }}/>;
  if (!token) return <StaffLogin email={email} password={password} setEmail={setEmail} setPassword={setPassword} error={error} busy={busy} onSubmit={login} onBack={() => { setLoginMode(false); setError(''); }}/>;
  return <Shell page={page} setPage={setPage} lang={lang} setLang={setLang} user={user} onLogout={logout} onUserChange={setUser}>
    {page === 'dashboard' ? <Dashboard lang={lang} setPage={setPage} role={user?.role}/>
      : page === 'catalogue' ? <CatalogueManager/> : page === 'library' && user?.role === 'OWNER'
        ? <ReferenceLibrary onListings={() => setPage('catalogue')}/> : page === 'pos' ? <POS/> : <ModulePage page={page}/>}
  </Shell>;
}
