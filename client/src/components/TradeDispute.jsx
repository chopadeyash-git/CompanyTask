import {useEffect,useState} from 'react';
import api from '../api/axios';
import ImageUpload from './ImageUpload';
import PrivateEvidence from './PrivateEvidence';
export default function TradeDispute({trade}){
    const [open,setOpen]=useState(false),[dispute,setDispute]=useState(undefined),[error,setError]=useState('');
    const [evidence,setEvidence]=useState([]),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0);
    useEffect(()=>{
        if(!open)return;
        const controller=new AbortController();
        api.get(`/trades/${trade._id}/dispute`,{signal:controller.signal}).then(({data})=>{setDispute(data.data);setError('');})
            .catch(()=>{if(!controller.signal.aborted)setError('Couldn’t load dispute.');});
        return ()=>controller.abort();
    },[open,trade._id,revision]);
    if(!['accepted','completed'].includes(trade.status))return null;
    async function submit(event){
        event.preventDefault();setBusy(true);setError('');
        try{const {data}=await api.post(`/trades/${trade._id}/dispute`,{reason:new FormData(event.currentTarget).get('reason'),evidence});setDispute(data.data);}
        catch(err){setError(err.response?.data?.error||'Couldn’t submit dispute.');}
        finally{setBusy(false);}
    }
    return <section className="border-t px-5 py-3 text-sm">
        <button className="text-indigo-700" onClick={()=>setOpen(!open)}>{open?'Close dispute panel':'Report or track a trade issue'}</button>
        {open&&<div className="mt-3">
            {error&&<p role="alert" className="text-red-700">{error} <button onClick={()=>setRevision(r=>r+1)}>Refresh</button></p>}
            {dispute===undefined&&!error&&<p>Loading dispute…</p>}
            {dispute?<><p className="font-semibold capitalize">Dispute {dispute.status}</p><p className="whitespace-pre-wrap break-words my-2">{dispute.reason}</p>
                {dispute.evidence.map(id=><PrivateEvidence key={id} id={id}/>)}
                {dispute.resolution&&<p className="mt-3 whitespace-pre-wrap break-words">Administrator response — {dispute.resolution}</p>}
                <button onClick={()=>setRevision(r=>r+1)} className="mt-2 text-indigo-700">Refresh status</button>
            </>:dispute===null&&<form onSubmit={submit}>
                <label>Describe the problem<textarea name="reason" required minLength={10} maxLength={2000} rows={3} className="block w-full border rounded-lg p-3 mt-2"/></label>
                <p className="text-gray-500 mt-2">Your partner and administrators can see this case and its evidence.</p>
                {evidence.length<3&&<ImageUpload privateFile onUploaded={id=>setEvidence(ids=>[...ids,id])}/>}
                <p>{evidence.length} of 3 attachments added</p>
                <button disabled={busy} className="mt-3 bg-indigo-600 text-white px-4 py-2 rounded-lg">Open dispute</button>
            </form>}
        </div>}
    </section>;
}
