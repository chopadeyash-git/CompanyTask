import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import BusinessVerification from '../components/BusinessVerification';
import BusinessRating from '../components/BusinessRating';
import ListingCard from '../components/ListingCard';

export default function Business() {
    const { id } = useParams();
    const { user } = useAuth();
    const [profile, setProfile] = useState(null);
    const [items, setItems] = useState([]);
    const [edit, setEdit] = useState(false);
    const [draft, setDraft] = useState({});
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    const [revision, setRevision] = useState(0);
    useEffect(() => {
        const controller = new AbortController();
        api.get(`/businesses/${id}`, { signal: controller.signal }).then(({ data }) => {
            setProfile(data.data); setItems(data.listings); setError('');
        }).catch(err => { if (!controller.signal.aborted) setError(err.response?.data?.error || 'Couldn’t load profile.'); });
        return () => controller.abort();
    }, [id, revision]);
    async function save(event) {
        event.preventDefault(); setSaving(true); setError('');
        try {
            const { data } = await api.put('/businesses/me', draft);
            setProfile(data.data); setEdit(false);
        } catch (err) { setError(err.response?.data?.error || 'Couldn’t save your profile.'); }
        finally { setSaving(false); }
    }
    return <main className="max-w-5xl mx-auto p-6">
        {error && <p role="alert" className="text-red-700">{error} <button onClick={() => setRevision(r=>r+1)}>Retry</button></p>}
        {profile?._id !== id ? !error && <p>Loading business…</p> : <>
            <section className="bg-white border rounded-2xl p-6 mb-8">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div><h1 className="text-3xl font-bold">{profile.company || profile.username}</h1>
                        <p className="text-gray-600 mt-2">{profile.industry}{profile.industry && profile.location ? ' · ' : ''}{profile.location}</p>
                        <BusinessRating business={profile} /></div>
                    {id === user.id && !edit && <button className="text-indigo-700" onClick={() => {
                        setDraft(Object.fromEntries(['company','industry','location','bio','website'].map(key=>[key,profile[key] || '']))); setEdit(true);
                    }}>Edit profile</button>}
                </div>
                {edit && id === user.id ? <form onSubmit={save} className="space-y-4 mt-5">
                    {['company','industry','location','website'].map(key => <label key={key} className="block text-sm capitalize">{key}
                        <input type={key === 'website' ? 'url' : 'text'} maxLength={key === 'website' ? 300 : 100}
                            className="block w-full border p-3 rounded-lg mt-1" value={draft[key] || ''}
                            onChange={e => setDraft({...draft, [key]:e.target.value})} /></label>)}
                    <label className="block text-sm">About the business<textarea maxLength={1000} rows={4} className="block w-full border rounded-lg p-3 mt-1"
                        value={draft.bio || ''} onChange={e => setDraft({...draft,bio:e.target.value})} /></label>
                    <button disabled={saving} className="bg-indigo-600 text-white rounded-lg px-4 py-2">Save profile</button>
                    <button type="button" disabled={saving} onClick={() => setEdit(false)} className="ml-4">Cancel</button>
                </form> : <>
                    {profile.bio && <p className="whitespace-pre-wrap break-words mt-4">{profile.bio}</p>}
                    {profile.website && /^https?:\/\//i.test(profile.website) && <a href={profile.website} target="_blank" rel="noopener noreferrer" className="inline-block text-indigo-700 mt-3">Visit website</a>}
                    <p className="text-sm text-gray-500 mt-4">Member since {new Date(profile.createdAt).toLocaleDateString()}</p>
                </>}
                {id === user.id && <BusinessVerification />}
            </section>
            <h2 className="text-xl font-bold mb-4">Available listings</h2>
            {!items.length && <p>No available listings yet.</p>}
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">{items.map(item => <ListingCard key={item._id} listing={item} />)}</div>
        </>}
    </main>;
}
