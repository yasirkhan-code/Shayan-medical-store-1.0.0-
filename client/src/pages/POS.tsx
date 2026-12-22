import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Minus, Package, Plus, RefreshCw, Search, ShoppingCart, Trash2, X } from 'lucide-react';
import { api } from '../lib/api';

type PosBatch = { id: string; batchNumber: string; expiryDate: string | null; quantity: number; sellingPrice: string | number };
type PosProduct = {
  id: string; name: string; sku: string; barcode: string | null; genericName: string | null;
  category: string | null; imageData: string | null; batches: PosBatch[];
};
type ProductPage = { items: PosProduct[]; total: number; page: number; pageSize: number };
type Customer = { id: string; name: string };
type CartLine = { productId: string; batchId: string; name: string; batch: string; price: number; qty: number; available: number };
const rounded = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const money = (n: number) => 'PKR ' + Number(n || 0).toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function ProductThumbnail({ image }: { image: string | null }) {
  const [failed, setFailed] = useState(false);
  return <div className="pos-product-image">{image && !failed
    ? <img src={image} alt="" onError={() => setFailed(true)}/> : <Package size={27}/>}</div>;
}

export function POS() {
  const [products, setProducts] = useState<PosProduct[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [query, setQuery] = useState(''), [page, setPage] = useState(1);
  const [totalProducts, setTotalProducts] = useState(0), [pageSize, setPageSize] = useState(24);
  const [refresh, setRefresh] = useState(0), [customerRefresh, setCustomerRefresh] = useState(0);
  const [loading, setLoading] = useState(true), [productError, setProductError] = useState('');
  const [customerError, setCustomerError] = useState(''), [saleError, setSaleError] = useState('');
  const [selectedBatches, setSelectedBatches] = useState<Record<string, string>>({});
  const [cart, setCart] = useState<CartLine[]>([]);
  const [customerId, setCustomerId] = useState(''), [discount, setDiscount] = useState('0'), [paid, setPaid] = useState('');
  const [fullPayment, setFullPayment] = useState(true), [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setProductError('');
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({ q: query.trim(), page: String(page) });
      api<ProductPage>('/products/pos?' + params.toString(), { signal: controller.signal })
        .then(result => {
          if (controller.signal.aborted) return;
          setProducts(result.items); setTotalProducts(result.total); setPageSize(result.pageSize);
          const lastPage = Math.max(1, Math.ceil(result.total / result.pageSize));
          if (page > lastPage) setPage(lastPage);
        })
        .catch(error => {
          if (!controller.signal.aborted) {
            setProducts([]); setTotalProducts(0);
            setProductError(error.message === 'Unexpected server error'
              ? 'Could not load products. Check the store database and retry.' : error.message);
          }
        })
        .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, query.trim() ? 250 : 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [query, page, refresh]);

  useEffect(() => {
    const controller = new AbortController();
    setCustomerError('');
    api<Customer[]>('/customers', { signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) setCustomers(result); })
      .catch(error => { if (!controller.signal.aborted) setCustomerError(error.message); });
    return () => controller.abort();
  }, [customerRefresh]);

  const subtotal = rounded(cart.reduce((sum, line) => sum + line.price * line.qty, 0));
  const discountValue = Number(discount || 0), total = rounded(Math.max(0, subtotal - discountValue));
  const paidValue = fullPayment ? total : Number(paid || 0), due = rounded(total - paidValue);
  const validMoney = (n: number) => Number.isFinite(n) && n >= 0 && Math.abs(n * 100 - Math.round(n * 100)) < 0.00001;
  const invalid = !validMoney(discountValue) || discountValue > subtotal || !validMoney(paidValue) ||
    paidValue > total || (due > 0 && !customerId);
  const lastPage = Math.max(1, Math.ceil(totalProducts / pageSize));
  const batchFor = (product: PosProduct) => product.batches.find(b => b.id === selectedBatches[product.id]) ?? product.batches[0];
  const add = (product: PosProduct, batch: PosBatch) => {
    if (loading || busy) return;
    setDone(''); setSaleError('');
    setCart(old => {
      const line = old.find(item => item.batchId === batch.id);
      if (line) return old.map(item => item.batchId === batch.id ? { ...item, qty: Math.min(item.qty + 1, item.available) } : item);
      return [...old, { productId: product.id, batchId: batch.id, name: product.name, batch: batch.batchNumber,
        price: Number(batch.sellingPrice), qty: 1, available: batch.quantity }];
    });
  };
  const changeQty = (id: string, delta: number) => setCart(old => old.map(line => line.batchId === id
    ? { ...line, qty: Math.max(1, Math.min(line.available, line.qty + delta)) } : line));
  const finish = async () => {
    if (busy || invalid || !cart.length) return;
    setBusy(true); setSaleError(''); setDone('');
    try {
      const sale = await api<{ invoiceNo: string }>('/sales', { method: 'POST', body: JSON.stringify({
        customerId: customerId || undefined, discount: discountValue, paid: paidValue,
        items: cart.map(line => ({ productId: line.productId, batchId: line.batchId, quantity: line.qty }))
      }) });
      setDone('Sale saved: ' + sale.invoiceNo); setCart([]); setPaid(''); setDiscount('0');
      setCustomerId(''); setFullPayment(true); setRefresh(v => v + 1); setCustomerRefresh(v => v + 1);
    } catch (error) {
      setSaleError((error as Error).message + ' If the connection dropped, check sales history before retrying.');
    } finally { setBusy(false); }
  };

  return <div className="pos-workspace">
    <div className="module-intro"><div><span className="section-eyebrow">POINT OF SALE</span>
      <h2>New sale</h2><p>Search products, select a batch and build your bill.</p></div></div>
    <div className="pos-workspace-grid">
      <section className="workspace-card pos-picker" aria-label="Product picker">
        <div className="pos-picker-header"><div><h3>Product list</h3><p>Search by name, ingredient, SKU or barcode.</p></div>
          <span>{totalProducts} products</span></div>
        <div className="pos-search-row"><div className="workspace-search"><Search size={18}/>
          <input value={query} onChange={e => { setQuery(e.target.value); setPage(1); }}
            placeholder="Search products…" aria-label="Search products" maxLength={100}/>
          {query && <button type="button" aria-label="Clear search" onClick={() => { setQuery(''); setPage(1); }}><X size={16}/></button>}
        </div><button className="admin-soft-button" onClick={() => setRefresh(v => v + 1)} disabled={loading} aria-label="Refresh products">
          <RefreshCw size={16}/> <span>Refresh</span></button></div>
        {productError ? <div className="pos-load-error" role="alert"><p>{productError}</p>
          <button className="admin-soft-button" onClick={() => setRefresh(v => v + 1)}>Try again</button></div>
          : loading ? <p className="workspace-empty" role="status">Loading products…</p>
          : !products.length ? <p className="workspace-empty">{query.trim() ? 'No products match your search.' : 'No active products yet. Add products in Inventory first.'}</p>
          : <div className="pos-product-grid">{products.map(product => {
            const batch = batchFor(product);
            const added = batch ? cart.find(line => line.batchId === batch.id)?.qty ?? 0 : 0;
            return <article className="pos-product-card" key={product.id}>
              <ProductThumbnail image={product.imageData}/>
              <div className="pos-product-info"><b>{product.name}</b><small>{product.sku}{product.genericName ? ' · ' + product.genericName : ''}</small>
                {batch ? <>
                  {product.batches.length > 1 ? <label className="pos-batch-select">Batch
                    <select value={batch.id} aria-label={'Batch for ' + product.name}
                      onChange={e => setSelectedBatches(old => ({ ...old, [product.id]: e.target.value }))}>
                      {product.batches.map(b => <option key={b.id} value={b.id}>{b.batchNumber} · {b.quantity} available</option>)}
                    </select></label>
                    : <small>Batch {batch.batchNumber} · {batch.quantity} available</small>}
                  {batch.expiryDate && <small>Expires {batch.expiryDate.slice(0, 10)}</small>}
                  <strong>{money(Number(batch.sellingPrice))}</strong>
                  <button className="pos-add-button" disabled={added >= batch.quantity || busy} onClick={() => add(product, batch)}>
                    <Plus size={15}/> {added >= batch.quantity ? 'All added' : 'Add to bill'}</button>
                </> : <><small className="pos-no-stock">No available stock</small>
                  <button className="pos-add-button" disabled>Unavailable</button></>}
              </div>
            </article>;
          })}</div>}
        {!productError && !loading && totalProducts > 0 && <div className="pos-pagination">
          <button className="admin-soft-button" disabled={page <= 1} onClick={() => setPage(p => p - 1)}><ChevronLeft size={16}/> Previous</button>
          <span>Page {page} of {lastPage}</span>
          <button className="admin-soft-button" disabled={page >= lastPage} onClick={() => setPage(p => p + 1)}>Next <ChevronRight size={16}/></button>
        </div>}
      </section>
      <section className="workspace-card pos-bill"><div className="pos-picker-header"><div><span className="section-eyebrow">BILLING</span>
        <h3><ShoppingCart size={19}/> Current bill</h3></div><span>{cart.length} lines</span></div>
        <div className="pos-lines">{cart.map(line => <div className="pos-line" key={line.batchId}><div><b>{line.name}</b>
          <small>{line.batch} · {money(line.price)}</small><div className="qty-stepper">
            <button aria-label={'Decrease ' + line.name + ' quantity'} onClick={() => changeQty(line.batchId, -1)} disabled={line.qty <= 1 || busy}><Minus size={14}/></button>
            <span>{line.qty}</span><button aria-label={'Increase ' + line.name + ' quantity'} onClick={() => changeQty(line.batchId, 1)} disabled={line.qty >= line.available || busy}><Plus size={14}/></button>
          </div></div><div><b>{money(rounded(line.price * line.qty))}</b>
            <button className="remove-line" disabled={busy} aria-label={'Remove ' + line.name} onClick={() => setCart(old => old.filter(i => i.batchId !== line.batchId))}><Trash2 size={16}/></button>
          </div></div>)}</div>
        {!cart.length && <p className="workspace-empty">Add a product from the list to start the bill.</p>}
        <div className="pos-fields"><label>Customer<select value={customerId} disabled={busy} onChange={e => setCustomerId(e.target.value)}>
          <option value="">Walk-in customer</option>{customers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          {customerError && <div className="pos-load-error" role="alert"><p>Customers could not be loaded.</p>
            <button className="admin-soft-button" onClick={() => setCustomerRefresh(v => v + 1)}>Retry customers</button></div>}
          <label>Discount (PKR)<input type="number" min="0" step="0.01" value={discount} disabled={busy} onChange={e => setDiscount(e.target.value)}/></label>
          <label className="payment-check"><input type="checkbox" checked={fullPayment} disabled={busy} onChange={e => setFullPayment(e.target.checked)}/> Pay in full</label>
          {!fullPayment && <label>Amount paid (PKR)<input type="number" min="0" step="0.01" value={paid} disabled={busy} onChange={e => setPaid(e.target.value)}/></label>}
        </div>
        <div className="pos-totals"><span>Subtotal</span><b>{money(subtotal)}</b><span>Total</span><strong>{money(total)}</strong>
          <span>Remaining due</span><b>{money(Math.max(0, due))}</b></div>
        {invalid && <p className="form-error">Check the amounts and select a customer for a credit sale.</p>}
        {saleError && <p className="form-error" role="alert">{saleError}</p>}
        {done && <p className="success-message" role="status">{done}</p>}
        <button className="store-primary auth-submit" disabled={busy || !cart.length || invalid} onClick={finish}>{busy ? 'Saving…' : 'Complete sale'}</button>
      </section>
    </div>
  </div>;
}
