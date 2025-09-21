import React from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';

export default function Register() {
  const { register: formRegister, handleSubmit } = useForm();
  const { register: authRegister } = useAuth();
  const navigate = useNavigate();

  const onSubmit = async (values) => {
    try {
      await authRegister(values.name, values.email, values.password);
      toast.success('Account created!');
      navigate('/');
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Registration failed');
    }
  };

  return (
    <div className="max-w-md mx-auto card p-6">
      <h1 className="text-2xl font-semibold mb-4">Create account</h1>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label className="block text-sm mb-1">Name</label>
          <input className="input" type="text" {...formRegister('name', { required: true })} />
        </div>
        <div>
          <label className="block text-sm mb-1">Email</label>
          <input className="input" type="email" {...formRegister('email', { required: true })} />
        </div>
        <div>
          <label className="block text-sm mb-1">Password</label>
          <input className="input" type="password" {...formRegister('password', { required: true, minLength: 6 })} />
        </div>
        <button className="btn btn-primary w-full" type="submit">Register</button>
      </form>
      <p className="text-sm mt-4">Already have an account? <Link className="text-primary-600" to="/login">Login</Link></p>
    </div>
  );
}
