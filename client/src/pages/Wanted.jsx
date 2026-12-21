import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
export default function Wanted() {
    const {user}=useAuth();
    const [items,setItems]=useState(null),[inventory,setInventory]=useState([]),[mine,setMine]=useState(false);
    const [draft,setDraft]=useState({title:'',description:'',category:'Other',location:''});
    const [error,setError]=useState(''),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0);
    useEffect(()=>{
        const controller=new AbortController();
        Promise.all([api.get('/wanted',{params:{mine},signal:controller.signal}),api.get('/listings/mine/available',{signal:controller.signal})])
            .then(([requests,stock])=>{setItems(requests.data.data);setInventory(stock.data.data);})
            .catch(()=>{if(!controller.signal.aborted)setError('Couldn’t load requests.');});
        return ()=>controller.abort();
    },[mine,revision]);
    async function act(path,body,method='post') {
        setBusy(true);setError('');
        try {await api[method](path,body);setRevision(r=>r+1);return true;}
        catch(err){setError(err.response?.data?.error || 'Couldn’t save request.');}
        finally {setBusy(false);}
    }
    return <main className="max-w-4xl mx-auto p-6">
        <h1 className="text-3xl font-bold">Wanted listings</h1><p className="text-gray-600 mt-2">Tell businesses what you need and review items they can offer.</p>
        <details className="my-5 border rounded-xl bg-white p-4"><summary className="font-semibold cursor-pointer">Post a request</summary>
            <form className="space-y-3 mt-3" onSubmit={async e=>{e.preventDefault();if(await act('/wanted',draft))setDraft({...draft,title:'',description:''});}}>
                {['title','description','location'].map(key=><label className="block capitalize text-sm" key={key}>{key}<input required={key==='title'} maxLength={key==='description'?1000:100} value={draft[key]}
                    onChange={e=>setDraft({...draft,[key]:e.target.value})} className="block border rounded-lg p-2 w-full" /></label>)}
                <label className="block">Category<select value={draft.category} onChange={e=>setDraft({...draft,category:e.target.value})} className="border rounded-lg p-2 ml-3">
                    {['Electronics','Furniture','Clothing','Services','Vehicles','Other'].map(c=><option key={c}>{c}</option>)}</select></label>
                <button disabled={busy} className="bg-indigo-600 text-white rounded-lg px-4 py-2">Post request</button>
            </form>
        </details>
        <button className="text-indigo-700 mb-4" aria-pressed={mine} onClick={()=>setMine(!mine)}>{mine?'Show all open requests':'Show my requests'}</button>
        {error&&<p role="alert" className="text-red-700">{error}<button onClick={()=>setRevision(r=>r+1)}>Retry</button></p>}
        {!items&&!error&&<p>Loading requests…</p>}{items?.length===0&&<p>No requests in this view.</p>}
        <div className="space-y-4">{items?.map(item=><article key={item._id} className="bg-white border rounded-xl p-5">
            <h2 className="text-xl font-semibold">{item.title}</h2><p className="text-sm text-gray-500">{item.owner?.username} · {item.category} · {item.location} · {item.status}</p>
            <p className="my-3 whitespace-pre-wrap break-words">{item.description}</p>
            {item.owner?._id===user.id ? <>
                {item.responses.map(row=><p key={row._id}>{row.listing&&!row.listing.hidden?<Link className="text-indigo-700" to={`/listings/${row.listing._id}`}>View offered item — {row.listing.title} ({row.listing.status})</Link>:'Offered listing is unavailable'}</p>)}
                {item.status==='open'&&<button disabled={busy} className="text-indigo-700 mt-3" onClick={()=>act(`/wanted/${item._id}/close`,{},'put')}>Close request</button>}
            </>:item.responses.length?<p className="text-emerald-700">You offered an item. The requester can propose a trade.</p>:<form className="flex gap-3" onSubmit={e=>{e.preventDefault();act(`/wanted/${item._id}/respond`,{listingId:new FormData(e.currentTarget).get('listing')});}}>
                <select name="listing" required className="min-w-0 border rounded-lg p-2"><option value="">Choose your item</option>{inventory.map(i=><option key={i._id} value={i._id}>{i.title}</option>)}</select>
                <button disabled={busy||!inventory.length} className="text-indigo-700">Offer item</button>
            </form>}
        </article>)}</div>
    </main>;
}
