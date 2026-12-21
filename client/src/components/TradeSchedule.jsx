import {useState} from 'react';
import api from '../api/axios';
export default function TradeSchedule({trade,userId,onRefresh}){
    const [open,setOpen]=useState(false),[error,setError]=useState(''),[busy,setBusy]=useState(false);
    const schedule=trade.schedule;
    async function send(path,body){
        setBusy(true);setError('');
        try{await api.put(`/trades/${trade._id}/schedule${path}`,body);onRefresh();setOpen(false);}
        catch(err){setError(err.response?.data?.error||'Couldn’t save schedule.');}
        finally{setBusy(false);}
    }
    if(trade.status!=='accepted'&&!schedule)return null;
    return <section className="px-5 py-4 border-t text-sm">
        <h3 className="font-semibold">Pickup and delivery</h3>
        {schedule?.at&&<div className="my-2">
            <p>{schedule.method==='pickup'?'Pickup':'Delivery'} · {new Date(schedule.at).toLocaleString()} · {schedule.confirmed?'Confirmed':'Awaiting partner confirmation'}</p>
            <p className="break-words">{schedule.address}</p><p>{schedule.notes}</p>
            {trade.status==='accepted'&&!schedule.confirmed&&schedule.proposedBy!==userId&&<button disabled={busy} className="text-indigo-700 mt-2" onClick={()=>send('/confirm',{revision:schedule.revision})}>Confirm schedule</button>}
        </div>}
        {trade.status==='accepted'&&<button className="text-indigo-700" onClick={()=>setOpen(!open)}>{open?'Close schedule form':schedule?.at?'Suggest a different schedule':'Arrange pickup or delivery'}</button>}
        {open&&<form className="space-y-3 mt-3" onSubmit={e=>{
            e.preventDefault();const form=new FormData(e.currentTarget);
            send('',{at:new Date(form.get('at')).toISOString(),method:form.get('method'),address:form.get('address'),notes:form.get('notes')});
        }}>
            <label className="block">Date and time (your local time)<input required name="at" type="datetime-local" className="block border p-2 rounded-lg mt-1"/></label>
            <label className="block">Method<select name="method" className="border p-2 rounded-lg ml-3"><option value="pickup">Pickup</option><option value="delivery">Delivery</option></select></label>
            <label className="block">Address<input required minLength={5} maxLength={300} name="address" className="block border p-2 rounded-lg w-full mt-1"/></label>
            <label className="block">Instructions<textarea maxLength={500} name="notes" className="block border p-2 rounded-lg w-full mt-1"/></label>
            <button disabled={busy} className="bg-indigo-600 text-white rounded-lg px-4 py-2">Propose schedule</button>
        </form>}
        {error&&<p role="alert" className="text-red-700 mt-2">{error}</p>}
    </section>;
}
