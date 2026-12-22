import { useEffect, useMemo, useState } from 'react';
import { Activity, ArrowRight, ArrowUpRight, Banknote, Boxes, CalendarClock, ChartNoAxesCombined, ClipboardList, PackageSearch, Plus, ReceiptText, RefreshCw, ShoppingBag, Sparkles, UsersRound, Wallet } from 'lucide-react';
import { api } from '../lib/api';
import { type Lang, messages } from '../lib/i18n';

type Overview = { todaySales: number; todayCollected: number; estimatedNetProfit: number; customerDue: number; lowStock: { id: string; name: string; qty: number }[]; expiredOrExpiring: number; productCount: number };
type Sale = { id: string; total: string | number; createdAt: string; status?: string };
const money = (value: number) => `PKR ${Number(value || 0).toLocaleString('en-PK', { maximumFractionDigits: 0 })}`;
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const compact = (n: number) => new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n);

function SalesChart({ sales, days }: { sales: Sale[]; days: number }) {
  const points = useMemo(() => {
    const totals = new Map<string, number>();
    for (const sale of sales) {
      if (sale.status && sale.status !== 'COMPLETED') continue;
      const date = new Date(sale.createdAt);
      if (!Number.isFinite(date.getTime())) continue;
      const key = dayKey(date); totals.set(key, (totals.get(key) ?? 0) + Number(sale.total || 0));
    }
    return Array.from({ length: days }, (_, i) => {
      const date = new Date(); date.setHours(12, 0, 0, 0); date.setDate(date.getDate() - (days - 1 - i));
      return { date, value: totals.get(dayKey(date)) ?? 0 };
    });
  }, [sales, days]);
  const max = Math.max(1, ...points.map(p => p.value));
  const ceiling = Math.ceil(max / (10 ** Math.floor(Math.log10(max)))) * (10 ** Math.floor(Math.log10(max)));
  const coords = points.map((p, i) => [8 + i * 584 / (points.length - 1), 174 - p.value / ceiling * 158]);
  const line = coords.reduce((path, [x, y], i) => {
    if (!i) return `M ${x} ${y}`;
    const [px, py] = coords[i - 1], mid = (px + x) / 2;
    return `${path} C ${mid} ${py}, ${mid} ${y}, ${x} ${y}`;
  }, '');
  const area = `${line} L 592 174 L 8 174 Z`;
  return <div className="sales-chart" role="img" aria-label={`Sales for the last ${days} days. ${points.map(p => `${p.date.toLocaleDateString()}: ${money(p.value)}`).join(', ')}`}>
    <div className="chart-y"><span>{compact(ceiling)}</span><span>{compact(ceiling / 2)}</span><span>0</span></div>
    <div className="chart-plot"><svg viewBox="0 0 600 190" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="sales-area" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#38c6a3" stopOpacity=".38"/><stop offset="1" stopColor="#38c6a3" stopOpacity=".015"/></linearGradient></defs>
      {[16, 95, 174].map(y => <line key={y} x1="0" x2="600" y1={y} y2={y} stroke="currentColor" strokeDasharray="4 5" opacity=".2"/>)}
      <path d={area} fill="url(#sales-area)"/><path className="chart-line" d={line} fill="none" stroke="#159b83" strokeWidth="3" vectorEffect="non-scaling-stroke" strokeLinecap="round" pathLength="1"/>
      {days === 7 && coords.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="4" fill="#fff" stroke="#159b83" strokeWidth="2" vectorEffect="non-scaling-stroke"/>) }
    </svg><div className="chart-x">{points.filter((_, i) => days === 7 || i % 5 === 0 || i === days - 1).map((p, i) => <span key={i}>{p.date.toLocaleDateString('en', days === 7 ? { weekday: 'short' } : { month: 'short', day: 'numeric' })}</span>)}</div></div>
  </div>;
}

