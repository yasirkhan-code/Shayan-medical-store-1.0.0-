import { useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, LockKeyhole, Mail, MapPin, Store } from 'lucide-react';
import { MotionScene } from './MotionScene';
import { ThemeToggle } from './ThemeToggle';

export function StaffLogin({ email, password, setEmail, setPassword, error, busy, onSubmit, onBack }: {
  email: string; password: string; setEmail: (s: string) => void; setPassword: (s: string) => void;
  error: string; busy: boolean; onSubmit: (e: FormEvent) => void; onBack: () => void;
}) {
  const [paused, setPaused] = useState(false);
  return <div className="staff-login">
    <header className="staff-login-header"><button className="back-link" onClick={onBack}><ArrowLeft size={17}/> Back to store</button><ThemeToggle/></header>
    <main className="staff-login-layout"><div className="staff-login-form">
      <div className="store-brand"><span className="store-mark">✚</span><span><b>SHAYAN</b><small>MEDICAL STORE</small></span></div>
      <div className="auth-symbol"><Store size={22}/></div><span className="section-eyebrow">STAFF WORKSPACE</span>
      <h1>Sign in to your workspace</h1><p>Access sales, inventory and store operations.</p>
      <form className="experience-form" onSubmit={onSubmit}>
        <label>Email address<span><Mail size={17}/><input required type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)}/></span></label>
        <label>Password<span><LockKeyhole size={17}/><input required type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter password"/></span></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="store-primary auth-submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in to dashboard'} <ArrowRight size={17}/></button>
      </form>
      <div className="staff-location"><MapPin size={16}/> Chagharzai Main Road, Ghazi Banda</div>
    </div><aside className="staff-login-art"><div className="hero-orbit hero-orbit-one"/><div className="hero-orbit hero-orbit-two"/>
      <span className="hero-kicker"><i/> STORE MANAGEMENT</span><h2>Everything in one workspace.</h2>
      <MotionScene paused={paused}/><button className="motion-control" onClick={() => setPaused(!paused)}>{paused ? 'Play motion' : 'Pause motion'}</button>
    </aside></main>
  </div>;
}
