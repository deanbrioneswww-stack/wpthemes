import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from 'react-query';
import api from '../services/api';

export default function Products() {
  const { data, isLoading } = useQuery(['products'], async () => {
    const res = await api.get('/products');
    return res.data;
  });

  if (isLoading) return <div>Loading products...</div>;

  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
      {data?.products?.map((p) => (
        <Link key={p._id} to={`/products/${p._id}`} className="card card-hover overflow-hidden">
          {p.images?.[0]?.url ? (
            <img src={p.images[0].url} alt={p.name} className="w-full h-48 object-cover" />
          ) : (
            <div className="w-full h-48 bg-secondary-200" />
          )}
          <div className="p-4">
            <h3 className="font-semibold text-lg mb-2">{p.name}</h3>
            <p className="text-sm text-secondary-600 line-clamp-2 mb-3">{p.shortDescription}</p>
            <div className="flex items-center justify-between">
              <span className="font-semibold">${p.price.toFixed(2)}</span>
              {p.category && (
                <span className="text-xs bg-secondary-100 px-2 py-1 rounded capitalize">{p.category}</span>
              )}
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}
