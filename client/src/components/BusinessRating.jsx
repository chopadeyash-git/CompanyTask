import { useRef, useState } from 'react';
import { Star, X } from 'lucide-react';
import api from '../api/axios';

export default function BusinessRating({ business }) {
    const dialog = useRef(null);
    const [reviews, setReviews] = useState([]);
    const [more, setMore] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const rating = business?.rating;

    async function load(before) {
        setLoading(true);
        setError('');
        try {
            const { data } = await api.get(`/trades/reviews/${business._id}`, { params: { before } });
            setReviews(current => before ? [...current, ...data.data] : data.data);
            setMore(data.hasMore);
        } catch {
            setError('Couldn’t load reviews.');
        } finally {
            setLoading(false);
        }
    }

    if (!business) return null;
    if (!rating) return <span className="text-xs text-gray-500">{business.verified ? '✓ Verified business · ' : ''}No reviews yet</span>;

    return (
        <>
            {business.verified && <span className="text-xs text-emerald-700 mr-2">✓ Verified business</span>}
            <button onClick={() => { dialog.current.showModal(); if (!loading) load(); }}
                className="inline-flex items-center gap-1 text-sm text-gray-700 hover:text-indigo-700 hover:underline"
                aria-label={`Read reviews of ${business.username}, ${rating.average.toFixed(1)} out of 5`}>
                <Star className="text-amber-500 fill-current" size={15} />
                <span className="font-semibold">{rating.average.toFixed(1)}</span>
                <span>({rating.count} {rating.count === 1 ? 'review' : 'reviews'})</span>
            </button>
            <dialog ref={dialog} aria-label={`Reviews of ${business.username}`}
                className="w-[calc(100%-2rem)] max-w-md max-h-[80vh] rounded-2xl shadow-xl p-6 backdrop:bg-slate-900/40">
                <div className="flex items-start justify-between gap-3">
                    <h2 className="font-bold text-xl break-words">{business.username}</h2>
                    <button aria-label="Close reviews" onClick={() => dialog.current.close()}><X size={20} /></button>
                </div>
                <p className="mb-4 text-sm text-gray-600">{rating.average.toFixed(1)} out of 5 · {rating.count} verified {rating.count === 1 ? 'trade' : 'trades'}</p>
                {reviews.map(review => (
                    <div className="border-t py-4 text-sm" key={review._id}>
                        <div className="flex gap-2 items-center">
                            <Star size={16} className="text-amber-500 fill-current" />
                            <strong>{review.stars}/5</strong>
                            <span className="truncate">{review.author?.username || 'Former member'}</span>
                            <time dateTime={review.createdAt} className="ml-auto text-xs text-gray-500">
                                {new Date(review.createdAt).toLocaleDateString()}
                            </time>
                        </div>
                        {review.comment && <p className="mt-2 whitespace-pre-wrap break-words text-gray-700">{review.comment}</p>}
                    </div>
                ))}
                {loading && <p role="status">Loading reviews…</p>}
                {error && <p role="alert" className="text-red-700">{error}</p>}
                {!loading && (more || error) && (
                    <button className="font-medium text-indigo-700" onClick={() => load(reviews.at(-1)?._id)}>
                        {error ? 'Retry' : 'More reviews'}
                    </button>
                )}
            </dialog>
        </>
    );
}
