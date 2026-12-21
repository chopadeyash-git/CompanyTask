import Notifications from './Notifications';
import { Link, NavLink } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const links = [
    ['/marketplace', 'Marketplace'],
    ['/inventory', 'Inventory'],
    ['/wishlist', 'Wishlist'],
    ['/wanted', 'Wanted'],
    ['/recommendations', 'Matches'],
    ['/analytics', 'Analytics'],
    ['/create-listing', 'List item'],
    ['/trade-history', 'Trade inbox']
];

export default function Navigation() {
    const { user, logout } = useAuth();
    return (
        <nav className="bg-white border-b border-gray-200">
            <div className="mx-auto max-w-7xl flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 py-3">
                <Link to="/" className="flex items-center gap-2 text-lg font-bold text-indigo-700">
                    <span className="bg-gradient-to-tr from-indigo-600 to-purple-600 p-2 rounded-lg text-white">
                        <RefreshCw size={20} />
                    </span>
                    B2B Exchange
                </Link>
                <div className="flex order-last md:order-none w-full md:w-auto flex-wrap gap-3 md:gap-4 text-sm font-medium">
                    {links.map(([path, label]) => (
                        <NavLink key={path} to={path} className={({ isActive }) =>
                            isActive ? 'text-indigo-700 font-bold' : 'text-gray-600 hover:text-indigo-600'}>
                            {label}
                        </NavLink>
                    ))}
                </div>
                <div className="flex items-center gap-4 text-sm">
                    {user.role === 'admin' && <Link to="/admin" className="text-indigo-700">Admin</Link>}
                    <Link to={`/businesses/${user.id}`} className="max-w-28 truncate text-indigo-700">My profile</Link>
                    <Notifications />
                    <button onClick={logout} className="font-medium text-gray-700 hover:text-red-600">Sign out</button>
                </div>
            </div>
        </nav>
    );
}
