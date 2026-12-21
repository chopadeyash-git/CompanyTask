import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Inbox, RefreshCw, Search } from 'lucide-react';
import api from '../api/axios';
import { subscribeToTrades } from '../api/tradeEvents';
import { useAuth } from '../context/AuthContext';
import TradeCard from '../components/TradeCard';

const statuses = ['pending', 'accepted', 'completed', 'rejected', 'cancelled', 'expired'];
const views = ['all', 'received', 'sent'];

export default function TradeHistory() {
    const { user } = useAuth();
    const [params, setParams] = useSearchParams();
    const [trades, setTrades] = useState(null);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState(null);
    const [busy, setBusy] = useState(false);
    const [revision, setRevision] = useState(0);
    const [live, setLive] = useState(null);
    useEffect(() => subscribeToTrades(() => setRevision(value => value + 1), setLive), []);
    const view = views.includes(params.get('view')) ? params.get('view') : 'all';
    const status = statuses.includes(params.get('status')) ? params.get('status') : '';
    const search = params.get('q') || '';

    useEffect(() => {
        const controller = new AbortController();
        api.get('/trades', { signal: controller.signal })
            .then(({ data }) => setTrades(data.data))
            .catch(() => {
                if (!controller.signal.aborted) setError('Unable to load trades. Try refreshing the inbox.');
            })
            .finally(() => { if (!controller.signal.aborted) setBusy(false); });
        return () => controller.abort();
    }, [revision]);

    function refresh() {
        setBusy(true);
        setError('');
        setRevision(value => value + 1);
    }

    async function handleAction(id, status) {
        setBusy(true);
        setNotice(null);
        setError('');
        try {
            const { data } = await api.put(`/trades/${id}`, { status });
            const result = data.data.status;
            setNotice({
                status: result,
                message: result !== status ? 'Receipt confirmed. Waiting for your partner.' : `Trade ${result}.`
            });
            refresh();
        } catch (err) {
            setError(err.response?.data?.error || 'Couldn’t update this trade. Refresh and try again.');
            setBusy(false);
        }
    }

    function recordMessage(message) {
        setTrades(current => current.map(trade =>
            trade._id === message.trade && (!trade.lastMessage || trade.lastMessage._id < message._id)
                ? { ...trade, lastMessage: message } : trade));
    }

    function recordReview(review) {
        setTrades(current => current.map(trade =>
            trade._id === review.trade ? { ...trade, myReview: review } : trade));
        refresh();
    }

    function filter(key, value) {
        const next = new URLSearchParams(params);
        if (value) next.set(key, value);
        else next.delete(key);
        setParams(next, { replace: true });
        setNotice(null);
    }

    const groups = {
        all: trades || [],
        received: trades?.filter(trade => trade.receiver?._id === user.id) || [],
        sent: trades?.filter(trade => trade.initiator?._id === user.id) || []
    };
    const query = search.toLowerCase().trim();
    const results = groups[view].filter(trade => {
        const partner = trade.receiver?._id === user.id ? trade.initiator : trade.receiver;
        const fields = [partner?.username, trade.listingInitiator?.title, trade.listingReceiver?.title, trade.message, trade.lastMessage?.text];
        return (!params.get('trade') || params.get('trade') === trade._id) && (!status || trade.status === status) && (!query || fields.some(field => field?.toLowerCase().includes(query)));
    });

    return (
        <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
            <div className="flex gap-3 justify-between items-center">
                <h1 className="text-3xl font-bold tracking-tight">Trade inbox</h1>
                <button className="inline-flex items-center gap-2 text-sm font-medium text-indigo-700" onClick={refresh} disabled={busy}>
                    <RefreshCw size={16} className={busy ? 'animate-spin' : ''} /> Refresh
                </button>
            </div>
            {live === false && <p role="status" className="mt-2 text-sm text-amber-800">Live updates paused. Refresh to check for new messages.</p>}
            {params.get('trade') && <button className="text-indigo-700 mt-3" onClick={() => setParams({})}>Show all trades</button>}
            <div className="flex gap-5 sm:gap-8 mt-5 border-b">
                {views.map(key => (
                    <button key={key} aria-pressed={key === view} onClick={() => filter('view', key)}
                        className={`capitalize text-sm font-semibold py-3 border-b-2 ${key === view ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-gray-500'}`}>
                        {key} {trades && <span className="text-xs bg-gray-100 rounded-md px-1.5 py-0.5">{groups[key].length}</span>}
                    </button>
                ))}
            </div>
            <div className="flex flex-col sm:flex-row gap-3 my-5">
                <label className="flex flex-1 items-center gap-2 bg-white border rounded-xl px-4">
                    <Search size={18} className="text-gray-400" />
                    <input type="search" aria-label="Search trades" placeholder="Search items, partners or messages"
                        className="text-sm w-full py-3" value={search} onChange={e => filter('q', e.target.value)} />
                </label>
                <select aria-label="Trade status" className="bg-white rounded-xl text-sm py-3 px-4 border sm:w-44"
                    value={status} onChange={e => filter('status', e.target.value)}>
                    <option value="">All statuses</option>
                    {statuses.map(key => <option key={key} value={key}>{key[0].toUpperCase() + key.slice(1)}</option>)}
                </select>
            </div>
            {error && <p role="alert" className="text-red-700 mb-4">{error}</p>}
            {notice && (
                <div role="status" className="flex flex-wrap gap-2 text-emerald-800 mb-4">
                    <p>{notice.message}</p>
                    {status && status !== notice.status && (
                        <button className="font-semibold underline" onClick={() => filter('status', notice.status)}>
                            View {notice.status} trades
                        </button>
                    )}
                </div>
            )}
            {!trades && !error && <p role="status">Loading trades…</p>}
            {trades && !results.length && (
                <div className="bg-white rounded-2xl border p-12 text-center">
                    <Inbox className="mx-auto text-gray-400 mb-4" size={36} />
                    <h2 className="text-lg font-semibold mb-3">{trades.length ? 'No matching trades' : 'No trades yet'}</h2>
                    {trades.length ? (
                        <button className="text-indigo-700" onClick={() => setParams({})}>Clear all filters</button>
                    ) : <Link className="text-indigo-700" to="/marketplace">Browse the marketplace</Link>}
                </div>
            )}
            <div className="space-y-5">
                {results.map(trade => (
                    <TradeCard key={trade._id} trade={trade} userId={user.id} onAction={handleAction} busy={busy}
                        onMessage={recordMessage} onReviewed={recordReview} onRefresh={refresh} />
                ))}
            </div>
        </main>
    );
}
