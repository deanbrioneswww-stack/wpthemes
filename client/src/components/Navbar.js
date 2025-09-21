import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <header className="bg-white border-b border-secondary-200">
      <div className="container mx-auto px-4 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2">
          <div className="w-8 h-8 rounded bg-primary-600 grid place-items-center text-white font-bold">W</div>
          <span className="font-semibold">WP Themes</span>
        </Link>
        <nav className="flex items-center gap-4">
          <Link className="hover:text-primary-600" to="/">Products</Link>
          {user && (
            <Link className="hover:text-primary-600" to="/dashboard">Dashboard</Link>
          )}
          {user?.role === 'admin' && (
            <Link className="btn btn-secondary" to="/admin/add-product">Add Product</Link>
          )}
          {!user ? (
            <>
              <Link className="btn btn-outline" to="/login">Login</Link>
              <Link className="btn btn-primary" to="/register">Register</Link>
            </>
          ) : (
            <button className="btn btn-outline" onClick={handleLogout}>Logout</button>
          )}
        </nav>
      </div>
    </header>
  );
}
