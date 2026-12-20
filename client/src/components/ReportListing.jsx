import { useState } from 'react';
import api from '../api/axios';
export default function ReportListing({ id }) {
    const [open, setOpen] = useState(false);
    const [reason, setReason] = useState('');
    const [sent, setSent] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    async function send(event) {
        event.preventDefault(); setBusy(true); setError('');
        try { await api.post(`/listings/${id}/report`, { reason }); setSent(true); }
        catch (err) { setError(err.response?.data?.error || 'Couldn’t submit report.'); }
        finally { setBusy(false); }
    }
    if (sent) return <p role="status" className="text-sm text-gray-600 mt-4">Your report was sent to the administrators.</p>;
    return <div className="mt-5 text-sm">
        <button className="text-gray-600 underline" aria-expanded={open} onClick={()=>setOpen(!open)}>{open ? 'Close report' : 'Report listing'}</button>
        {open && <form onSubmit={send} className="mt-2">
            <label>Reason<textarea required minLength={5} maxLength={500} value={reason} onChange={e=>setReason(e.target.value)} className="block w-full border rounded-lg p-2 my-2" /></label>
            <button disabled={busy} className="text-indigo-700">Submit report</button>
            {error && <p role="alert" className="text-red-700">{error}</p>}
        </form>}
    </div>;
}
