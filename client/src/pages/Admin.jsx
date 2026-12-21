import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PrivateEvidence from '../components/PrivateEvidence';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

export default function Admin() {
    const { user } = useAuth();
    const [view, setView] = useState('reports');
    const [page, setPage] = useState(1);
    const [result, setResult] = useState(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [revision, setRevision] = useState(0);
    useEffect(() => {
        if (user.role !== 'admin') return;
        const controller = new AbortController();
        api.get(`/admin/${view}`, { params: { page }, signal: controller.signal })
            .then(({ data }) => { setResult({ ...data, view, page }); setError(''); })
            .catch(err => { if (!controller.signal.aborted) setError(err.response?.data?.error || 'Couldn’t load admin records.'); });
        return () => controller.abort();
    }, [view, page, revision, user.role]);
    async function action(collection, id, body) {
        setBusy(true); setError('');
        try { await api.put(`/admin/${collection}/${id}`, body); setRevision(r=>r+1); }
        catch (err) { setError(err.response?.data?.error || 'Couldn’t update record.'); }
        finally { setBusy(false); }
    }
    if (user.role !== 'admin') return <p className="p-8">Administrator access required.</p>;
    return <main className="max-w-5xl mx-auto p-6">
        <h1 className="text-3xl font-bold">Admin dashboard</h1>
        <div className="flex gap-6 my-6">{['reports','disputes','verifications','listings','users'].map(tab => <button key={tab}
            className="capitalize text-indigo-700" aria-pressed={view===tab} onClick={()=>{setView(tab);setPage(1);}}>{tab}</button>)}</div>
        {error && <p role="alert" className="text-red-700">{error} <button onClick={()=>setRevision(r=>r+1)}>Retry</button></p>}
        {result?.view !== view || result?.page !== page ? !error && <p>Loading records…</p> : <>
            <p className="mb-4 text-gray-500">{result.total} records</p>
            <div className="space-y-3">{result.data.map(row => <article key={row._id} className="bg-white border rounded-xl p-4 flex flex-wrap justify-between gap-4">
                {view === 'verifications' && <div className="w-full">
                    <p className="font-semibold">{row.legalName} · {row.owner?.username} · {row.status}</p><p>Registration number — {row.registrationNumber}</p>
                    <PrivateEvidence id={row.document}/>
                    {row.note&&<p className="mt-2">{row.note}</p>}
                    {row.status==='pending'&&<form className="mt-3" onSubmit={e=>{e.preventDefault();const form=new FormData(e.currentTarget);action('verifications',row._id,{status:form.get('status'),note:form.get('note')});}}>
                        <label>Decision<select name="status" className="border rounded-lg p-2 ml-3"><option value="approved">Approve</option><option value="rejected">Reject</option></select></label>
                        <label className="block mt-2">Review note<textarea required name="note" minLength={5} maxLength={1000} className="block border rounded-lg p-2 w-full mt-1"/></label>
                        <button disabled={busy} className="text-indigo-700 mt-3">Save decision</button>
                    </form>}
                </div>}
                {view === 'disputes' && <div className="w-full">
                    <p className="font-semibold">{row.author?.username} · {row.status}</p>
                    <p className="whitespace-pre-wrap break-words my-2">{row.reason}</p>
                    {row.evidence.map(id=><PrivateEvidence key={id} id={id}/>)}
                    {row.resolution?<p className="mt-3">{row.resolution}</p>:<form className="mt-3" onSubmit={e=>{e.preventDefault();action('disputes',row._id,{resolution:new FormData(e.currentTarget).get('resolution')});}}>
                        <label>Resolution<textarea name="resolution" required minLength={10} maxLength={2000} className="block w-full border p-3 rounded-lg mt-1"/></label>
                        <button disabled={busy} className="text-indigo-700 mt-2">Resolve dispute</button>
                    </form>}
                </div>}
                {view === 'users' && <>
                    <div><p className="font-semibold">{row.username}</p><p>{row.email} · {row.role} · {row.suspended ? 'Suspended' : 'Active'}</p></div>
                    {row.role === 'user' && <button disabled={busy} className="text-indigo-700" onClick={()=>action('users',row._id,{suspended:!row.suspended})}>{row.suspended ? 'Restore access' : 'Suspend access'}</button>}
                </>}
                {view === 'listings' && <>
                    <div><p className="font-semibold">{row.title}</p><p>{row.owner?.username} · {row.status} · {row.hidden ? 'Hidden' : 'Visible'}</p></div>
                    <button disabled={busy} className="text-indigo-700" onClick={()=>action('listings',row._id,{hidden:!row.hidden})}>{row.hidden ? 'Restore listing' : 'Hide listing'}</button>
                </>}
                {view === 'reports' && <>
                    <div className="min-w-0"><p className="font-semibold">{row.listing?.title || 'Deleted listing'}</p>
                        <p className="break-words whitespace-pre-wrap">{row.reason}</p><p className="text-gray-500 text-sm">Reported by {row.reporter?.username || 'Former user'} · {row.resolved ? 'Resolved' : 'Open'}</p>
                        {row.listing && !row.listing.hidden && <Link to={`/listings/${row.listing._id}`} className="text-indigo-700">View listing</Link>}
                    </div>
                    <div className="flex gap-4">{row.listing && <button disabled={busy} onClick={()=>action('listings',row.listing._id,{hidden:!row.listing.hidden})}>{row.listing.hidden ? 'Restore listing' : 'Hide listing'}</button>}
                        {!row.resolved && <button disabled={busy} className="text-indigo-700" onClick={()=>action('reports',row._id,{resolved:true})}>Resolve report</button>}</div>
                </>}
            </article>)}</div>
            {result.pages>1 && <div className="flex justify-center gap-4 mt-6"><button disabled={page===1} onClick={()=>setPage(p=>p-1)}>Previous</button><span>Page {page} of {result.pages}</span><button disabled={page>=result.pages} onClick={()=>setPage(p=>p+1)}>Next</button></div>}
        </>}
    </main>;
}
