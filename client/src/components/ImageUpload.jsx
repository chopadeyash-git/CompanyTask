import { useState } from 'react';
import api from '../api/axios';
export default function ImageUpload({ onUploaded, privateFile = false }) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    async function upload(event) {
        const file = event.target.files?.[0];
        if (!file) return;
        if (file.size > 2*1024*1024) { setError('Choose an image under 2 MB.'); return; }
        setBusy(true); setError('');
        try {
            const content = await new Promise((resolve,reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result.split(',')[1]);
                reader.onerror = reject;
                reader.readAsDataURL(file);
            });
            const { data } = await api.post('/media', { data: content, private: privateFile });
            const url = new URL(`${api.defaults.baseURL}/media/${data.id}`, window.location.origin).href;
            onUploaded(privateFile ? data.id : url);
        } catch (err) { setError(err.response?.data?.error || 'Upload failed. Try another image.'); }
        finally { setBusy(false); event.target.value=''; }
    }
    return <div className="my-3 text-sm">
        <label className="block font-medium">{privateFile ? 'Upload document image' : 'Upload photo'}
            <input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={upload} className="block mt-2 max-w-full" />
        </label>
        <p className="text-gray-500 mt-1">{busy ? 'Uploading…' : 'JPEG, PNG or WebP · up to 2 MB'}</p>
        {error && <p role="alert" className="text-red-700">{error}</p>}
    </div>;
}
