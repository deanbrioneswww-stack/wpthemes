import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import api from '../services/api';
import toast from 'react-hot-toast';

export default function AdminAddProduct() {
  const { register, handleSubmit, reset } = useForm();
  const [loading, setLoading] = useState(false);

  const onSubmit = async (values) => {
    setLoading(true);
    try {
      const form = new FormData();
      Object.keys(values).forEach((k) => {
        if (k === 'images' || k === 'downloadFile') return;
        form.append(k, values[k]);
      });
      // files
      for (const file of values.images) form.append('images', file);
      if (values.downloadFile?.[0]) form.append('downloadFile', values.downloadFile[0]);

      const { data } = await api.post('/products', form, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      toast.success('Product created');
      reset();
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Failed to create product');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto card p-6">
      <h1 className="text-2xl font-semibold mb-4">Add Product</h1>
      <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 gap-4">
        <input className="input" placeholder="Name" {...register('name', { required: true })} />
        <textarea className="input" placeholder="Short description" {...register('shortDescription', { required: true })} />
        <textarea className="input" placeholder="Description" rows={6} {...register('description', { required: true })} />
        <div className="grid grid-cols-2 gap-4">
          <input className="input" type="number" step="0.01" placeholder="Price" {...register('price', { required: true })} />
          <input className="input" type="number" step="0.01" placeholder="Original Price" {...register('originalPrice')} />
        </div>
        <select className="input" {...register('category', { required: true })}>
          <option value="">Select category</option>
          <option value="theme">Theme</option>
          <option value="plugin">Plugin</option>
        </select>
        <input className="input" placeholder="Tags (comma separated)" {...register('tags')} />
        <input className="input" placeholder="Demo URL" {...register('demoUrl')} />
        <input className="input" placeholder="Version" defaultValue="1.0.0" {...register('version')} />
        <input className="input" placeholder="Compatibility" defaultValue="WordPress 5.0+" {...register('compatibility')} />
        <input className="input" placeholder="Features (comma separated)" {...register('features')} />
        <div>
          <label className="block text-sm mb-1">Images</label>
          <input className="input" type="file" multiple accept="image/*" {...register('images')} />
        </div>
        <div>
          <label className="block text-sm mb-1">Download ZIP</label>
          <input className="input" type="file" accept=".zip,.pdf" {...register('downloadFile')} />
        </div>
        <button className="btn btn-primary" type="submit" disabled={loading}>{loading ? 'Creating...' : 'Create Product'}</button>
      </form>
    </div>
  );
}
