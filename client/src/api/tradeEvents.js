import api from './axios';

// Use the existing Bearer header instead of putting a token in an EventSource URL.
export function subscribeToTrades(refresh, setLive) {
    const controller = new AbortController();
    let retry;

    async function connect() {
        try {
            const response = await api.get('/trades/events', {
                adapter: 'fetch', responseType: 'stream', signal: controller.signal
            });
            const reader = response.data.pipeThrough(new TextDecoderStream()).getReader();
            let buffer = '';
            while (!controller.signal.aborted) {
                const { done, value } = await reader.read();
                if (done) break;
                buffer += value;
                const frames = buffer.split('\n\n');
                buffer = frames.pop();
                if (frames.includes('data: refresh')) {
                    setLive(true);
                    refresh();
                }
            }
        } catch (err) {
            if (err.response?.status === 401) {
                setLive(false);
                return;
            }
        }
        if (!controller.signal.aborted) {
            setLive(false);
            retry = setTimeout(connect, 3000);
        }
    }

    connect();
    return () => {
        clearTimeout(retry);
        controller.abort();
    };
}
