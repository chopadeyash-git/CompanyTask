import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag, Clock, ArrowRight, LayoutDashboard, Inbox, Send, Handshake, CheckCircle2 } from 'lucide-react';
import api from '../api/axios';

const metrics = [
    { key: 'incoming', title: 'Pending received', query: 'view=received&status=pending', icon: Inbox },
    { key: 'sent', title: 'Pending sent', query: 'view=sent&status=pending', icon: Send },
    { key: 'accepted', title: 'Accepted', query: 'status=accepted', icon: Handshake },
    { key: 'completed', title: 'Completed', query: 'status=completed', icon: CheckCircle2 }
];

const Home = () => {
    const [summary, setSummary] = useState(null);

    useEffect(() => {
        const controller = new AbortController();
        api.get('/trades/summary', { signal: controller.signal })
            .then(({ data }) => setSummary(data.data))
            .catch(() => { if (!controller.signal.aborted) setSummary(false); });
        return () => controller.abort();
    }, []);

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            {/* Hero Section */}
            <div className="bg-indigo-900 text-white relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-r from-indigo-900 to-purple-900 opacity-90"></div>
                <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 text-center">
                    <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight mb-4">
                        Trade What You Have, <br />
                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-pink-400 to-indigo-400">
                            Get What You Need
                        </span>
                    </h1>
                    <p className="text-xl text-indigo-100 mb-8 max-w-2xl mx-auto">
                        The premium B2B marketplace for cashless exchanges. Unlock value from your surplus inventory today.
                    </p>
                    <Link to="/marketplace" className="inline-flex items-center px-8 py-3 border border-transparent text-base font-medium rounded-full text-indigo-700 bg-white hover:bg-indigo-50 md:text-lg transition-transform hover:scale-105 shadow-xl">
                        Explore Marketplace <ArrowRight className="ml-2 h-5 w-5" />
                    </Link>
                </div>
            </div>

            {/* Dashboard Actions */}
            <main className="flex-grow max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 w-full">
                <section className="mb-10" aria-label="Trade overview">
                    <h2 className="text-xl font-bold text-gray-900 mb-4">Trade overview</h2>
                    {summary === false ? (
                        <p role="alert">Couldn’t load your counts. <Link to="/trade-history" className="text-indigo-600">Open trade inbox</Link></p>
                    ) : (
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                            {metrics.map(metric => (
                                <Link key={metric.key} to={`/trade-history?${metric.query}`}
                                    className="bg-white rounded-xl border p-4 hover:border-indigo-400">
                                    <div className="flex items-center justify-between text-indigo-600">
                                        <metric.icon size={20} /><ArrowRight size={16} />
                                    </div>
                                    <div className="text-2xl font-bold mt-3">{summary?.[metric.key] ?? '—'}</div>
                                    <div className="text-sm text-gray-600">{metric.title}</div>
                                </Link>
                            ))}
                        </div>
                    )}
                </section>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                    {/* Action Card 1 */}
                    <Link to="/marketplace" className="group bg-white p-8 rounded-2xl shadow-sm hover:shadow-xl transition-all border border-gray-100 transform hover:-translate-y-1">
                        <div className="h-12 w-12 bg-indigo-100 rounded-xl flex items-center justify-center mb-6 group-hover:bg-indigo-600 transition-colors">
                            <ShoppingBag className="h-6 w-6 text-indigo-600 group-hover:text-white" />
                        </div>
                        <h3 className="text-xl font-bold text-gray-900 mb-2">Browse Marketplace</h3>
                        <p className="text-gray-500">Discover items for trade from other businesses.</p>
                    </Link>

                    {/* Action Card 2 */}
                    <Link to="/create-listing" className="group bg-white p-8 rounded-2xl shadow-sm hover:shadow-xl transition-all border border-gray-100 transform hover:-translate-y-1">
                        <div className="h-12 w-12 bg-purple-100 rounded-xl flex items-center justify-center mb-6 group-hover:bg-purple-600 transition-colors">
                            <LayoutDashboard className="h-6 w-6 text-purple-600 group-hover:text-white" />
                        </div>
                        <h3 className="text-xl font-bold text-gray-900 mb-2">List Your Items</h3>
                        <p className="text-gray-500">Post your surplus inventory and receive offers.</p>
                    </Link>

                    {/* Action Card 3 */}
                    <Link to="/trade-history" className="group bg-white p-8 rounded-2xl shadow-sm hover:shadow-xl transition-all border border-gray-100 transform hover:-translate-y-1">
                        <div className="h-12 w-12 bg-pink-100 rounded-xl flex items-center justify-center mb-6 group-hover:bg-pink-600 transition-colors">
                            <Clock className="h-6 w-6 text-pink-600 group-hover:text-white" />
                        </div>
                        <h3 className="text-xl font-bold text-gray-900 mb-2">Trade Inbox</h3>
                        <p className="text-gray-500">Track your proposals and completed exchanges.</p>
                    </Link>
                </div>

            </main>

            <footer className="bg-white border-t border-gray-200 mt-auto py-8">
                <div className="max-w-7xl mx-auto px-4 text-center text-gray-400 text-sm">
                    &copy; 2025 B2B Exchange Portal. All rights reserved.
                </div>
            </footer>
        </div>
    );
};

export default Home;
