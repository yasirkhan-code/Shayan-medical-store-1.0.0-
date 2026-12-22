import { useEffect, useState, type ReactNode } from 'react';
import { Activity, ArrowUpRight, BarChart3, BookOpen, Bot, Boxes, ChevronRight, Globe, LayoutDashboard, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Receipt, Settings, ShoppingCart, Store, Tags, Users, Wallet, X, type LucideIcon } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import { Dialog } from './Dialog';
import { api } from '../lib/api';
import { type Lang, messages } from '../lib/i18n';

const groups: { title: string; links: { id: string; icon: LucideIcon }[] }[] = [
  { title: 'WORKSPACE', links: [{ id: 'dashboard', icon: LayoutDashboard }, { id: 'pos', icon: ShoppingCart }] },
  { title: 'OPERATIONS', links: [{ id: 'products', icon: Boxes }, { id: 'library', icon: BookOpen }, { id: 'customers', icon: Users }, { id: 'sales', icon: Receipt }, { id: 'expenses', icon: Wallet }] },
  { title: 'INSIGHTS', links: [{ id: 'reports', icon: BarChart3 }, { id: 'ai', icon: Bot }] },
  { title: 'STOREFRONT', links: [{ id: 'settings', icon: Settings }, { id: 'catalogue', icon: Tags }] }
];

export function Shell({ page, setPage, lang, setLang, user, onLogout, onUserChange, children }: {
  page: string; setPage: (s: string) => void; lang: Lang; setLang: (l: Lang) => void; user: any;
  onLogout: () => void; onUserChange: (u: any) => void; children: ReactNode;
}) {
  const [menu, setMenu] = useState(false), [collapsed, setCollapsed] = useState(false);
  const [editing, setEditing] = useState(false), [name, setName] = useState(''), [email, setEmail] = useState('');
  const [error, setError] = useState(''), [saving, setSaving] = useState(false);
  const t = messages[lang];
  const label = (id: string) => id === 'catalogue' ? 'Product listings' : id === 'library' ? 'Product library' : id === 'settings' ? 'Storefront settings' : t[id as keyof typeof t] ?? id;
  useEffect(() => {
    if (!menu) return;
    const close = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false); };
    document.addEventListener('keydown', close); return () => document.removeEventListener('keydown', close);
  }, [menu]);
  const go = (id: string) => { setPage(id); setMenu(false); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  return <div className={`admin-experience ${collapsed ? 'admin-collapsed' : ''} ${lang === 'ur' ? 'admin-urdu' : ''}`}>
    {menu && <button className="admin-overlay" aria-label="Close navigation" onClick={() => setMenu(false)}/>}
    <aside className={`workspace-sidebar ${menu ? 'drawer-open' : ''}`}>
      <div className="workspace-brand-row"><div className="store-brand workspace-brand"><span className="store-mark">✚</span><span className="sidebar-text"><b>SHAYAN</b><small>MEDICAL STORE</small></span></div>
        <button className="collapse-button" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>{collapsed ? <PanelLeftOpen size={18}/> : <PanelLeftClose size={18}/>}</button>
        <button className="drawer-close" onClick={() => setMenu(false)} aria-label="Close navigation"><X size={20}/></button></div>
      <div className="workspace-chip"><Activity size={16}/><span className="sidebar-text">Store workspace</span></div>
      <nav className="workspace-nav" aria-label="Workspace navigation">{groups.map(group => <div className="nav-group" key={group.title}>
        <span className="nav-group-title sidebar-text">{group.title}</span>
        {group.links.filter(link => !['catalogue', 'library'].includes(link.id) || user?.role === 'OWNER').map(({ id, icon: Icon }) => <button key={id} title={label(id)} className={page === id ? 'workspace-nav-link current' : 'workspace-nav-link'} aria-current={page === id ? 'page' : undefined} onClick={() => go(id)}>
          <Icon size={19}/><span className="sidebar-text">{label(id)}</span>{page === id && <ChevronRight className="nav-indicator sidebar-text" size={15}/>}
        </button>)}
      </div>)}</nav>
      <div className="workspace-account"><button className="workspace-profile" title={user?.role === 'OWNER' ? 'Edit owner profile' : 'Staff profile'} onClick={() => {
        if (user?.role === 'OWNER') { setName(user?.name ?? ''); setEmail(user?.email ?? ''); setError(''); setEditing(true); }
      }}><span className="workspace-avatar">{user?.name?.[0] ?? 'S'}</span><span className="sidebar-text"><b>{user?.name ?? 'Store User'}</b><small>{user?.role ?? 'STAFF'}</small></span></button>
      <button className="workspace-logout" onClick={onLogout} title={t.logout}><LogOut size={18}/><span className="sidebar-text">{t.logout}</span></button></div>
    </aside>
    <main className="workspace-main"><header className="workspace-topbar"><button className="drawer-open-button" aria-label="Open navigation" onClick={() => setMenu(true)}><Menu size={21}/></button>
      <div className="workspace-breadcrumb"><span><Store size={14}/> Workspace <ChevronRight size={13}/> {label(page)}</span><h2>{label(page)}</h2></div>
      <div className="workspace-tools"><a className="view-store" href={`${window.location.pathname}?preview=1`} target="_blank" rel="noreferrer"><Store size={16}/><span>View store</span><ArrowUpRight size={14}/></a>
        <ThemeToggle/><button className="theme-toggle language-toggle" aria-label="Toggle language" onClick={() => setLang(lang === 'en' ? 'ur' : 'en')}><Globe size={17}/><span>{lang === 'en' ? 'اردو' : 'EN'}</span></button>
      </div>
    </header><section className="workspace-content" key={page}>{children}</section><footer className="workspace-footer">© {new Date().getFullYear()} Shayan Medical Store <span>·</span> Store management workspace</footer></main>
    {editing && <Dialog title="Store owner profile" onClose={() => setEditing(false)} className="profile-dialog"><div className="auth-form-side"><span className="section-eyebrow">WORKSPACE</span><h2>Store owner profile</h2>
      <form className="experience-form" onSubmit={async e => {
        e.preventDefault(); if (saving) return; setSaving(true); setError('');
        try { const u = await api('/users/me/profile', { method: 'PATCH', body: JSON.stringify({ name, email }) }); onUserChange(u); setEditing(false); }
        catch (e) { setError((e as Error).message); } finally { setSaving(false); }
      }}><label>Name<span><input required value={name} onChange={e => setName(e.target.value)}/></span></label><label>Email<span><input type="email" required value={email} onChange={e => setEmail(e.target.value)}/></span></label>
      {error && <p className="form-error" role="alert">{error}</p>}<button className="store-primary" disabled={saving}>{saving ? 'Saving…' : 'Save profile'}</button></form></div></Dialog>}
  </div>;
}
