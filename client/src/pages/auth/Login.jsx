import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Terminal, AlertCircle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';

export const Login = () => {
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const user = await login(loginId, password);
      if (user.status === 'pending') {
        navigate('/pending-approval');
      } else if (user.role === 'admin') {
        navigate('/admin');
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      setError(err.message || 'Sign in failed. Please check your details.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F5F7] flex flex-col justify-center items-center py-12 px-4 sm:px-6 font-sans">
      <div className="w-full max-w-[400px] space-y-7">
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
              Sign in
            </h1>
            <Link to="/register" className="text-[13px] font-medium text-accent hover:underline">
              Create account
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
              label="Email or Roll Number"
              placeholder="e.g. 241FA04001 or student@gmail.com"
              value={loginId}
              onChange={(e) => setLoginId(e.target.value)}
              required
              autoFocus
            />

            <Input
              label="Password"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <div className="pt-2">
              <Button type="submit" variant="primary" size="lg" className="w-full" isLoading={loading}>
                Sign In
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Login;