export function Dashboard({ lang, setPage, role }: { lang: Lang; setPage: (p: string) => void; role?: string }) {
  const [data, setData] = useState<Overview | null>(null), [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true), [error, setError] = useState(''), [chartError, setChartError] = useState('');
  const [refresh, setRefresh] = useState(0), [days, setDays] = useState(7);
  const canSell = role === 'OWNER' || role === 'MANAGER' || role === 'CASHIER';
  useEffect(() => {
    let active = true; setLoading(true); setError(''); setChartError('');
    const overview = api<Overview>('/dashboard').then(v => { if (active) setData(v); })
      .catch(e => { if (active) { setData(null); setError(e.message || 'Could not load store overview.'); } });
    const history = canSell ? api<Sale[]>('/sales').then(v => { if (active) setSales(Array.isArray(v) ? v : []); })
      .catch(() => { if (active) { setSales([]); setChartError('Sales history could not be loaded.'); } }) : Promise.resolve();
    Promise.all([overview, history]).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [refresh, canSell]);
  const t = messages[lang];
  const stats = [
    { label: t.todaySales, value: data?.todaySales, icon: ShoppingBag, color: 'mint', note: 'Sales today' },
    { label: t.collected, value: data?.todayCollected, icon: Banknote, color: 'blue', note: 'Collected today' },
    { label: t.profit, value: data?.estimatedNetProfit, icon: ChartNoAxesCombined, color: 'violet', note: 'Month to date' },
    { label: t.customerDue, value: data?.customerDue, icon: UsersRound, color: 'peach', note: 'Outstanding' }
  ];
  return <div className="overview-page">
    <section className="overview-banner"><div className="overview-pattern" aria-hidden="true"><i/><i/><i/><i/><span><Activity size={35}/></span></div>
      <div><span className="overview-kicker"><i/> STORE WORKSPACE</span><h1>{lang === 'ur' ? 'اسٹور کا جائزہ' : 'Store overview'}</h1><p>Monitor sales, inventory and customer balances in one place.</p>
      <button className="overview-action" onClick={() => setPage(canSell ? 'pos' : 'products')}>{canSell ? <Plus size={17}/> : <Boxes size={17}/>} {canSell ? t.quickSale : 'Review stock'} <ArrowRight size={16}/></button></div>
    </section>
    <div className="overview-heading"><div><span className="section-eyebrow">PERFORMANCE</span><h2>Business snapshot</h2></div><button className="admin-soft-button" disabled={loading} onClick={() => setRefresh(v => v + 1)}><RefreshCw size={16} className={loading ? 'spin' : ''}/> Refresh</button></div>
    {error && <div className="notice warn" role="alert">{error}</div>}
    <div className="overview-stats">{stats.map(s => <article className={`overview-stat stat-${s.color}`} key={s.label}><div className="stat-top"><span className="stat-glyph"><s.icon size={23}/></span><span className="stat-note">{s.note}</span></div><span className="stat-label">{s.label}</span><strong>{loading || !data ? '—' : money(s.value ?? 0)}</strong></article>)}</div>
    <div className="overview-grid"><section className="overview-panel chart-panel"><div className="overview-panel-head"><div><span className="section-eyebrow">SALES ACTIVITY</span><h2>Sales trend</h2></div>
      <div className="chart-toggle" aria-label="Chart range">{[7, 30].map(n => <button key={n} aria-pressed={days === n} onClick={() => setDays(n)}>{n} days</button>)}</div></div>
      {loading ? <div className="chart-placeholder">Loading sales activity…</div> : !canSell ? <div className="chart-placeholder">Sales history is available to sales roles.</div> : chartError ? <div className="chart-placeholder">{chartError}</div> : <><SalesChart sales={sales} days={days}/><p className="chart-caption">Based on the latest 100 invoices</p></>}
    </section><section className="overview-panel inventory-panel"><div className="overview-panel-head"><div><span className="section-eyebrow">INVENTORY</span><h2>Stock health</h2></div><button className="admin-icon-button" onClick={() => setPage('products')} aria-label="Open products"><ArrowUpRight size={18}/></button></div>
      <div className="inventory-metric"><span className="inventory-icon low"><PackageSearch size={20}/></span><div><b>Low-stock products</b><small>Needs attention</small></div><strong>{data?.lowStock?.length ?? '—'}</strong></div>
      <div className="inventory-metric"><span className="inventory-icon expiry"><CalendarClock size={20}/></span><div><b>Expiry watch</b><small>Within 90 days or expired</small></div><strong>{data?.expiredOrExpiring ?? '—'}</strong></div>
      <div className="inventory-metric"><span className="inventory-icon total"><Boxes size={20}/></span><div><b>Active products</b><small>In inventory</small></div><strong>{data?.productCount ?? '—'}</strong></div>
      <button className="admin-soft-button inventory-link" onClick={() => setPage('products')}>Review inventory <ArrowRight size={16}/></button>
    </section></div>
    <div className="overview-heading"><div><span className="section-eyebrow">WORKSPACE</span><h2>Quick access</h2></div></div>
    <div className="overview-links">{[
      { id: 'products', label: 'Products & stock', icon: Boxes, color: 'mint' },
      { id: 'customers', label: 'Customer ledger', icon: UsersRound, color: 'blue' },
      { id: 'sales', label: 'Sales history', icon: ReceiptText, color: 'violet' },
      { id: 'reports', label: 'Profit & loss', icon: Wallet, color: 'peach' }
    ].map(link => <button key={link.id} onClick={() => setPage(link.id)}><span className={`quick-icon ${link.color}`}><link.icon size={21}/></span><b>{link.label}</b><ArrowUpRight size={17}/></button>)}</div>
    <div className="overview-insight"><span><Sparkles size={22}/></span><div><b>Business intelligence</b><p>Explore insights from your store records.</p></div><button className="admin-soft-button" onClick={() => setPage('ai')}><ClipboardList size={16}/> Open assistant <ArrowRight size={15}/></button></div>
  </div>;
}
