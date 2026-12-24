import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Terminal, AlertCircle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';

export const Register = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    rollNumber: '',
    password: '',
    confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    setLoading(true);
    try {
      await register({
        name: formData.name,
        email: formData.email,
        rollNumber: formData.rollNumber.toUpperCase(),
        password: formData.password,
      });
      navigate('/pending-approval');
    } catch (err) {
      setError(err.message || 'Sign up failed. Please check your details.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F5F7] flex flex-col justify-center items-center py-12 px-4 sm:px-6 font-sans">
      <div className="w-full max-w-[420px] space-y-7">
        {/* Preserved Class Connect Logo */}
        <div className="flex items-center justify-center gap-2.5 select-none">
          <div className="w-9 h-9 rounded-sm bg-[#6C35F5] flex items-center justify-center text-white">
            <Terminal className="w-5 h-5" />
          </div>
          <span className="font-semibold text-[22px] tracking-[-0.03em] text-[#0B0B0F]">
            Class Connect
          </span>
        </div>

        <div className="apple-card rounded-[32px] p-7 sm:p-8 space-y-6">
          <div className="flex items-center justify-between">
            <h1 className="text-[20px] font-semibold tracking-[-0.025em] text-[#0B0B0F]">
              Create account
            </h1>
            <Link to="/login" className="text-[13px] font-medium text-accent hover:underline">
              Sign in
            </Link>
          </div>

          {error && (
            <div className="p-3 bg-[#FEECEB] rounded-[14px] flex items-start gap-2 text-xs text-[#D92D20]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Full Name"
              name="name"
              placeholder="e.g. Aditya Varma"
              value={formData.name}
              onChange={handleChange}
              required
            />

            <Input
              label="Email"
              name="email"
              type="email"
              placeholder="e.g. student@gmail.com"
              value={formData.email}
              onChange={handleChange}
              required
            />

            <Input
              label="Roll Number"
              name="rollNumber"
              placeholder="e.g. 241FA04021"
              value={formData.rollNumber}
              onChange={handleChange}
              required
            />

            <Input
              label="Password"
              name="password"
              type="password"
              placeholder="At least 6 characters"
              value={formData.password}
              onChange={handleChange}
              required
            />

            <Input
              label="Confirm Password"
              name="confirmPassword"
              type="password"
              placeholder="••••••••"
              value={formData.confirmPassword}
              onChange={handleChange}
              required
            />

            <div className="pt-2">
              <Button type="submit" variant="primary" size="lg" className="w-full" isLoading={loading}>
                Create Account
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
