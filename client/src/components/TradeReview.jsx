import { useState } from 'react';
import { Star } from 'lucide-react';
import api from '../api/axios';

export default function TradeReview({ trade, partner, onReviewed }) {
    const [stars, setStars] = useState(0);
    const [comment, setComment] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    async function submit(event) {
        event.preventDefault();
        if (!stars || saving) return;
        setError('');
        setSaving(true);
        try {
            const { data } = await api.post(`/trades/${trade._id}/reviews`, { stars, comment: comment.trim() });
            onReviewed(data.data);
        } catch (err) {
            setError(err.response?.data?.error || 'Couldn’t post your review. Please try again.');
        } finally {
            setSaving(false);
        }
    }

    if (trade.myReview) return (
        <div role="status" className="border-t px-5 sm:px-6 py-4 text-sm">
            <p className="flex items-center gap-1 font-semibold">
                <Star size={16} className="text-amber-500 fill-current" /> You rated {partner} {trade.myReview.stars}/5
            </p>
            {trade.myReview.comment && <p className="mt-1 break-words text-gray-600">{trade.myReview.comment}</p>}
        </div>
    );

    return (
        <form onSubmit={submit} className="border-t px-5 sm:px-6 py-4 text-sm">
            <fieldset>
                <legend className="font-semibold">Rate your trade with {partner}</legend>
                <div className="flex gap-1 mt-2">
                    {[1, 2, 3, 4, 5].map(score => (
                        <label key={score} className="cursor-pointer rounded-md p-1 focus-within:ring-2 ring-indigo-500">
                            <input type="radio" name="stars" className="sr-only" aria-label={`${score} out of 5`}
                                checked={score === stars} onChange={() => setStars(score)} />
                            <Star size={24} className={score <= stars ? 'text-amber-500 fill-current' : 'text-gray-400'} />
                        </label>
                    ))}
                </div>
            </fieldset>
            {stars > 0 && (
                <>
                    <textarea aria-label="Review comment" placeholder="Share your experience (optional)" rows={2}
                        maxLength={500} className="w-full border rounded-xl p-3 mt-3" value={comment}
                        onChange={event => setComment(event.target.value)} />
                    <div className="flex flex-wrap items-center justify-between gap-3 mt-2">
                        <p className="text-gray-600">Other members can see your name and review. Reviews are final.</p>
                        <button disabled={saving} className="rounded-lg bg-indigo-600 text-white font-semibold px-4 py-2">
                            {saving ? 'Posting…' : 'Post review'}
                        </button>
                    </div>
                    {error && <p role="alert" className="text-red-700 mt-2">{error}</p>}
                </>
            )}
        </form>
    );
}
