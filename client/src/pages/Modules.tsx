import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowUpRight, BrainCircuit, Plus, Search, Send, Sparkles, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { Dialog } from '../components/Dialog';

type RecordData = Record<string, any>;
const titles: Record<string, string> = { products: 'Products & stock', customers: 'Customer ledger', sales: 'Sales history', expenses: 'Expenses', reports: 'Profit & loss', settings: 'Storefront settings', ai: 'Business assistant' };
const subtitles: Record<string, string> = { products: 'Review inventory, batches and selling prices.', customers: 'Track customer balances and payments.', sales: 'Review recorded invoices and collections.', expenses: 'Manage operating expenses.', reports: 'Review the store’s financial summary.', settings: 'Manage the public store experience.', ai: 'Ask questions about your recorded store operations.' };
const cash = (n: unknown) => `PKR ${Number(n ?? 0).toLocaleString('en-PK', { maximumFractionDigits: 2 })}`;
const date = (value: string | null | undefined) => value && Number.isFinite(new Date(value).getTime()) ? new Date(value).toLocaleDateString('en-PK') : '—';

export function ModulePage({ page }: { page: string }) {
  const [rows, setRows] = useState<RecordData[]>([]), [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [show, setShow] = useState(false), [form, setForm] = useState<RecordData>({});
  const [question, setQuestion] = useState(''), [answer, setAnswer] = useState('');
  const [action, setAction] = useState<{ type: 'payment' | 'remove'; row: RecordData } | null>(null), [amount, setAmount] = useState('');
  const load = useCallback(async () => {
    const paths: Record<string, string> = { products: '/products', customers: '/customers', sales: '/sales', expenses: '/expenses', reports: '/reports/profit-loss' };
    if (!paths[page]) return;
    setLoading(true); setError('');
    try { const result = await api<any>(paths[page]); setRows(page === 'reports' ? [result] : Array.isArray(result) ? result : []); }
    catch (e) { setRows([]); setError((e as Error).message); } finally { setLoading(false); }
  }, [page]);
  useEffect(() => { void load(); }, [load]);
  const field = (name: string, label: string, type = 'text', required = true, step?: string) => <label className="workspace-field" key={name}>{label}
    <input required={required} type={type} min={type === 'number' ? '0' : undefined} step={type === 'number' ? step ?? '0.01' : undefined} value={form[name] ?? ''}
      onChange={e => setForm(old => ({ ...old, [name]: e.target.value }))}/></label>;
  const submit = async (e: FormEvent) => {
    e.preventDefault(); if (busy) return; setBusy(true); setError('');
    try {
      const paths: Record<string, string> = { products: '/products', customers: '/customers', expenses: '/expenses' };
      let body: RecordData = { ...form };
      if (page === 'products') body = { ...body, reorderLevel: Number(body.reorderLevel || 5), purchasePrice: Number(body.purchasePrice), sellingPrice: Number(body.sellingPrice), quantity: Number(body.quantity) };
      if (page === 'customers') {
        const items = (form.items ?? []).filter((i: RecordData) => i.name?.trim()).map((i: RecordData) => ({ name: i.name.trim(), price: Number(i.price) }));
        body = { name: form.name, phone: form.phone || undefined, address: form.address || undefined, openingBalance: items.length ? items.reduce((sum: number, i: RecordData) => sum + i.price, 0) : Number(form.openingBalance || 0), items, dueDate: form.dueDate ? new Date(`${form.dueDate}T23:59:59`).toISOString() : undefined };
      }
      if (page === 'expenses') body.amount = Number(body.amount);
      await api(paths[page], { method: 'POST', body: JSON.stringify(body) });
      setShow(false); setForm({}); await load();
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const performAction = async (e: FormEvent) => {
    e.preventDefault(); if (!action || busy) return;
    const value = Number(amount);
    if (action.type === 'payment' && (!Number.isFinite(value) || value <= 0)) return;
    setBusy(true); setError('');
    try {
      if (action.type === 'payment') await api(`/customers/${action.row.id}/payments`, { method: 'POST', body: JSON.stringify({ amount: value }) });
      else await api(`/${page}/${action.row.id}`, { method: 'DELETE' });
      setAction(null); setAmount(''); await load();
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const ask = async (e: FormEvent) => {
    e.preventDefault(); if (busy || question.trim().length < 3) return;
    setBusy(true); setError(''); setAnswer('');
    try { const result = await api<any>('/ai/ask', { method: 'POST', body: JSON.stringify({ question: question.trim() }) }); setAnswer(`${result.answer}\n\n${result.disclaimer ?? ''}`); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const filtered = rows.filter(row => {
    const values: Record<string, unknown[]> = { products: [row.name, row.sku, row.category], customers: [row.name, row.phone], sales: [row.invoiceNo, row.customer?.name], expenses: [row.title, row.category] };
    return (values[page] ?? []).some(v => String(v ?? '').toLowerCase().includes(query.trim().toLowerCase()));
  });
  const table: Record<string, { heading: string; cell: (r: RecordData) => ReactNode }[]> = {
    products: [
      { heading: 'Product', cell: r => <><b>{r.name}</b><small>{r.genericName || ''}</small></> }, { heading: 'SKU', cell: r => r.sku },
      { heading: 'Category', cell: r => r.category || '—' }, { heading: 'Stock', cell: r => r.batches?.reduce((n: number, b: RecordData) => n + b.quantity, 0) ?? 0 },
      { heading: 'Batch / expiry', cell: r => r.batches?.map((b: RecordData) => `${b.batchNumber} · ${date(b.expiryDate)}`).join(', ') || '—' },
      { heading: 'Sale price', cell: r => r.batches?.[0] ? cash(r.batches[0].sellingPrice) : '—' }
    ],
    customers: [
      { heading: 'Customer', cell: r => <b>{r.name}</b> }, { heading: 'Phone', cell: r => r.phone || '—' },
      { heading: 'Items', cell: r => Array.isArray(r.items) ? r.items.map((i: RecordData) => `${i.name} · ${cash(i.price)}`).join(', ') || '—' : '—' },
      { heading: 'Created', cell: r => date(r.createdAt) }, { heading: 'Due date', cell: r => date(r.dueDate) },
      { heading: 'Balance', cell: r => cash(r.balance) }, { heading: 'Status', cell: r => <span className={`record-badge ${Number(r.balance) <= 0 ? 'paid' : 'pending'}`}>{Number(r.balance) <= 0 ? 'Received' : 'Pending'}</span> },
      { heading: 'Actions', cell: r => <div className="record-actions">{Number(r.balance) > 0 && <button onClick={() => { setAction({ type: 'payment', row: r }); setAmount(''); setError(''); }}>Payment</button>}<button onClick={() => { setAction({ type: 'remove', row: r }); setError(''); }} aria-label={`Remove ${r.name}`}><Trash2 size={15}/></button></div> }
    ],
    sales: [ { heading: 'Invoice', cell: r => <b>{r.invoiceNo}</b> }, { heading: 'Date', cell: r => date(r.createdAt) }, { heading: 'Customer', cell: r => r.customer?.name || 'Walk-in' }, { heading: 'Total', cell: r => cash(r.total) }, { heading: 'Paid', cell: r => cash(r.paid) }, { heading: 'Due', cell: r => cash(r.due) } ],
    expenses: [ { heading: 'Expense', cell: r => <b>{r.title}</b> }, { heading: 'Category', cell: r => r.category }, { heading: 'Date', cell: r => date(r.expenseDate) }, { heading: 'Amount', cell: r => cash(r.amount) },
      { heading: 'Action', cell: r => <button className="record-remove" onClick={() => { setAction({ type: 'remove', row: r }); setError(''); }}><Trash2 size={15}/> Remove</button> } ]
  };
  const columns = table[page];
  return <div className="module-workspace"><div className="module-intro"><div><span className="section-eyebrow">STORE WORKSPACE</span><h2>{titles[page] ?? page}</h2><p>{subtitles[page]}</p></div>
    {['products', 'customers', 'expenses'].includes(page) && <button className="store-primary" onClick={() => { setShow(!show); setForm({}); }}><Plus size={17}/> {show ? 'Close form' : `Add ${page === 'products' ? 'product' : page === 'customers' ? 'customer' : 'expense'}`}</button>}</div>
    {error && <div className="form-error" role="alert">{error}</div>}
    {page === 'settings' && <section className="workspace-card settings-card"><div className="settings-art">✚</div><div><h3>Shayan Medical Store</h3><p>Public catalogue and store information appear on the storefront. Manage published products in Product listings.</p><div className="record-actions"><a className="admin-soft-button" href={`${window.location.pathname}?preview=1`} target="_blank" rel="noreferrer">Preview store <ArrowUpRight size={16}/></a></div></div></section>}
    {page === 'ai' && <section className="workspace-card assistant-card"><div className="assistant-icon"><BrainCircuit size={23}/></div><h3>Shayan business assistant</h3><p>Explore insights from recorded store activity.</p>
      <div className="suggestion-list">{['Which products are low in stock?', 'Show outstanding customer udhar', 'Summarize recent sales', 'Which batches are nearing expiry?'].map(q => <button key={q} onClick={() => setQuestion(q)}>{q}</button>)}</div>
      <form className="assistant-ask" onSubmit={ask}><input value={question} onChange={e => setQuestion(e.target.value)} placeholder="Ask about store operations…" aria-label="Question"/><button className="store-primary" disabled={busy || question.trim().length < 3}><Send size={17}/> Ask</button></form>
      {answer && <div className="assistant-answer"><Sparkles size={18}/><p>{answer}</p></div>}
      <p className="assistant-note">Business insights only. Verify records before acting.</p></section>}
    {page === 'reports' && <section className="workspace-card"><h3>Financial summary</h3>{loading ? <p className="workspace-empty">Loading report…</p> : rows[0] && <div className="report-stats">{[['Revenue', 'revenue'], ['Cost of goods', 'costOfGoodsSold'], ['Gross profit', 'grossProfit'], ['Expenses', 'expenses'], ['Net profit', 'netProfit']].map(([label, key]) => <div key={key}><span>{label}</span><b>{cash(rows[0][key])}</b></div>)}</div>}</section>}
    {show && <form className="workspace-card record-form" onSubmit={submit}><h3 className="span-all">New {page === 'products' ? 'product' : page === 'customers' ? 'customer' : 'expense'}</h3>
      {page === 'products' && <>{field('sku', 'SKU')}{field('barcode', 'Barcode', 'text', false)}{field('name', 'Product name')}{field('genericName', 'Generic name', 'text', false)}{field('manufacturer', 'Manufacturer', 'text', false)}{field('category', 'Category', 'text', false)}{field('batchNumber', 'Batch number')}{field('expiryDate', 'Expiry date', 'date', false)}{field('purchasePrice', 'Purchase price (PKR)', 'number')}{field('sellingPrice', 'Selling price (PKR)', 'number')}{field('quantity', 'Opening quantity', 'number', true, '1')}{field('reorderLevel', 'Reorder level', 'number', false, '1')}</>}
      {page === 'customers' && <>{field('name', 'Customer name')}{field('phone', 'Phone', 'tel', false)}{field('address', 'Address', 'text', false)}{field('openingBalance', 'Opening balance (PKR)', 'number', false)}{field('dueDate', 'Payment due date', 'date', false)}
        <div className="span-all purchased-items"><b>Purchased items</b><p>Item prices are added to the opening balance when entered.</p>
          {(form.items ?? []).map((item: RecordData, i: number) => <div className="item-edit" key={i}><input required placeholder="Item name" value={item.name} onChange={e => setForm({ ...form, items: form.items.map((v: RecordData, j: number) => j === i ? { ...v, name: e.target.value } : v) })}/><input required type="number" min="0" step="0.01" placeholder="Price" value={item.price} onChange={e => setForm({ ...form, items: form.items.map((v: RecordData, j: number) => j === i ? { ...v, price: e.target.value } : v) })}/><button type="button" className="admin-soft-button" onClick={() => setForm({ ...form, items: form.items.filter((_: unknown, j: number) => j !== i) })}>Remove</button></div>)}
          <button type="button" className="admin-soft-button" onClick={() => setForm({ ...form, items: [...(form.items ?? []), { name: '', price: '' }] })}><Plus size={15}/> Add item</button></div></>}
      {page === 'expenses' && <>{field('title', 'Expense title')}{field('category', 'Category')}{field('amount', 'Amount (PKR)', 'number')}{field('note', 'Note', 'text', false)}{field('expenseDate', 'Expense date', 'date', false)}</>}
      <div className="span-all record-actions"><button className="store-primary" disabled={busy}>{busy ? 'Saving…' : 'Save record'}</button><button type="button" className="admin-soft-button" onClick={() => { setShow(false); setForm({}); }}>Cancel</button></div>
    </form>}
    {columns && <section className="workspace-card records-card"><div className="records-toolbar"><label className="workspace-search"><Search size={18}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder={`Search ${titles[page].toLowerCase()}…`} aria-label={`Search ${titles[page]}`}/></label><button className="admin-soft-button" disabled={loading} onClick={() => void load()}>Refresh</button></div>
      <div className="records-table"><table><thead><tr>{columns.map(c => <th key={c.heading}>{c.heading}</th>)}</tr></thead><tbody>{filtered.map(row => <tr key={row.id}>{columns.map(c => <td key={c.heading}>{c.cell(row)}</td>)}</tr>)}</tbody></table></div>
      {!filtered.length && <p className="workspace-empty">{loading ? 'Loading records…' : query ? 'No matching records.' : 'No records yet.'}</p>}
    </section>}
    {action && <Dialog title={action.type === 'payment' ? 'Record payment' : 'Remove record'} onClose={() => setAction(null)} className="profile-dialog"><div className="auth-form-side"><span className="section-eyebrow">RECORD ACTION</span><h2>{action.type === 'payment' ? 'Record payment' : 'Remove record'}</h2>
      <p>{action.type === 'payment' ? `${action.row.name} · ${cash(action.row.balance)} outstanding` : 'This action cannot be undone.'}</p>
      <form className="experience-form" onSubmit={performAction}>{action.type === 'payment' && <label>Amount (PKR)<span><input required type="number" min="0.01" step="0.01" value={amount} onChange={e => setAmount(e.target.value)}/></span></label>}
        {error && <p className="form-error" role="alert">{error}</p>}<button className={action.type === 'remove' ? 'danger-button' : 'store-primary'} disabled={busy}>{busy ? 'Saving…' : action.type === 'payment' ? 'Record payment' : 'Confirm removal'}</button>
        <button type="button" className="admin-soft-button" onClick={() => setAction(null)}>Cancel</button></form></div></Dialog>}
  </div>;
}
