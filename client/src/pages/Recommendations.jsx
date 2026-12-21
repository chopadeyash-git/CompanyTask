import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import api from '../api/axios';
import ListingCard from '../components/ListingCard';
export default function Recommendations(){
    const [items,setItems]=useState(null),[error,setError]=useState(''),[revision,setRevision]=useState(0);
    useEffect(()=>{
        const controller=new AbortController();
        api.get('/recommendations',{signal:controller.signal}).then(({data})=>{setItems(data.data);setError('');})
            .catch(()=>{if(!controller.signal.aborted)setError('Couldn’t load recommendations.');});
        return ()=>controller.abort();
    },[revision]);
    return <main className="max-w-6xl mx-auto p-6">
        <h1 className="text-3xl font-bold">Trade recommendations</h1>
        <p className="my-4 text-gray-600">Matches use your open requests, location and available inventory. Values are estimates.</p>
        <Link className="text-indigo-700" to="/wanted">Manage wanted listings</Link>
        {error&&<p role="alert">{error} <button onClick={()=>setRevision(r=>r+1)}>Retry</button></p>}
        {!items&&!error&&<p>Finding matches…</p>}
        {items?.length===0&&<p className="mt-5">No matches yet. Post a wanted listing or try another category.</p>}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-6">{items?.map(({listing,reasons})=><div key={listing._id} className="flex flex-col">
            <ListingCard listing={listing}/><ul className="mt-3 text-sm text-gray-600 list-disc pl-5">{reasons.map(reason=><li key={reason}>{reason}</li>)}</ul>
        </div>)}</div>
    </main>;
}
