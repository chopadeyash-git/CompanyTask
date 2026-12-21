import { useState } from 'react';
import TradeChat from './TradeChat';
import TradeDispute from './TradeDispute';
import TradeSchedule from './TradeSchedule';
import Counteroffer from './Counteroffer';
import TradeReview from './TradeReview';
import BusinessRating from './BusinessRating';
import { ArrowRightLeft, Check, Mail } from 'lucide-react';
import { TradeItem, ValueComparison } from './TradeItem';

const colors = {
    expired: 'bg-gray-100 text-gray-600',
    pending: 'bg-amber-50 text-amber-800',
    accepted: 'bg-indigo-50 text-indigo-700',
    completed: 'bg-emerald-50 text-emerald-700',
    rejected: 'bg-red-50 text-red-700',
    cancelled: 'bg-gray-100 text-gray-600'
};

const primary = 'inline-flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg px-4 py-2 text-sm font-semibold';
const secondary = 'bg-white border text-gray-700 rounded-lg px-4 py-2 text-sm font-semibold hover:bg-gray-50';

export default function TradeCard({ trade, userId, onAction, busy, onMessage, onReviewed, onRefresh }) {
    const [confirming, setConfirming] = useState(false);
    const incoming = trade.receiver?._id === userId;
    const partner = incoming ? trade.initiator : trade.receiver;
    const receive = incoming ? trade.listingInitiator : trade.listingReceiver;
    const give = incoming ? trade.listingReceiver : trade.listingInitiator;
    const giveItems = (incoming ? trade.receiverItems : trade.initiatorItems)?.length ? (incoming ? trade.receiverItems : trade.initiatorItems) : [give];
    const receiveItems = (incoming ? trade.initiatorItems : trade.receiverItems)?.length ? (incoming ? trade.initiatorItems : trade.receiverItems) : [receive];
    const available = [...giveItems,...receiveItems].every(item => item?.status === 'available');
    const total = items => ({ estimatedValue: items.reduce((sum,item) => sum + (item?.estimatedValue || 0),0) });
    const confirmed = trade.confirmedBy?.includes(userId);
    const pending = trade.status === 'pending';
    const accepted = trade.status === 'accepted';

    function act(status) {
        setConfirming(false);
        onAction(trade._id, status);
    }

    return (
        <article className="rounded-2xl border border-gray-200 bg-white shadow-sm">
            <header className="px-5 sm:px-6 py-4 flex items-center justify-between gap-3 border-b border-gray-100">
                <div className="min-w-0">
                    <h2 className="font-semibold break-words">
                        {incoming ? 'From' : 'To'} {partner?.username || 'Removed account'}
                    </h2>
                    <div className="flex flex-wrap items-center gap-x-3">
                        <BusinessRating business={partner} />
                        <time className="text-xs text-gray-500" dateTime={trade.createdAt}>
                            {new Date(trade.createdAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}
                        </time>
                    </div>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${colors[trade.status]}`}>
                    {trade.status}
                </span>
            </header>
            <div className="px-5 sm:px-6 py-5 space-y-4">
                <div className="flex flex-col sm:flex-row gap-3 sm:gap-8 sm:items-center">
                    <div className="flex-1 space-y-3">{giveItems.map((item,i) => <TradeItem key={item?._id || i} item={item} label="You give" />)}</div>
                    <ArrowRightLeft size={20} className="text-indigo-400 rotate-90 sm:rotate-0 ml-5 sm:ml-0" />
                    <div className="flex-1 space-y-3">{receiveItems.map((item,i) => <TradeItem key={item?._id || i} item={item} label="You receive" />)}</div>
                </div>
                {trade.message && (
                    <p className="text-sm text-gray-600 break-words whitespace-pre-wrap border-l-2 border-indigo-200 pl-3">
                        {trade.message}
                    </p>
                )}
                {accepted && (
                    <div className="rounded-xl bg-indigo-50 p-4 text-sm text-indigo-900 space-y-2">
                        <p className="font-semibold">
                            {confirmed ? 'You confirmed. Waiting for your trade partner.' :
                                trade.confirmedBy?.length ? 'Your partner confirmed. Your confirmation is still needed.' :
                                    'Both businesses must confirm the exchange.'}
                        </p>
                        {partner?.email && (
                            <a className="inline-flex gap-2 items-center underline break-all" href={`mailto:${partner.email}`}>
                                <Mail size={16} /> {partner.email}
                            </a>
                        )}
                    </div>
                )}
                {pending && !available && <p className="text-sm text-amber-800">A listing is unavailable. This offer can’t be accepted right now.</p>}
            </div>
            {trade.expiresAt && <p className="px-5 pb-3 text-xs text-gray-500">Offer deadline · {new Date(trade.expiresAt).toLocaleString()}</p>}
            <footer className="px-5 sm:px-6 py-4 border-t border-gray-100 flex flex-wrap gap-3 items-center justify-between">
                <ValueComparison give={total(giveItems)} receive={total(receiveItems)} />
                {pending && (
                    <div className="flex gap-2">
                        {incoming ? (
                            <>
                                <button className={secondary} disabled={busy} onClick={() => act('rejected')}>Reject</button>
                                <button className={primary} disabled={busy || !available} onClick={() => act('accepted')}>
                                    <Check size={16} /> Accept
                                </button>
                            </>
                        ) : <button className={secondary} disabled={busy} onClick={() => act('cancelled')}>Withdraw offer</button>}
                    </div>
                )}
                {accepted && !confirmed && (
                    <div className="flex flex-wrap gap-2 items-center">
                        {confirming ? (
                            <>
                                <p className="w-full text-sm">Have you received your item? You can’t undo this confirmation.</p>
                                <button className={secondary} onClick={() => setConfirming(false)}>Go back</button>
                                <button className={primary} disabled={busy} onClick={() => act('completed')}>Yes, I received it</button>
                            </>
                        ) : (
                            <>
                                {!trade.confirmedBy?.length && (
                                    <button className={secondary} disabled={busy} onClick={() => act('cancelled')}>Cancel trade</button>
                                )}
                                <button className={primary} disabled={busy} onClick={() => setConfirming(true)}>Confirm receipt</button>
                            </>
                        )}
                    </div>
                )}
            </footer>
            {pending && incoming && <Counteroffer trade={trade} onSent={onRefresh} />}
            {trade.counteroffers?.length > 0 && (
                <details className="border-t px-5 py-3 text-sm">
                    <summary className="cursor-pointer text-indigo-700">Counteroffer history ({trade.counteroffers.length})</summary>
                    {trade.counteroffers.map(entry => <div key={entry._id} className="mt-3 text-gray-600">
                        <p>{entry.author === userId ? 'You offered' : 'Partner offered'} {entry.offeredTitle} for {entry.requestedTitle}</p>
                        {entry.message && <p className="whitespace-pre-wrap break-words">{entry.message}</p>}
                        <time>{new Date(entry.createdAt).toLocaleString()}</time>
                    </div>)}
                </details>
            )}
            <TradeDispute trade={trade} />
            <TradeSchedule trade={trade} userId={userId} onRefresh={onRefresh} />
            <TradeChat trade={trade} userId={userId} partner={partner?.username || 'Former member'} onSend={onMessage} />
            {trade.status === 'completed' && partner && (
                <TradeReview trade={trade} partner={partner.username} onReviewed={onReviewed} />
            )}
        </article>
    );
}
