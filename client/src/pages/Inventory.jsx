import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';

export default function Inventory() {
    const [items, setItems] = useState(null);
    const [status, setStatus] = useState('');
    const [search, setSearch] = useState('');
    const [error, setError] = useState('');
    const [removing, setRemoving] = useState(null);
    const [busy, setBusy] = useState(false);
    const [revision, setRevision] = useState(0);
    useEffect(() => {
        const controller = new AbortController();
        api.get('/listings/mine', { signal: controller.signal })
            .then(({ data }) => { setItems(data.data); setError(''); })
            .catch(() => { if (!controller.signal.aborted) setError('Couldn’t load your inventory.'); });
        return () => controller.abort();
    }, [revision]);

    async function remove() {
        setBusy(true);
        try {
            await api.delete(`/listings/${removing}`);
            setItems(current => current.filter(item => item._id !== removing));
            setRemoving(null);
            setError('');
        } catch (err) {
            setError(err.response?.data?.error || 'Couldn’t delete this listing.');
        } finally { setBusy(false); }
    }
    const visible = items?.filter(item => (!status || item.status === status) &&
        item.title.toLowerCase().includes(search.toLowerCase().trim())) || [];
    return (
        <main className="max-w-5xl mx-auto px-4 py-10">
            <div className="flex justify-between items-center gap-4">
                <h1 className="text-3xl font-bold">My inventory</h1>
                <Link to="/create-listing" className="bg-indigo-600 text-white rounded-lg px-4 py-2">List an item</Link>
            </div>
            <div className="grid grid-cols-3 gap-3 my-6">
                {['available', 'pending', 'traded'].map(key => (
                    <button key={key} aria-pressed={status === key} onClick={() => setStatus(status === key ? '' : key)}
                        className="border rounded-xl p-4 bg-white text-left">
                        <strong className="text-2xl block">{items?.filter(item => item.status === key).length ?? '—'}</strong>
                        <span className="capitalize">{key === 'pending' ? 'Reserved' : key}</span>
                    </button>
                ))}
            </div>
            <input aria-label="Search inventory" placeholder="Search your items" value={search}
                onChange={e => setSearch(e.target.value)} className="border rounded-lg p-3 w-full mb-5" />
            {error && <p role="alert" className="text-red-700">{error} <button onClick={() => setRevision(r => r + 1)}>Retry</button></p>}
            {!items && !error && <p>Loading inventory…</p>}
            {items && !visible.length && <p className="py-8 text-gray-600">No items match this view.</p>}
            <div className="space-y-3">
                {visible.map(item => (
                    <article key={item._id} className="bg-white border rounded-xl p-4 flex flex-wrap justify-between gap-4">
                        <div>
                            <Link to={`/listings/${item._id}`} className="font-semibold text-indigo-700">{item.title}</Link>
                            <p className="text-sm text-gray-600">${item.estimatedValue.toLocaleString()} · {item.status === 'pending' ? 'Reserved' : item.status}</p>
                        </div>
                        {item.status === 'available' && (
                            <div className="flex items-center gap-4">
                                {removing === item._id ? (
                                    <>
                                        <span>Delete this listing?</span>
                                        <button disabled={busy} onClick={remove} className="text-red-700">Confirm delete</button>
                                        <button disabled={busy} onClick={() => setRemoving(null)}>Keep</button>
                                    </>
                                ) : (
                                    <>
                                        <Link to={`/edit-listing/${item._id}`}>Edit</Link>
                                        <button onClick={() => setRemoving(item._id)} className="text-red-700">Delete</button>
                                    </>
                                )}
                            </div>
                        )}
                    </article>
                ))}
            </div>
        </main>
    );
}
