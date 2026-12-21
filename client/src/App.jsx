import { BrowserRouter as Router, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { AuthProvider } from './context/AuthProvider';
import Navigation from './components/Navigation';
import { useAuth } from './context/AuthContext';
import Login from './pages/Login';
import Register from './pages/Register';
import Home from './pages/Home';
import Inventory from './pages/Inventory';
import Wishlist from './pages/Wishlist';
import Business from './pages/Business';
import Analytics from './pages/Analytics';
import Recommendations from './pages/Recommendations';
import Wanted from './pages/Wanted';
import Admin from './pages/Admin';
import Marketplace from './pages/Marketplace';
import CreateListing from './pages/CreateListing';
import EditListing from './pages/EditListing';
import ListingDetails from './pages/ListingDetails';

import ProposeTrade from './pages/ProposeTrade';
import TradeHistory from './pages/TradeHistory';

// Protected Route Component
const ProtectedRoute = () => {
  const { user, loading } = useAuth();

  if (loading) return <div>Loading...</div>;

  return user ? <><Navigation /><Outlet /></> : <Navigate to="/login" />;
};

function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<Home />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/recommendations" element={<Recommendations />} />
            <Route path="/wanted" element={<Wanted />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/businesses/:id" element={<Business />} />
            <Route path="/wishlist" element={<Wishlist />} />
            <Route path="/inventory" element={<Inventory />} />
            <Route path="/marketplace" element={<Marketplace />} />
            <Route path="/create-listing" element={<CreateListing />} />
            <Route path="/edit-listing/:id" element={<EditListing />} />
            <Route path="/listings/:id" element={<ListingDetails />} />
            <Route path="/propose-trade/:receiverListingId" element={<ProposeTrade />} />
            <Route path="/trade-history" element={<TradeHistory />} />
          </Route>
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;
