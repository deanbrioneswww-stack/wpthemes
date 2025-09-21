import React from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from 'react-query';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';

export default function ProductDetail() {
  const { id } = useParams();
  const { user } = useAuth();

  const { data, isLoading } = useQuery(['product', id], async () => {
    const res = await api.get(`/products/${id}`);
    return res.data;
  });

  const buyNow = async () => {
    try {
      // Create a simple order for demo
      const orderRes = await api.post('/orders', {
        items: [{ productId: id, quantity: 1 }],
        billingAddress: {
          name: user?.name || 'Guest',
          email: user?.email || 'guest@example.com',
          address: 'N/A', city: 'N/A', state: 'N/A', zipCode: '00000', country: 'N/A'
        },
        paymentMethod: 'stripe'
      });
      toast.success('Order completed! Check your dashboard for downloads.');
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Purchase failed');
    }
  };

  if (isLoading) return <div>Loading...</div>;

  if (!data) return <div>Product not found</div>;

  return (
    <div className="grid lg:grid-cols-2 gap-8">
      <div>
        {data.images?.[0]?.url ? (
          <img src={data.images[0].url} alt={data.name} className="w-full rounded" />
        ) : (
          <div className="w-full h-64 bg-secondary-200 rounded" />
        )}
        {data.demoUrl && (
          <a className="btn btn-outline mt-4" href={data.demoUrl} target="_blank" rel="noreferrer">Live Demo</a>
        )}
      </div>
      <div>
        <h1 className="text-3xl font-bold mb-2">{data.name}</h1>
        <p className="text-secondary-700 mb-4">{data.description}</p>
        <div className="flex items-center gap-4 mb-6">
          <span className="text-2xl font-semibold">${data.price.toFixed(2)}</span>
          {data.originalPrice && (
            <span className="line-through text-secondary-500">${data.originalPrice.toFixed(2)}</span>
          )}
        </div>
        <div className="space-x-2">
          <button className="btn btn-primary" onClick={buyNow} disabled={!user}>Buy Now</button>
          {!user && <span className="text-sm text-secondary-600">Login to purchase</span>}
        </div>
        <div className="mt-6">
          <h3 className="font-semibold mb-2">Features</h3>
          <ul className="list-disc pl-6 space-y-1 text-secondary-700">
            {data.features?.map((f, i) => <li key={i}>{f}</li>)}
          </ul>
        </div>
      </div>
    </div>
  );
}
