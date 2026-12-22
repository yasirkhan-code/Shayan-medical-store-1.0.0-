import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowRight, ArrowUpRight, Check, Heart, ImageOff, MapPin, Search, ShieldCheck, SlidersHorizontal, Store, X } from 'lucide-react';
import { CustomerAccount } from '../components/CustomerAccount';
import { ThemeToggle } from '../components/ThemeToggle';
import { careKind, type CareKind } from '../components/CareArt';
import { Dialog } from '../components/Dialog';

const base = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api';
type Item = { id: string; name: string; category: string | null; manufacturer: string | null; unit: string; description: string | null; imageData: string | null; price: string | null; inStock: boolean };
type Filter = { type: 'all' | 'collection' | 'category' | 'saved'; value?: string };
const collections: { kind: CareKind; title: string; subtitle: string; photo: string }[] = [
  { kind: 'first-aid', title: 'First aid', subtitle: 'Everyday essentials', photo: 'first-aid' },
  { kind: 'personal', title: 'Personal care', subtitle: 'Daily routines', photo: 'personal-care' },
  { kind: 'wellness', title: 'Wellness', subtitle: 'Care and comfort', photo: 'wellness' },
  { kind: 'home', title: 'Home health', subtitle: 'Care at home', photo: 'home-health' },
  { kind: 'all', title: 'All supplies', subtitle: 'Explore the catalogue', photo: 'pharmacy-aisle' },
];
const kindFor = (item: Item) => {
  const category = careKind(item.category);
  return category === 'all' ? careKind(item.name) : category;
};
const price = (value: string | null) => value === null ? 'Confirm in store' : `PKR ${Number(value).toLocaleString('en-PK', { maximumFractionDigits: 2 })}`;

function ProductImage({ item }: { item: Item }) {
  const [failed, setFailed] = useState(false);
  return item.imageData && !failed
    ? <img src={item.imageData} alt={item.name} onError={() => setFailed(true)}/>
    : <div className="product-photo-placeholder"><ImageOff size={28}/><span>Photo pending</span></div>;
}

