import {useEffect,useState} from 'react';
import api from '../api/axios';
import ImageUpload from './ImageUpload';
import PrivateEvidence from './PrivateEvidence';
export default function BusinessVerification(){
    const [record,setRecord]=useState(undefined),[document,setDocument]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0);
    useEffect(()=>{
        const controller=new AbortController();
        api.get('/verification/me',{signal:controller.signal}).then(({data})=>{setRecord(data.data);setError('');})
            .catch(()=>{if(!controller.signal.aborted)setError('Couldn’t load verification status.');});
        return ()=>controller.abort();
    },[revision]);
    async function submit(event){
        event.preventDefault();setBusy(true);setError('');
        const form=new FormData(event.currentTarget);
        try{const {data}=await api.post('/verification/me',{legalName:form.get('legalName'),registrationNumber:form.get('registrationNumber'),document});setRecord(data.data);}
        catch(err){setError(err.response?.data?.error||'Couldn’t submit verification.');}
        finally{setBusy(false);}
    }
    return <details className="mt-6 border-t pt-4"><summary className="font-semibold cursor-pointer">Business verification</summary>
        <p className="text-sm text-gray-600 my-3">Submit a registration document for review by a portal administrator. Only you and administrators can access it.</p>
        {record&&<><p className="capitalize font-medium">{record.status}</p>{record.note&&<p className="my-2">{record.note}</p>}<PrivateEvidence id={record.document}/></>}
        {record===undefined&&!error&&<p>Loading status…</p>}
        {(record===null||record?.status==='rejected')&&<form className="space-y-3 my-3" onSubmit={submit}>
            <label className="block text-sm">Legal business name<input required minLength={2} maxLength={150} name="legalName" className="block w-full border rounded-lg p-2 mt-1"/></label>
            <label className="block text-sm">Registration number<input required minLength={2} maxLength={100} name="registrationNumber" className="block w-full border rounded-lg p-2 mt-1"/></label>
            <ImageUpload privateFile onUploaded={setDocument}/>{document&&<p>Document attached.</p>}
            <button disabled={busy||!document} className="bg-indigo-600 text-white rounded-lg px-4 py-2">Submit for verification</button>
        </form>}
        {error&&<p role="alert" className="text-red-700">{error}</p>}
        <button className="text-indigo-700 text-sm mt-3" onClick={()=>setRevision(r=>r+1)}>Refresh status</button>
    </details>;
}
