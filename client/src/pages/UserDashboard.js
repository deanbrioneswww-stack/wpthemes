import React from 'react';
import { useQuery } from 'react-query';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';

export default function UserDashboard() {
  const { user } = useAuth();
  const { data, isLoading } = useQuery(['purchases'], async () => {
    const res = await api.get('/users/purchased-products');
    return res.data;
  });

  const download = async (productId) => {
    const res = await api.get(`/users/download/${productId}`);
    const url = res.data.downloadUrl;
    window.open(url, '_blank');
  };

  if (isLoading) return <div>Loading your purchases...</div>;

  return (
    <div>
      <h1 className="text-2xl font-semibold mb-4">Welcome, {user?.name}</h1>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {data?.purchasedProducts?.map((p) => (
          <div key={p.product._id} className="card p-4">
            <h3 className="font-semibold mb-1">{p.product.name}</h3>
            <p className="text-sm text-secondary-600 mb-2">Purchased on {new Date(p.purchaseDate).toLocaleDateString()}</p>
            <button className="btn btn-primary" onClick={() => download(p.product._id)}>Download</button>
          </div>
        ))}
      </div>
    </div>
  );
}
