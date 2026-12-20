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
    const [offer, setOffer] = useState(null);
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
        }).catch(() => {
            if (!controller.signal.aborted) setError('Unable to load the listings. Please try again.');
        });
        return () => controller.abort();
    }, [receiverListingId, user.id]);

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (!offer || sending) return;
        setSending(true);
        setError('');
        try {
            await api.post('/trades', {
                listingReceiverId: requested._id,
                listingInitiatorId: offer._id,
                message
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
                    <fieldset className="border-t pt-4">
                        <legend className="float-left w-full font-semibold">Choose your offer</legend>
                        {inventory.length === 0 ? (
                            <p className="clear-both pt-2 text-gray-600">You have no available items. <Link className="text-indigo-700 underline" to="/create-listing">List an item</Link></p>
                        ) : (
                            <>
                                <p className="clear-both text-sm text-gray-500">Closest estimated values first</p>
                                <div className="mt-3 grid gap-3 sm:grid-cols-2 max-h-80 overflow-auto p-1">
                                    {inventory.map(item => (
                                        <label key={item._id} className="flex gap-3 items-center border rounded-xl p-3 cursor-pointer has-[:checked]:border-indigo-600 has-[:checked]:bg-indigo-50">
                                            <input type="radio" name="offer" checked={offer?._id === item._id}
                                                onChange={() => setOffer(item)} className="accent-indigo-600" />
                                            <span className="font-medium min-w-0 break-words">{item.title}
                                                <span className="block text-sm text-gray-600">${item.estimatedValue.toLocaleString('en-US')} · {item.condition}</span>
                                            </span>
                                        </label>
                                    ))}
                                </div>
                                <div aria-live="polite" className="mt-2"><ValueComparison give={offer} receive={requested} /></div>
                            </>
                        )}
                    </fieldset>
                    {inventory.length > 0 && (
                        <>
                            <label className="block text-sm font-medium">Message (optional)
                                <textarea className="mt-2 block w-full p-3 border rounded-xl" rows={3} maxLength={1000}
                                    value={message} onChange={e => setMessage(e.target.value)} />
                            </label>
                            <button disabled={!offer || sending} className="w-full py-3 rounded-xl font-semibold text-white bg-indigo-600 hover:bg-indigo-700">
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
