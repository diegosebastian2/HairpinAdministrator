"use client";

import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import HairpinLogo from '@/components/HairpinLogo';

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    const success = await login(password);
    
    if (success) {
      router.push('/');
    } else {
      setError('Invalid admin password');
    }
    
    setLoading(false);
  };

  const handleUserAccess = async () => {
    setLoading(true);
    const success = await login(); // No password for user access
    
    if (success) {
      router.push('/');
    }
    
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <div className="flex justify-center mb-6">
            <HairpinLogo width={80} height={80} />
          </div>
          <h2 className="text-3xl font-bold text-dark-500">
            Hairpin Racing
          </h2>
          <p className="mt-2 text-sm text-gray-600">
            Access the racing management system
          </p>
        </div>

        <div className="bg-white shadow-lg rounded-lg p-8 space-y-6">
          {/* User Access */}
          <div className="border-b border-gray-200 pb-6">
            <h3 className="text-lg font-medium text-dark-500 mb-3">
              View Access
            </h3>
            <p className="text-sm text-gray-600 mb-4">
              Access the system in read-only mode to view drivers, tournaments, and races.
            </p>
            <button
              onClick={handleUserAccess}
              disabled={loading}
              className="w-full bg-gray-600 hover:bg-gray-700 disabled:bg-gray-400 text-white py-3 px-4 rounded-lg font-medium transition-colors"
            >
              {loading ? 'Accessing...' : 'Continue as Viewer'}
            </button>
          </div>

          {/* Admin Access */}
          <div>
            <h3 className="text-lg font-medium text-dark-500 mb-3">
              Administrator Access
            </h3>
            <p className="text-sm text-gray-600 mb-4">
              Full access to manage drivers, create tournaments, and edit all data.
            </p>
            
            <form onSubmit={handleAdminLogin} className="space-y-4">
              <div>
                <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
                  Admin Password
                </label>
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  placeholder="Enter admin password"
                  required
                />
              </div>

              {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-primary-500 hover:bg-primary-600 disabled:bg-primary-300 text-white py-3 px-4 rounded-lg font-medium transition-colors"
              >
                {loading ? 'Logging in...' : 'Login as Administrator'}
              </button>
            </form>
          </div>
        </div>

        <div className="text-center">
          <p className="text-xs text-gray-500">
            Hairpin Racing Management System v2.0
          </p>
        </div>
      </div>
    </div>
  );
}
