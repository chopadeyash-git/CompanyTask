import { useState, useEffect } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { TradeItem, ValueComparison } from '../components/TradeItem';

const ProposeTrade = () => {
    const { receiverListingId } = useParams();
    const [requested, setRequested] = useState(null);
    const [inventory, setInventory] = useState([]);
    const [offers, setOffers] = useState([]);
    const [partnerItems, setPartnerItems] = useState([]);
    const [requestedIds, setRequestedIds] = useState([receiverListingId]);
    const [deadline, setDeadline] = useState('');
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const [sending, setSending] = useState(false);
    const { user } = useAuth();
    const navigate = useNavigate();

    useEffect(() => {
        const controller = new AbortController();
        const options = { signal: controller.signal };
        Promise.all([
            api.get(`/listings/${receiverListingId}`, options),
            api.get('/listings/mine/available', options)
        ]).then(([listing, items]) => {
            const target = listing.data.data;
            if (target.status !== 'available' || target.owner?._id === user.id) {
                setError('You can only request available items from another business.');
                return;
            }
            const gap = item => Math.abs(item.estimatedValue - target.estimatedValue);
            setInventory(items.data.data.sort((a, b) => gap(a) - gap(b)));
            setRequested(target);
            api.get(`/businesses/${target.owner._id}`, options).then(({ data }) => setPartnerItems(data.listings))
                .catch(() => {});
        }).catch(() => {
            if (!controller.signal.aborted) setError('Unable to load the listings. Please try again.');
        });
        return () => controller.abort();
    }, [receiverListingId, user.id]);

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (!offers.length || sending) return;
        setSending(true);
        setError('');
        try {
            await api.post('/trades', {
                receiverItems: requestedIds,
                initiatorItems: offers.map(item => item._id),
                message,
                ...(deadline ? { expiresAt: new Date(deadline).toISOString() } : {})
            });
            navigate('/trade-history?view=sent');
        } catch (err) {
            setError(err.response?.data?.error || 'Failed to propose trade');
            setSending(false);
        }
    };

    return (
        <main className="max-w-2xl mx-auto px-4 py-8">
            <Link className="flex items-center gap-2 text-sm text-indigo-700" to={`/listings/${receiverListingId}`}>
                <ArrowLeft size={16} /> Back to listing
            </Link>
            <h1 className="text-3xl font-bold my-6">Propose a trade</h1>
            {error && <p role="alert" className="text-red-700 mb-4">{error}</p>}
            {!requested && !error && <p role="status">Loading inventory…</p>}
            {requested && (
                <form onSubmit={handleSubmit} className="space-y-6 bg-white border rounded-2xl p-5 sm:p-8">
                    <TradeItem item={requested} label={`You request from ${requested.owner?.username}`} />
                    {partnerItems.length > 1 && <fieldset className="space-y-2"><legend className="font-semibold">Also request from this business</legend>
                        {partnerItems.filter(item => item._id !== receiverListingId).map(item => <label key={item._id} className="flex gap-2">
                            <input type="checkbox" checked={requestedIds.includes(item._id)} onChange={e => setRequestedIds(ids => e.target.checked ? [...ids,item._id] : ids.filter(id=>id!==item._id))} />
                            {item.title} · ${item.estimatedValue}
                        </label>)}
                    </fieldset>}
                    <fieldset className="border-t pt-4">
                        <legend className="float-left w-full font-semibold">Choose your offer</legend>
                        {inventory.length === 0 ? (
                            <p className="clear-both pt-2 text-gray-600">You have no available items. <Link className="text-indigo-700 underline" to="/create-listing">List an item</Link></p>
                        ) : (
                            <>
                                <p className="clear-both text-sm text-gray-500">Select up to 10 items on each side. Closest estimated values first</p>
                                <div className="mt-3 grid gap-3 sm:grid-cols-2 max-h-80 overflow-auto p-1">
                                    {inventory.map(item => (
                                        <label key={item._id} className="flex gap-3 items-center border rounded-xl p-3 cursor-pointer has-[:checked]:border-indigo-600 has-[:checked]:bg-indigo-50">
                                            <input type="checkbox" name="offer" checked={offers.some(row => row._id === item._id)}
                                                onChange={e => setOffers(rows => e.target.checked ? [...rows,item] : rows.filter(row => row._id !== item._id))} className="accent-indigo-600" />
                                            <span className="font-medium min-w-0 break-words">{item.title}
                                                <span className="block text-sm text-gray-600">${item.estimatedValue.toLocaleString('en-US')} · {item.condition}</span>
                                            </span>
                                        </label>
                                    ))}
                                </div>
                                <div aria-live="polite" className="mt-2"><ValueComparison give={{ estimatedValue: offers.reduce((sum,item)=>sum+item.estimatedValue,0) }} receive={{ estimatedValue: requested.estimatedValue + partnerItems.filter(item=>item._id!==requested._id && requestedIds.includes(item._id)).reduce((sum,item)=>sum+item.estimatedValue,0) }} /></div>
                            </>
                        )}
                    </fieldset>
                    {inventory.length > 0 && (
                        <>
                            <label className="block text-sm font-medium">Message (optional)
                                <textarea className="mt-2 block w-full p-3 border rounded-xl" rows={3} maxLength={1000}
                                    value={message} onChange={e => setMessage(e.target.value)} />
                            </label>
                            <label className="block text-sm">Offer deadline (optional, your local time)
                                <input type="datetime-local" value={deadline} onChange={e=>setDeadline(e.target.value)} className="block border p-3 rounded-lg mt-1" />
                            </label>
                            <button disabled={!offers.length || sending} className="w-full py-3 rounded-xl font-semibold text-white bg-indigo-600 hover:bg-indigo-700">
                                {sending ? 'Sending…' : 'Send proposal'}
                            </button>
                        </>
                    )}
                </form>
            )}
        </main>
    );
};

export default ProposeTrade;
