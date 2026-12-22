import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, HeartHandshake, LogIn, Mail, UserRound, UserRoundPlus, LockKeyhole } from 'lucide-react';
import { Dialog } from './Dialog';
import { CareArt } from './CareArt';

const base = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api';
type Account = { id: string; name: string; email: string };

export function CustomerAccount() {
  const [open, setOpen] = useState(false), [signup, setSignup] = useState(false);
  const [name, setName] = useState(''), [email, setEmail] = useState(''), [password, setPassword] = useState('');
  const [error, setError] = useState(''), [busy, setBusy] = useState(false), [user, setUser] = useState<Account | null>(null);
  useEffect(() => {
    const token = sessionStorage.getItem('web_token');
    if (token) fetch(`${base}/web-account/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => { if (!r.ok) throw Error(); return r.json(); }).then(r => setUser(r.user))
      .catch(() => sessionStorage.removeItem('web_token'));
  }, []);
  async function submit(e: FormEvent) {
    e.preventDefault(); if (busy) return;
    setBusy(true); setError('');
    try {
      const response = await fetch(`${base}/web-account/${signup ? 'signup' : 'login'}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, email, password })
      });
      const data = await response.json();
      if (!response.ok) throw Error(data.error || 'Unable to sign in');
      sessionStorage.setItem('web_token', data.token); setUser(data.user); setPassword(''); setOpen(false);
    } catch (e) { setError(e instanceof Error ? e.message : 'Connection failed'); }
    finally { setBusy(false); }
  }
  const switchMode = (next: boolean) => { setSignup(next); setError(''); setPassword(''); };
  return <>
    <button className="account-trigger" onClick={() => { setError(''); setOpen(true); }}><UserRound size={19}/><span>{user ? 'My account' : 'Sign in'}</span></button>
    {open && <Dialog title="Customer account" onClose={() => setOpen(false)} className="account-dialog">
      <div className="auth-art" aria-hidden="true"><div className="auth-art-orbit"/><div className="auth-art-orbit second"/><CareArt kind="personal"/>
        <div><span>SHAYAN MEDICAL STORE</span><h3>Care that feels closer.</h3></div>
      </div>
      <div className="auth-form-side">
        {user ? <><div className="auth-symbol"><HeartHandshake size={22}/></div><h2>Welcome, {user.name}</h2><p>Your customer account is ready.</p><div className="account-email">{user.email}</div>
          <button className="store-primary auth-submit" onClick={() => { sessionStorage.removeItem('web_token'); setUser(null); setOpen(false); }}>Sign out <ArrowRight size={17}/></button></>
        : <><div className="auth-symbol">{signup ? <UserRoundPlus size={22}/> : <LogIn size={22}/>}</div>
          <span className="section-eyebrow">CUSTOMER ACCOUNT</span><h2>{signup ? 'Create an account' : 'Welcome back'}</h2>
          <p>{signup ? 'Join Shayan to create your customer account.' : 'Sign in to your Shayan customer account.'}</p>
          <div className="auth-tabs" role="group" aria-label="Account form"><button type="button" aria-pressed={!signup} onClick={() => switchMode(false)}>Sign in</button><button type="button" aria-pressed={signup} onClick={() => switchMode(true)}>Sign up</button></div>
          <form className="experience-form" onSubmit={submit}>
            {signup && <label>Full name<span><UserRound size={17}/><input required minLength={2} maxLength={100} autoComplete="name" value={name} onChange={e => setName(e.target.value)} placeholder="Your name"/></span></label>}
            <label>Email address<span><Mail size={17}/><input required type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"/></span></label>
            <label>Password<span><LockKeyhole size={17}/><input required type="password" minLength={12} maxLength={72} autoComplete={signup ? 'new-password' : 'current-password'} value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter password"/></span></label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="store-primary auth-submit" disabled={busy}>{busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in'} <ArrowRight size={17}/></button>
          </form></>}
      </div>
    </Dialog>}
  </>;
}
