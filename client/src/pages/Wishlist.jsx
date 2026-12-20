import { useEffect, useState } from 'react';
import api from '../api/axios';
import ListingCard from '../components/ListingCard';
import SaveListing from '../components/SaveListing';

export default function Wishlist() {
    const [items, setItems] = useState(null);
    const [error, setError] = useState('');
    const [revision, setRevision] = useState(0);
    useEffect(() => {
        const controller = new AbortController();
        api.get('/wishlist', { signal: controller.signal }).then(({ data }) => { setItems(data.data); setError(''); })
            .catch(() => { if (!controller.signal.aborted) setError('Couldn’t load your wishlist.'); });
        return () => controller.abort();
    }, [revision]);
    return <main className="max-w-7xl mx-auto p-6">
        <h1 className="text-3xl font-bold mb-6">Wishlist</h1>
        {error && <p role="alert">{error} <button onClick={() => setRevision(r => r + 1)}>Retry</button></p>}
        {!items && !error && <p>Loading saved items…</p>}
        {items?.length === 0 && <p>Save items from their detail pages to find them here.</p>}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {items?.map(item => <div key={item._id} className="flex flex-col gap-3">
                <ListingCard listing={item} />
                <SaveListing id={item._id} saved onChange={() => setItems(current => current.filter(row => row._id !== item._id))} />
            </div>)}
        </div>
    </main>;
}
