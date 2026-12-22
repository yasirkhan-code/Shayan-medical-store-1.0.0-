import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ImagePlus, Plus, Store } from 'lucide-react';
import { api } from '../lib/api';
import { Dialog } from '../components/Dialog';
import { CareArt } from '../components/CareArt';

type Product = { id: string; name: string; sku: string; description?: string | null; imageData?: string | null; publicListing?: boolean };

export function CatalogueManager() {
  const [items, setItems] = useState<Product[]>([]), [id, setId] = useState('');
  const [description, setDescription] = useState(''), [image, setImage] = useState<string | null>(null);
  const [published, setPublished] = useState(false), [confirmed, setConfirmed] = useState(false);
  const [message, setMessage] = useState(''), [error, setError] = useState('');
  const [busy, setBusy] = useState(false), [reading, setReading] = useState(false), [creating, setCreating] = useState(false);
  const [photoVersion, setPhotoVersion] = useState(0);
  const readVersion = useRef(0);
  useEffect(() => {
    let active = true;
    api<Product[]>('/products').then(p => { if (active) setItems(p); }).catch(e => { if (active) setError(e.message); });
    return () => { active = false; readVersion.current++; };
  }, []);
  const select = (value: string, list = items) => {
    readVersion.current++; setReading(false); setId(value);
    const item = list.find(p => p.id === value);
    setDescription(item?.description ?? ''); setImage(item?.imageData ?? null); setPublished(item?.publicListing ?? false);
    setConfirmed(false); setMessage(''); setError('');
  };
  const save = async (e: FormEvent) => {
    e.preventDefault(); if (busy || reading || !id) return;
    setBusy(true); setMessage(''); setError('');
    try {
      await api(`/catalogue/${id}`, { method: 'PATCH', body: JSON.stringify({ description, imageData: image, publicListing: published, nonMedicinalConfirmed: confirmed }) });
      setItems(old => old.map(p => p.id === id ? { ...p, description, imageData: image, publicListing: published } : p));
      setMessage('Listing saved.'); setConfirmed(false);
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const create = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); if (busy) return;
    const form = new FormData(e.currentTarget); setBusy(true); setError('');
    try {
      const product = await api<Product>('/products', { method: 'POST', body: JSON.stringify({
        name: form.get('name'), sku: form.get('sku'), category: form.get('category') || undefined,
        manufacturer: form.get('manufacturer') || undefined, unit: form.get('unit') || 'unit', batchNumber: form.get('batchNumber'),
        purchasePrice: Number(form.get('purchasePrice')), sellingPrice: Number(form.get('sellingPrice')),
        quantity: Number(form.get('quantity')), expiryDate: form.get('expiryDate') || undefined
      }) });
      const list = [product, ...items]; setItems(list); select(product.id, list); setCreating(false);
      setMessage('Product created. Add a photo and description, then save the listing.');
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const fields = [
    ['name', 'Product name'], ['sku', 'Unique SKU'], ['category', 'Category'], ['manufacturer', 'Manufacturer'], ['unit', 'Unit'],
    ['batchNumber', 'Batch number'], ['purchasePrice', 'Purchase price (PKR)'], ['sellingPrice', 'Selling price (PKR)'], ['quantity', 'Opening quantity'], ['expiryDate', 'Expiry date']
  ];
  return <div className="module-workspace"><div className="module-intro"><div><span className="section-eyebrow">STOREFRONT</span><h2>Product listings</h2><p>Manage public listings for non-medicinal supplies.</p></div>
    <button className="store-primary" onClick={() => { setError(''); setCreating(true); }}><Plus size={17}/> Add product</button></div>
    <div className="listing-layout"><form className="workspace-card listing-form" onSubmit={save}>
      <div><span className="section-eyebrow">LISTING DETAILS</span><h3>Public catalogue</h3></div>
      <label className="workspace-field">Product<select required value={id} disabled={busy} onChange={e => select(e.target.value)}><option value="">Select product</option>{items.map(p => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}</select></label>
      <label className="workspace-field">Description<textarea rows={5} maxLength={5000} value={description} onChange={e => setDescription(e.target.value)} placeholder="Describe the supply for customers…"/></label>
      <label className="workspace-field">Product photo <small>JPEG, PNG or WebP, up to 1 MB</small><input key={`${id}-${photoVersion}`} type="file" accept="image/jpeg,image/png,image/webp" disabled={!id || busy} onChange={e => {
        const file = e.target.files?.[0]; if (!file) return;
        const version = ++readVersion.current; setReading(false); setError(''); setMessage('');
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 1000000) { setError('Choose a JPEG, PNG or WebP under 1 MB.'); e.target.value = ''; return; }
        setReading(true); const reader = new FileReader();
        reader.onload = () => { if (version === readVersion.current) { setImage(String(reader.result)); setReading(false); } };
        reader.onerror = () => { if (version === readVersion.current) { setReading(false); setError('Could not read photo.'); } };
        reader.readAsDataURL(file);
      }}/></label>
      {image && <button type="button" className="admin-soft-button" onClick={() => { readVersion.current++; setPhotoVersion(v => v + 1); setReading(false); setImage(null); }}>Remove photo</button>}
      <label className="listing-check"><input type="checkbox" checked={published} onChange={e => { setPublished(e.target.checked); setConfirmed(false); }}/> Show on public storefront</label>
      {published && <label className="listing-check"><input type="checkbox" required checked={confirmed} onChange={e => setConfirmed(e.target.checked)}/> I confirm this is a non-medicinal supply suitable for public display.</label>}
      {error && !creating && <p className="form-error" role="alert">{error}</p>}{message && <p className="success-message" role="status">{message}</p>}
      <button className="store-primary" disabled={!id || busy || reading}>{busy ? 'Saving…' : 'Save listing'}</button>
    </form><aside className="workspace-card listing-preview-card"><span className="section-eyebrow">PREVIEW</span><h3>Listing preview</h3>
      <div className="listing-preview-visual">{image ? <img src={image} alt="Selected product preview"/> : id ? <CareArt/> : <ImagePlus size={30}/>}</div>
      <b>{items.find(p => p.id === id)?.name || 'Select a product'}</b><p>{description || 'The product description will appear here.'}</p>
      <div className="listing-note"><Store size={16}/> {published ? 'Selected for public display' : 'Not published'}</div>
    </aside></div>
    {creating && <Dialog title="New product" onClose={() => { if (!busy) { setCreating(false); setError(''); } }} className="profile-dialog"><div className="auth-form-side"><span className="section-eyebrow">INVENTORY</span><h2>New product</h2>
      <form className="experience-form" onSubmit={create}>{fields.map(([name, label]) => <label key={name}>{label}<span><input name={name}
        type={['purchasePrice', 'sellingPrice', 'quantity'].includes(name) ? 'number' : name === 'expiryDate' ? 'date' : 'text'}
        required={!['category', 'manufacturer', 'unit', 'expiryDate'].includes(name)} min={['purchasePrice', 'sellingPrice', 'quantity'].includes(name) ? 0 : undefined}
        step={['purchasePrice', 'sellingPrice'].includes(name) ? '0.01' : name === 'quantity' ? '1' : undefined}/></span></label>)}
        {error && <p className="form-error" role="alert">{error}</p>}<button className="store-primary" disabled={busy}>{busy ? 'Creating…' : 'Create product'}</button>
      </form></div></Dialog>}
  </div>;
}
