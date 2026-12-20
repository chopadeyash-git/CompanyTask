import { Package } from 'lucide-react';
import { Link } from 'react-router-dom';

export function TradeItem({ item, label }) {
    return (
        <div className="flex flex-1 min-w-0 gap-3 items-center">
            {item?.images?.[0] ? (
                <img className="w-16 h-16 object-cover rounded-lg bg-gray-100" alt="" src={item.images[0]} />
            ) : (
                <div className="w-16 h-16 grid place-items-center shrink-0 rounded-lg bg-gray-100 text-gray-400">
                    <Package />
                </div>
            )}
            <div className="min-w-0">
                <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider">{label}</div>
                {item ? (
                    <>
                        <Link className="font-semibold hover:text-indigo-700 break-words" to={`/listings/${item._id}`}>{item.title}</Link>
                        <div className="text-gray-600 text-sm">${item.estimatedValue.toLocaleString('en-US')}</div>
                    </>
                ) : <p>Listing removed</p>}
            </div>
        </div>
    );
}

export function ValueComparison({ give, receive }) {
    if (!give || !receive) return null;
    const difference = Math.round((receive.estimatedValue - give.estimatedValue) * 100) / 100;
    return (
        <span className="text-sm text-gray-600">
            {difference === 0 ? 'Equal estimated values' :
                `You receive $${Math.abs(difference).toLocaleString('en-US')} ${difference > 0 ? 'more' : 'less'} in estimated value`}
        </span>
    );
}
