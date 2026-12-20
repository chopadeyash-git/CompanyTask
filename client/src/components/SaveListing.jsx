import { useState } from 'react';
import api from '../api/axios';

export default function SaveListing({ id, saved, onChange }) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    async function toggle() {
        setBusy(true);
        setError('');
        try {
            if (saved) await api.delete(`/wishlist/${id}`);
            else await api.put(`/wishlist/${id}`);
            onChange(id, !saved);
        } catch (err) { setError(err.response?.data?.error || 'Couldn’t update saved items.'); }
        finally { setBusy(false); }
    }
    return <div><button disabled={busy} aria-pressed={saved} onClick={toggle} className="text-indigo-700 text-sm font-semibold">
        {saved ? 'Remove from wishlist' : 'Save to wishlist'}
    </button>{error && <p role="alert" className="text-red-700 text-xs">{error}</p>}</div>;
}
