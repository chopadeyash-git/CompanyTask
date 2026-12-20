import { useEffect, useRef, useState } from 'react';
import { MessageCircle, Send } from 'lucide-react';
import api from '../api/axios';

function mergeMessages(current, page) {
    const messages = new Map(current.map(message => [message._id, message]));
    for (const message of page) messages.set(message._id, message);
    return [...messages.values()].sort((a, b) => a._id.localeCompare(b._id));
}

function Conversation({ trade, userId, partner, onSend }) {
    const [messages, setMessages] = useState([]);
    const [hasMore, setHasMore] = useState(null);
    const [loading, setLoading] = useState(true);
    const [loadingOlder, setLoadingOlder] = useState(false);
    const [draft, setDraft] = useState('');
    const [sending, setSending] = useState(false);
    const [error, setError] = useState('');
    const [revision, setRevision] = useState(0);
    const log = useRef(null);
    const stickToEnd = useRef(true);
    const url = `/trades/${trade._id}/messages`;
    const active = trade.status === 'pending' || trade.status === 'accepted';

    useEffect(() => {
        const controller = new AbortController();
        api.get(url, { signal: controller.signal }).then(({ data }) => {
            setMessages(current => mergeMessages(current, data.data));
            setHasMore(current => current ?? data.hasMore);
        }).catch(() => {
            if (!controller.signal.aborted) setError('Couldn’t load the conversation.');
        }).finally(() => {
            if (!controller.signal.aborted) setLoading(false);
        });
        return () => controller.abort();
    }, [url, trade.lastMessage?._id, revision]);

    useEffect(() => {
        if (stickToEnd.current && log.current) log.current.scrollTop = log.current.scrollHeight;
    }, [messages]);

    async function loadOlder() {
        setLoadingOlder(true);
        try {
            const { data } = await api.get(url, { params: { before: messages[0]._id } });
            stickToEnd.current = false;
            setMessages(current => mergeMessages(current, data.data));
            setHasMore(data.hasMore);
        } catch {
            setError('Couldn’t load older messages.');
        } finally {
            setLoadingOlder(false);
        }
    }

    async function send(event) {
        event.preventDefault();
        if (!active || !draft.trim() || sending) return;
        setSending(true);
        setError('');
        try {
            const { data } = await api.post(url, { text: draft.trim() });
            stickToEnd.current = true;
            setMessages(current => mergeMessages(current, [data.data]));
            setDraft('');
            onSend(data.data);
        } catch (err) {
            setError(err.response?.data?.error || 'Couldn’t send. Your message is still here.');
        } finally {
            setSending(false);
        }
    }

    return (
        <div id={`chat-${trade._id}`} className="mt-3">
            <div ref={log} role="log" aria-label={`Messages with ${partner}`}
                onScroll={({ currentTarget: box }) => {
                    stickToEnd.current = box.scrollHeight - box.scrollTop - box.clientHeight < 48;
                }}
                className="max-h-80 overflow-auto rounded-xl bg-gray-50 p-3 space-y-3 text-sm">
                {loading && <p>Loading messages…</p>}
                {hasMore && (
                    <button disabled={loadingOlder} onClick={loadOlder} className="block mx-auto text-indigo-700">
                        {loadingOlder ? 'Loading…' : 'Load older messages'}
                    </button>
                )}
                {!loading && !messages.length && !error && <p className="text-gray-500 text-center">No messages yet.</p>}
                {messages.map(message => {
                    const mine = message.sender === userId;
                    return (
                        <div key={message._id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                            <p className={`rounded-xl max-w-[85%] px-3 py-2 whitespace-pre-wrap break-words ${mine ? 'bg-indigo-600 text-white' : 'bg-white border'}`}>
                                {message.text}
                            </p>
                            <span className="mt-1 text-xs text-gray-500">
                                {mine ? 'You' : partner} · <time dateTime={message.createdAt}>
                                    {new Date(message.createdAt).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' })}
                                </time>
                            </span>
                        </div>
                    );
                })}
            </div>
            {error && (
                <div role="alert" className="text-red-700 text-sm mt-2">
                    {error} <button className="underline" onClick={() => { setError(''); setRevision(r => r + 1); }}>Reload chat</button>
                </div>
            )}
            {active ? (
                <form onSubmit={send} className="flex gap-2 mt-3">
                    <input aria-label={`Message ${partner}`} placeholder="Write a message…" maxLength={1000}
                        value={draft} disabled={sending} onChange={event => setDraft(event.target.value)}
                        className="min-w-0 flex-1 border rounded-lg px-3 py-2 text-sm" />
                    <button disabled={!draft.trim() || sending} aria-label="Send message"
                        className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 text-white px-4 py-2 text-sm font-medium">
                        <Send size={16} /><span className="hidden sm:inline">{sending ? 'Sending…' : 'Send'}</span>
                    </button>
                </form>
            ) : <p className="mt-2 text-sm text-gray-500">This trade is closed. You can still read your messages.</p>}
        </div>
    );
}

export default function TradeChat({ trade, userId, partner, onSend }) {
    const [open, setOpen] = useState(false);
    const last = trade.lastMessage;
    if (!last && !['pending', 'accepted'].includes(trade.status)) return null;
    return (
        <section className="border-t px-5 sm:px-6 py-4">
            <button onClick={() => setOpen(!open)} aria-expanded={open} aria-controls={`chat-${trade._id}`}
                className="flex items-center w-full gap-2 text-sm font-semibold text-indigo-700">
                <MessageCircle size={18} className="shrink-0" />
                <span className="shrink-0">{open ? 'Hide chat' : 'Chat'}</span>
                {!open && last && <span className="truncate text-gray-600 font-normal">
                    {last.sender === userId ? 'You' : partner} · {last.text}
                </span>}
            </button>
            {open && <Conversation trade={trade} userId={userId} partner={partner} onSend={onSend} />}
        </section>
    );
}
