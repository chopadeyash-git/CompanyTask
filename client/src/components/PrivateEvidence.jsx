import {useEffect,useState} from 'react';
import api from '../api/axios';
export default function PrivateEvidence({id}){
    const [url,setUrl]=useState(''),[error,setError]=useState(''),[open,setOpen]=useState(false);
    useEffect(()=>{
        if(!open)return;
        const controller=new AbortController();let objectUrl;
        api.get(`/media/${id}`,{responseType:'blob',signal:controller.signal})
            .then(({data})=>{if(!controller.signal.aborted){objectUrl=URL.createObjectURL(data);setUrl(objectUrl);}})
            .catch(()=>{if(!controller.signal.aborted)setError('Couldn’t load this attachment.');});
        return ()=>{controller.abort();if(objectUrl)URL.revokeObjectURL(objectUrl);};
    },[id,open]);
    return <div className="mt-2"><button type="button" className="text-indigo-700 text-sm" onClick={()=>setOpen(!open)}>{open?'Hide attachment':'View attachment'}</button>
        {open&&url&&<img src={url} className="max-h-72 max-w-full rounded-lg mt-2" alt="Private supporting document"/>}
        {open&&error&&<p role="alert">{error}</p>}
    </div>;
}