export function Storefront({ onStaff }: { onStaff: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>({ type: 'all' });
  const [sort, setSort] = useState('featured');
  const [selected, setSelected] = useState<Item | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [saved, setSaved] = useState<string[]>(() => {
    try { const value = JSON.parse(localStorage.getItem('shayan_saved') ?? '[]'); return Array.isArray(value) ? value.filter(x => typeof x === 'string') : []; }
    catch { return []; }
  });
  useEffect(() => {
    if (!root.current || !('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const elements = Array.from(root.current.querySelectorAll<HTMLElement>('[data-reveal]'));
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add('revealed'); observer.unobserve(entry.target); }
    }), { threshold: 0, rootMargin: '0px 0px -24px 0px' });
    elements.forEach(element => { element.classList.add('reveal-ready'); observer.observe(element); });
    return () => { observer.disconnect(); elements.forEach(element => element.classList.remove('reveal-ready', 'revealed')); };
  }, []);
  useEffect(() => { try { localStorage.setItem('shayan_saved', JSON.stringify(saved)); } catch { /* Storage may be unavailable. */ } }, [saved]);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    fetch(`${base}/catalogue`, { signal: controller.signal }).then(r => { if (!r.ok) throw Error(); return r.json(); })
      .then(data => { if (!controller.signal.aborted) setItems(Array.isArray(data) ? data : []); })
      .catch(() => { if (!controller.signal.aborted) setError('The catalogue could not be loaded. Please try again.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [retry]);
  const categories = useMemo(() => [...new Set(items.map(i => i.category).filter((v): v is string => !!v))].sort(), [items]);
  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    const result = items.filter(item => {
      const matches = !term || [item.name, item.category, item.manufacturer, item.description].some(v => v?.toLowerCase().includes(term));
      if (!matches) return false;
      if (filter.type === 'saved') return saved.includes(item.id);
      if (filter.type === 'category') return item.category === filter.value;
      if (filter.type === 'collection') return kindFor(item) === filter.value;
      return true;
    });
    if (sort === 'name') result.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === 'price') result.sort((a, b) => (a.price === null ? Infinity : Number(a.price)) - (b.price === null ? Infinity : Number(b.price)));
    return result;
  }, [items, query, filter, saved, sort]);
  const scrollCatalogue = () => document.getElementById('catalogue')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const choose = (next: Filter) => { setFilter(next); setQuery(''); requestAnimationFrame(scrollCatalogue); };
  const toggleSaved = (id: string) => setSaved(old => old.includes(id) ? old.filter(x => x !== id) : [...old, id]);
  const title = filter.type === 'saved' ? 'Saved supplies' : filter.type === 'category' ? filter.value : filter.type === 'collection' ? collections.find(c => c.kind === filter.value)?.title : 'Browse supplies';
  return <div className="store-experience" ref={root}>
    <div className="store-utility"><div className="store-container utility-inner"><span><MapPin size={15}/> Chagharzai Main Road, Ghazi Banda</span><button onClick={onStaff}><Store size={15}/> Staff workspace <ArrowUpRight size={14}/></button></div></div>
    <header className="store-header"><div className="store-container store-header-inner">
      <a className="store-brand" href="#top" aria-label="Shayan Medical Store home"><span className="store-mark">✚</span><span><b>SHAYAN</b><small>MEDICAL STORE</small></span></a>
      <form className="store-search" role="search" onSubmit={e => { e.preventDefault(); setFilter({ type: 'all' }); scrollCatalogue(); }}>
        <Search size={20}/><input aria-label="Search supplies" placeholder="Search supplies, categories…" value={query} onChange={e => { setQuery(e.target.value); setFilter({ type: 'all' }); }}/>
        {query && <button type="button" className="search-clear" aria-label="Clear search" onClick={() => setQuery('')}><X size={16}/></button>}
        <button className="search-submit" type="submit" aria-label="Submit search"><ArrowRight size={19}/></button>
      </form>
      <div className="store-header-actions"><button className="store-saved" onClick={() => choose({ type: 'saved' })} aria-label={`Saved supplies, ${saved.length} items`}><Heart size={21}/><span>Saved</span>{saved.length > 0 && <b>{saved.length}</b>}</button><CustomerAccount/><ThemeToggle/></div>
    </div></header>
    <main id="top" className="store-container store-body">
      <section className="store-hero" aria-labelledby="hero-title">
        <div className="store-hero-copy"><span className="hero-kicker"><i/> SHAYAN CARE COLLECTION</span>
          <h1 id="hero-title">Care essentials,<br/><em>made easy.</em></h1>
          <p>Explore everyday healthcare supplies from your local Shayan Medical Store.</p>
          <div className="hero-actions"><a className="store-primary" href="#catalogue">Explore supplies <ArrowRight size={19}/></a><a className="hero-secondary" href="#visit">Visit the store <ArrowUpRight size={17}/></a></div>
        </div>
        <div className="photo-hero-media">
          <img src="/visuals/pharmacy-interior.jpg" alt="Illustrative photograph of a pharmacy aisle"/>
          <a className="photo-credit" href="https://www.flickr.com/photos/67408512@N03/14928645324" target="_blank" rel="noreferrer">Illustrative pharmacy · Random Retail · CC BY 2.0</a>
        </div>
      </section>
      <section className="collection-section" id="categories" aria-labelledby="collections-title" data-reveal>
        <div className="store-section-heading"><div><span className="section-eyebrow">EXPLORE THE STORE</span><h2 id="collections-title">Shop by category</h2></div><a href="#catalogue" className="section-link">Browse catalogue <ArrowRight size={17}/></a></div>
        <div className="collection-grid">{collections.map(c => <button key={c.kind} className={`collection-tile kind-${c.kind}`} onClick={() => choose(c.kind === 'all' ? { type: 'all' } : { type: 'collection', value: c.kind })}>
          <img className={'collection-photo collection-photo-' + c.kind} src={'/visuals/' + c.photo + '.jpg'} alt="" loading="lazy"/>
          <span className="collection-arrow"><ArrowUpRight size={16}/></span><span className="collection-text"><b>{c.title}</b><small>{c.subtitle}</small></span>
        </button>)}</div>
      </section>
      <section className="catalogue-section" id="catalogue" aria-labelledby="catalogue-title" data-reveal>
        <div className="store-section-heading catalogue-heading"><div><span className="section-eyebrow">STORE CATALOGUE</span><h2 id="catalogue-title">{title}</h2><p>{loading ? 'Loading supplies…' : `${filtered.length} ${filtered.length === 1 ? 'listing' : 'listings'}${query.trim() ? ` for “${query.trim()}”` : ''}`}</p></div>
          <div className="catalogue-tools"><label><SlidersHorizontal size={16}/><span className="sr-only">Category</span><select value={filter.type === 'category' ? filter.value : ''} onChange={e => setFilter(e.target.value ? { type: 'category', value: e.target.value } : { type: 'all' })}><option value="">All categories</option>{categories.map(c => <option key={c} value={c}>{c}</option>)}</select></label>
          <label><span className="sr-only">Sort supplies</span><select value={sort} onChange={e => setSort(e.target.value)}><option value="featured">Featured</option><option value="name">Name A–Z</option><option value="price">Price low to high</option></select></label></div>
        </div>
        {filter.type !== 'all' && <button className="filter-reset" onClick={() => { setFilter({ type: 'all' }); setQuery(''); }}><X size={14}/> Clear {filter.type === 'saved' ? 'saved filter' : 'category'}</button>}
        {error ? <div className="catalogue-empty" role="alert"><Store size={26}/><h3>Catalogue unavailable</h3><p>{error}</p><button className="store-primary" onClick={() => setRetry(v => v + 1)}>Try again</button></div>
          : loading ? <div className="store-product-grid" aria-label="Loading catalogue">{Array.from({ length: 5 }, (_, i) => <div className="product-skeleton" key={i}/>)}</div>
          : filtered.length ? <div className="store-product-grid">{filtered.map(item => <article className="store-product" key={item.id}>
              <button className="product-open" onClick={() => setSelected(item)}><div className="product-image"><ProductImage item={item}/></div><div className="product-copy"><small>{item.category || 'Supplies'}</small><h3>{item.name}</h3><strong>{price(item.price)}</strong><span className={item.inStock ? 'availability available' : 'availability'}><i/>{item.inStock ? 'In stock' : 'Confirm availability'}</span></div></button>
              <button className={`save-product ${saved.includes(item.id) ? 'is-saved' : ''}`} aria-label={saved.includes(item.id) ? `Remove ${item.name} from saved` : `Save ${item.name}`} aria-pressed={saved.includes(item.id)} onClick={() => toggleSaved(item.id)}><Heart size={18} fill={saved.includes(item.id) ? 'currentColor' : 'none'}/></button>
            </article>)}</div>
          : <div className="catalogue-empty"><Search size={26}/><h3>{filter.type === 'saved' ? 'No saved supplies yet' : 'No matching supplies'}</h3><p>{items.length ? 'Try another search or browse all published listings.' : 'Published supplies will appear here when the store adds them.'}</p>{(query || filter.type !== 'all') && <button className="store-primary" onClick={() => { setQuery(''); setFilter({ type: 'all' }); }}>Browse all supplies <ArrowRight size={16}/></button>}</div>}
      </section>
      <section className="visit-card" id="visit" data-reveal><div className="visit-icon"><MapPin size={25}/></div><div><span className="section-eyebrow">VISIT SHAYAN</span><h2>Your local medical store</h2><p>Chagharzai Main Road, Ghazi Banda, Pakistan</p></div><a href="#top" className="section-link">Back to top <ArrowDown className="up-arrow" size={16}/></a></section>
      <p className="care-disclaimer"><ShieldCheck size={17}/> For medicine questions, consult a qualified pharmacist. This catalogue does not provide online medicine sales.</p>
    </main>
    <footer className="store-footer"><div className="store-container">© {new Date().getFullYear()} Shayan Medical Store <span>·</span> Ghazi Banda <span>·</span> <a href="/visuals/photo-credits.txt" target="_blank" rel="noreferrer">Photo credits</a></div></footer>
    {selected && <Dialog title={selected.name} onClose={() => setSelected(null)} className="product-dialog"><div className="detail-image"><ProductImage item={selected}/></div><div className="detail-copy"><span className="section-eyebrow">{selected.category || 'SUPPLIES'}</span><h2>{selected.name}</h2><strong>{price(selected.price)}</strong><p>{selected.description || 'Ask the store for more information about this supply.'}</p><dl><div><dt>Manufacturer</dt><dd>{selected.manufacturer || '—'}</dd></div><div><dt>Unit</dt><dd>{selected.unit}</dd></div><div><dt>Availability</dt><dd>{selected.inStock ? 'In stock' : 'Confirm in store'}</dd></div></dl><button className="store-primary" onClick={() => toggleSaved(selected.id)}>{saved.includes(selected.id) ? <Check size={17}/> : <Heart size={17}/>} {saved.includes(selected.id) ? 'Saved' : 'Save supply'}</button></div></Dialog>}
  </div>;
}
