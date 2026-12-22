import { useMemo, useState, type FormEvent } from 'react';
import { BookOpen, ExternalLink, ImagePlus, PackagePlus, Search } from 'lucide-react';
import { Dialog } from '../components/Dialog';
import { api } from '../lib/api';
import catalogue from '../data/referenceCatalogue.json';

type Reference = {
  id: string; name: string; category: string; manufacturer: string; genericName: string;
  unit: string; description: string; image: string; source: string; credit: string;
  kind: string; detail: string; licenseUrl?: string;
};
type StockForm = {
  name: string; sku: string; barcode: string; manufacturer: string; genericName: string;
  unit: string; batchNumber: string; expiryDate: string; purchasePrice: string;
  sellingPrice: string; quantity: string; description: string; confirmed: boolean;
};
const references: Reference[] = catalogue;
const categories = ['Tablets', 'Oral liquids', 'Eye drops', 'Ear drops', 'Medicated topicals', 'Nasal care', 'Skin care', 'Personal care'];

function readImage(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read the image.'));
    reader.readAsDataURL(blob);
  });
}

function StockDialog({ reference, onClose, onSaved, onListings }: {
  reference: Reference; onClose: () => void; onSaved: (message: string) => void; onListings: () => void;
}) {
  const [form, setForm] = useState<StockForm>({
    name: reference.name, sku: '', barcode: '', manufacturer: reference.manufacturer,
    genericName: reference.genericName, unit: reference.unit, batchNumber: '', expiryDate: '',
    purchasePrice: '', sellingPrice: '', quantity: '', description: reference.description, confirmed: false
  });
  const [photo, setPhoto] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(false);
  const [error, setError] = useState('');
  const isMedicine = reference.kind !== 'photo';
  const update = <K extends keyof StockForm>(key: K, value: StockForm[K]) => setForm(old => ({ ...old, [key]: value }));
  const fields: { key: keyof Omit<StockForm, 'confirmed' | 'description'>; label: string; type?: string; required?: boolean }[] = [
    { key: 'name', label: 'Exact product name', required: true },
    { key: 'sku', label: 'Unique SKU', required: true },
    { key: 'barcode', label: 'Barcode' },
    { key: 'manufacturer', label: 'Manufacturer', required: true },
    { key: 'genericName', label: 'Active ingredient / generic name' },
    { key: 'unit', label: 'Unit', required: true },
    { key: 'batchNumber', label: 'Batch number', required: true },
    { key: 'expiryDate', label: 'Expiry date', type: 'date', required: isMedicine },
    { key: 'purchasePrice', label: 'Purchase price (PKR)', type: 'number', required: true },
    { key: 'sellingPrice', label: 'Selling price (PKR)', type: 'number', required: true },
    { key: 'quantity', label: 'Opening quantity', type: 'number', required: true }
  ];
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || reading || created || !form.confirmed) return;
    setBusy(true); setError('');
    let productId = '';
    try {
      let imageData = photo;
      if (!imageData) {
        const response = await fetch(reference.image);
        if (!response.ok) throw new Error('The reference image could not be loaded.');
        imageData = await readImage(await response.blob());
      }
      const product = await api<{ id: string }>('/products', { method: 'POST', body: JSON.stringify({
        name: form.name.trim(), sku: form.sku.trim(), barcode: form.barcode.trim() || undefined,
        manufacturer: form.manufacturer.trim(), genericName: form.genericName.trim() || undefined,
        category: reference.category, unit: form.unit.trim(), batchNumber: form.batchNumber.trim(),
        expiryDate: form.expiryDate || undefined, purchasePrice: Number(form.purchasePrice),
        sellingPrice: Number(form.sellingPrice), quantity: Number(form.quantity)
      }) });
      productId = product.id;
      setCreated(true);
      await api('/catalogue/' + productId, { method: 'PATCH', body: JSON.stringify({
        description: form.description, imageData, publicListing: false, nonMedicinalConfirmed: false
      }) });
      onSaved('Product and opening stock added to inventory.');
    } catch (e) {
      setError(productId
        ? 'The product and opening stock were created, but the photo or description could not be saved. Open Product listings to finish the entry. ' + (e as Error).message
        : (e as Error).message + ' If the connection dropped, check inventory before trying again.');
    } finally { setBusy(false); }
  };
  return <Dialog title="Add product to inventory" onClose={() => { if (!busy && !reading) onClose(); }} className="library-dialog">
    <div className="library-dialog-head">
      <img src={photo || reference.image} alt={reference.kind === 'label' && !photo ? 'Reference label artwork' : 'Product image'}/>
      <div><span className="section-eyebrow">INVENTORY</span><h2>Add to inventory</h2>
        <p>Enter the details from the actual local pack and batch.</p></div>
    </div>
    <form className="library-form" onSubmit={save}>
      <div className="library-form-grid">
        {fields.map(({ key, label, type = 'text', required }) => <label className="workspace-field" key={key}>{label}
          <input type={type} required={required} value={form[key]} disabled={busy || created}
            min={type === 'number' ? key === 'quantity' ? '1' : '0.01' : type === 'date' ? new Date(Date.now() + 86400000).toISOString().slice(0, 10) : undefined}
            step={type === 'number' ? key === 'quantity' ? '1' : '0.01' : undefined}
            onChange={e => update(key, e.target.value)}/>
        </label>)}
      </div>
      <label className="workspace-field">Product description
        <textarea rows={4} maxLength={5000} value={form.description} disabled={busy || created} onChange={e => update('description', e.target.value)}/>
      </label>
      <label className="workspace-field">Replace reference image with your pack photo
        <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy || reading || created} onChange={e => {
          const file = e.target.files?.[0];
          if (!file) return;
          setError('');
          if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 1000000) {
            setError('Choose a JPEG, PNG or WebP under 1 MB.'); e.target.value = ''; return;
          }
          setReading(true);
          readImage(file).then(setPhoto).catch(e => setError(e.message)).finally(() => setReading(false));
        }}/>
      </label>
      {photo && <button type="button" className="admin-soft-button" onClick={() => setPhoto(null)}>Use reference image</button>}
      <label className="listing-check"><input type="checkbox" required checked={form.confirmed} disabled={busy || created}
        onChange={e => update('confirmed', e.target.checked)}/>
        I verified the local pack, strength, registration where applicable, batch, prices and image permissions.
      </label>
      {error && <p className="form-error" role="alert">{error}</p>}
      {created ? <button type="button" className="store-primary" onClick={onListings}>Open Product listings</button>
        : <button className="store-primary" disabled={busy || reading}>{busy ? 'Adding…' : 'Add opening stock'}</button>}
    </form>
  </Dialog>;
}

