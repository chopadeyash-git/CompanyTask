import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell } from 'lucide-react';
import api from '../api/axios';

export default function Notifications() {
    const [open, setOpen] = useState(false);
    const [items, setItems] = useState([]);
    const [unread, setUnread] = useState(0);
    const [error, setError] = useState('');
    const [revision, setRevision] = useState(0);
    useEffect(() => {
        const controller = new AbortController();
        async function load() {
            try {
                const { data } = await api.get('/notifications', { signal: controller.signal });
                setItems(data.data); setUnread(data.unread); setError('');
            } catch {
                if (!controller.signal.aborted) setError('Couldn’t load notifications.');
            }
        }
        load();
        const timer = setInterval(load, 15000);
        return () => { controller.abort(); clearInterval(timer); };
    }, [revision]);
    async function mark(id) {
        try {
            await api.put(id ? `/notifications/${id}/read` : '/notifications/read');
            setRevision(r => r + 1);
        } catch { setError('Couldn’t mark notifications as read.'); }
    }
    return (
        <div className="relative">
            <button aria-label={`Notifications, ${unread} unread`} aria-expanded={open}
                onClick={() => { setOpen(!open); setRevision(r => r + 1); }} className="flex gap-1 items-center">
                <Bell size={20} />{unread > 0 && <span className="bg-indigo-600 text-white px-1.5 rounded-full text-xs">{unread}</span>}
            </button>
            {open && (
                <section aria-label="Notifications" className="fixed sm:absolute right-4 sm:right-0 top-16 sm:top-9 w-80 max-w-[90vw] z-50 bg-white rounded-xl shadow-xl border p-4 max-h-96 overflow-auto">
                    <div className="flex justify-between items-center mb-3"><h2 className="font-bold">Notifications</h2><button onClick={() => setOpen(false)}>Close</button></div>
                    <button onClick={() => mark()} disabled={!unread} className="text-indigo-700 mb-3">Mark all read</button>
                    {error && <p role="alert" className="text-red-700">{error}</p>}
                    {!items.length && !error && <p>No notifications yet.</p>}
                    <ul>{items.map(item => (
                        <li key={item._id} className={`border-t py-3 ${item.read ? 'text-gray-600' : 'font-semibold'}`}>
                            <Link to={`/trade-history?trade=${item.trade}`} onClick={() => { mark(item._id); setOpen(false); }}>{item.text}</Link>
                            <time className="block text-xs font-normal text-gray-500">{new Date(item.createdAt).toLocaleString()}</time>
                        </li>
                    ))}</ul>
                </section>
            )}
        </div>
    );
}
