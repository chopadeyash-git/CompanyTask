import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../api/axios';
import ListingCard from '../components/ListingCard';

export default function Marketplace() {
    const [params, setParams] = useSearchParams();
    const [result, setResult] = useState(null);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);
    const [revision, setRevision] = useState(0);
    const query = params.toString();
    useEffect(() => {
        const controller = new AbortController();
        const timer = setTimeout(async () => {
            setLoading(true);
            setError('');
            try {
                const { data } = await api.get('/listings', { params: new URLSearchParams(query), signal: controller.signal });
                setResult(data);
            } catch (err) {
                if (!controller.signal.aborted) setError(err.response?.data?.error || 'Couldn’t load the marketplace.');
            } finally { if (!controller.signal.aborted) setLoading(false); }
        }, 250);
        return () => { clearTimeout(timer); controller.abort(); };
    }, [query, revision]);
    function change(key, value) {
        const next = new URLSearchParams(params);
        if (value) next.set(key, value);
        else next.delete(key);
        if (key !== 'page') next.delete('page');
        setParams(next, { replace: key !== 'page' });
    }
    const control = 'block w-full border rounded-lg p-2.5 mt-1 bg-white';
    return (
        <main className="max-w-7xl mx-auto p-4 sm:p-8">
            <h1 className="text-3xl font-bold mb-6">Marketplace</h1>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-white border rounded-xl p-4 mb-6">
                {[['search','Search inventory','text'], ['location','City or region','text'], ['minValue','Minimum value','number'], ['maxValue','Maximum value','number']].map(([key,label,type]) => (
                    <label key={key} className="text-sm">{label}<input type={type} min={type === 'number' ? 0 : undefined} step={type === 'number' ? 'any' : undefined}
                        maxLength={100} className={control} value={params.get(key) || ''} onChange={e => change(key,e.target.value)} /></label>
                ))}
                <label className="text-sm">Category<select className={control} value={params.get('category') || ''} onChange={e => change('category',e.target.value)}>
                    <option value="">All categories</option>{['Electronics','Furniture','Clothing','Services','Vehicles','Other'].map(v => <option key={v}>{v}</option>)}
                </select></label>
                <label className="text-sm">Condition<select className={control} value={params.get('condition') || ''} onChange={e => change('condition',e.target.value)}>
                    <option value="">All conditions</option>{['New','Like New','Good','Fair','Poor'].map(v => <option key={v}>{v}</option>)}
                </select></label>
                <label className="text-sm">Sort by<select className={control} value={params.get('sort') || 'newest'} onChange={e => change('sort',e.target.value)}>
                    <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
                    <option value="valueAsc">Lowest value</option><option value="valueDesc">Highest value</option>
                </select></label>
                <button onClick={() => setParams({})} className="text-indigo-700 self-end py-3">Clear filters</button>
            </div>
            {error && <p role="alert" className="text-red-700">{error} <button onClick={() => setRevision(r=>r+1)}>Retry</button></p>}
            {loading ? <p role="status">Loading listings…</p> : !error && result && <>
                <p className="mb-4 text-gray-600">{result.total} matching items</p>
                {!result.data.length && <p>No listings match your filters.</p>}
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                    {result.data.map(item => <ListingCard key={item._id} listing={item} />)}
                </div>
                {result.totalPages > 1 && <nav aria-label="Marketplace pages" className="flex justify-center items-center gap-5 mt-8">
                    <button disabled={result.currentPage <= 1} onClick={() => change('page', String(result.currentPage-1))}>Previous</button>
                    <span>Page {result.currentPage} of {result.totalPages}</span>
                    <button disabled={result.currentPage >= result.totalPages} onClick={() => change('page', String(result.currentPage+1))}>Next</button>
                </nav>}
                {result.currentPage > result.totalPages && result.currentPage > 1 && <button onClick={() => change('page','1')}>Return to first page</button>}
            </>}
        </main>
    );
}
