import {useEffect,useState} from 'react';
import api from '../api/axios';
export default function Analytics(){
    const [data,setData]=useState(null),[error,setError]=useState(''),[revision,setRevision]=useState(0),[exporting,setExporting]=useState(false);
    useEffect(()=>{
        const controller=new AbortController();
        api.get('/analytics',{signal:controller.signal}).then(({data})=>{setData(data.data);setError('');})
            .catch(()=>{if(!controller.signal.aborted)setError('Couldn’t load analytics.');});
        return ()=>controller.abort();
    },[revision]);
    async function download(){
        setExporting(true);setError('');
        try{
            const response=await api.get('/analytics/export',{responseType:'blob'});
            const url=URL.createObjectURL(response.data),link=document.createElement('a');
            link.href=url;link.download='trade-history.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
        }catch{setError('Couldn’t export trades.');}finally{setExporting(false);}
    }
    return <main className="max-w-5xl mx-auto p-6">
        <div className="flex justify-between flex-wrap gap-3"><h1 className="text-3xl font-bold">Business analytics</h1>
            <button disabled={exporting} onClick={download} className="bg-indigo-600 text-white rounded-lg px-4 py-2">{exporting?'Exporting…':'Export trades as CSV'}</button></div>
        <p className="text-sm text-gray-500 my-4">Values reflect listing estimates in completed trades. Removed historical listings may have no value recorded.</p>
        {error&&<p role="alert">{error} <button onClick={()=>setRevision(r=>r+1)}>Retry</button></p>}
        {!data&&!error&&<p>Loading analytics…</p>}
        {data&&<>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 my-6">
                {[['Total trades',data.total],['Completed',data.completed],['Estimated value given',`$${data.givenValue.toLocaleString()}`],['Estimated value received',`$${data.receivedValue.toLocaleString()}`]].map(([label,value])=><div key={label} className="bg-white border rounded-xl p-4"><strong className="text-2xl">{value}</strong><p className="text-sm text-gray-600">{label}</p></div>)}
            </div>
            <div className="grid sm:grid-cols-2 gap-6">
                <section className="bg-white border rounded-xl p-5"><h2 className="font-bold mb-4">Trade status</h2>
                    {Object.entries(data.statuses).map(([key,count])=><div key={key} className="mb-3"><p className="capitalize text-sm">{key} · {count}</p><div className="bg-indigo-100 rounded h-3 mt-1"><div className="bg-indigo-600 rounded h-3" style={{width:`${100*count/Math.max(1,data.total)}%`}}/></div></div>)}
                    {!data.total&&<p>No trades yet.</p>}
                </section>
                <section className="bg-white border rounded-xl p-5"><h2 className="font-bold mb-4">Inventory</h2>
                    {['available','pending','traded'].map(key=><p key={key} className="flex justify-between py-2 capitalize"><span>{key==='pending'?'Reserved':key}</span><strong>{data.inventory[key]||0}</strong></p>)}
                </section>
            </div>
            <section className="bg-white border rounded-xl p-5 mt-6"><h2 className="font-bold mb-4">Completed trades by month</h2>
                {!data.completed?<p>No completed trades yet.</p>:<table className="w-full text-left"><thead><tr><th>Month</th><th>Completed exchanges</th></tr></thead><tbody>
                    {Object.entries(data.months).sort((a,b)=>b[0].localeCompare(a[0])).map(([month,count])=><tr key={month}><td className="py-2">{month}</td><td>{count}</td></tr>)}
                </tbody></table>}
            </section>
        </>}
    </main>;
}
