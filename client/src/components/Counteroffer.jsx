import { useEffect, useState } from 'react';
import api from '../api/axios';

function CounterForm({ trade, onSent, close }) {
    const [items, setItems] = useState(null);
    const [selected, setSelected] = useState('');
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    useEffect(() => {
        const controller = new AbortController();
        api.get('/listings/mine/available', { signal: controller.signal })
            .then(({ data }) => setItems(data.data.filter(item => item._id !== trade.listingReceiver?._id)))
            .catch(() => { if (!controller.signal.aborted) setError('Couldn’t load your items. Close and reopen to retry.'); });
        return () => controller.abort();
    }, [trade.listingReceiver?._id]);
    async function submit(event) {
        event.preventDefault(); setBusy(true); setError('');
        try {
            await api.post(`/trades/${trade._id}/counteroffer`, { listingId: selected, message });
            onSent(); close();
        } catch (err) { setError(err.response?.data?.error || 'Couldn’t send counteroffer.'); }
        finally { setBusy(false); }
    }
    return <form onSubmit={submit} className="space-y-3 mt-3 text-sm">
        <p>Replace your side of the trade with one different item. You will receive all items currently offered by your partner. Your partner will decide whether to accept.</p>
        {!items && !error && <p>Loading inventory…</p>}
        {items?.length === 0 && <p>You need another available listing to counter this offer.</p>}
        {!!items?.length && <>
            <label className="block">Your replacement item<select required value={selected} onChange={e => setSelected(e.target.value)} className="block w-full border p-2 rounded-lg mt-1">
                <option value="">Choose an item</option>{items.map(item => <option value={item._id} key={item._id}>{item.title} — ${item.estimatedValue}</option>)}
            </select></label>
            <label className="block">Message<textarea maxLength={1000} value={message} onChange={e=>setMessage(e.target.value)} className="block w-full border rounded-lg p-2 mt-1" /></label>
            <button disabled={busy || !selected} className="bg-indigo-600 text-white rounded-lg px-4 py-2">Send counteroffer</button>
        </>}
        {error && <p role="alert" className="text-red-700">{error}</p>}
    </form>;
}
export default function Counteroffer({ trade, onSent }) {
    const [open, setOpen] = useState(false);
    return <section className="border-t px-5 py-3">
        <button className="text-indigo-700 text-sm font-semibold" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Close counteroffer' : 'Make a counteroffer'}</button>
        {open && <CounterForm trade={trade} onSent={onSent} close={() => setOpen(false)} />}
    </section>;
}