export function ReferenceLibrary({ onListings }: { onListings: () => void }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [selected, setSelected] = useState<Reference | null>(null);
  const [message, setMessage] = useState('');
  const filtered = useMemo(() => references.filter(item => {
    const term = query.trim().toLowerCase();
    return (!category || item.category === category) &&
      (!term || [item.name, item.category, item.manufacturer, item.genericName, item.detail].join(' ').toLowerCase().includes(term));
  }), [query, category]);
  return <div className="reference-library">
    <div className="module-intro"><div><span className="section-eyebrow">INVENTORY</span>
      <h2>Product library</h2><p>Reference products with label details and skincare photos.</p></div>
      <span className="library-count"><BookOpen size={17}/> {references.length} references</span>
    </div>
    <div className="library-notice">Medicine images are US label or package references. Match the exact local pack and enter your own stock and prices before adding. References stay off the public storefront.</div>
    <div className="library-toolbar">
      <label className="workspace-search"><Search size={18}/><input aria-label="Search product references" placeholder="Search names or ingredients…" value={query} onChange={e => setQuery(e.target.value)}/></label>
      <select aria-label="Filter reference category" value={category} onChange={e => setCategory(e.target.value)}>
        <option value="">All categories</option>{categories.map(c => <option key={c}>{c}</option>)}
      </select>
    </div>
    {message && <p className="success-message" role="status">{message}</p>}
    <div className="reference-grid">{filtered.map(item => <article className="reference-card" key={item.id}>
      <div className={'reference-image reference-' + item.kind}><img src={item.image} alt={item.kind === 'label' ? 'Label artwork for ' + item.name : item.name} loading="lazy"/>
        <span>{item.kind === 'label' ? 'Label artwork' : 'Product photo'}</span></div>
      <div className="reference-copy"><span className="section-eyebrow">{item.category}</span><h3>{item.name}</h3>
        <p>{item.detail}</p><a href={item.source} target="_blank" rel="noreferrer">{item.credit} <ExternalLink size={13}/></a>
        {item.licenseUrl && <a href={item.licenseUrl} target="_blank" rel="noreferrer">Photo license <ExternalLink size={13}/></a>}
        <button className="admin-soft-button" onClick={() => { setMessage(''); setSelected(item); }}><PackagePlus size={16}/> Add to inventory</button>
      </div>
    </article>)}</div>
    {!filtered.length && <p className="workspace-empty">No matching references. Try another category or search.</p>}
    {selected && <StockDialog key={selected.id} reference={selected} onClose={() => setSelected(null)} onListings={() => { setSelected(null); onListings(); }}
      onSaved={text => { setSelected(null); setMessage(text); }}/>}
  </div>;
}
