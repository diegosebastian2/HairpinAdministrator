"use client";

import Link from 'next/link';
import HairpinLogo from '@/components/HairpinLogo';
import { useStats } from '@/hooks/useApi';
import { useAuth } from '@/contexts/AuthContext';
import ProtectedRoute from '@/components/ProtectedRoute';

export default function Home() {
  const { data: stats, loading, error } = useStats();
  const { userRole, isAdmin, logout } = useAuth();

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-white">
        {/* Header */}
        <header className="bg-white shadow-sm border-b border-gray-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center py-6">
              <div className="flex items-center space-x-4">
                <HairpinLogo width={60} height={60} />
                <div>
                  <h1 className="text-2xl font-bold text-dark-500">Hairpin Racing</h1>
                  {isAdmin() && <p className="text-gray-600">Administration Panel</p>}
                </div>
              </div>
              <div className="flex items-center space-x-4">
                <div className="text-right">
                  <p className="text-sm text-gray-600">Logged in as</p>
                  <p className="font-medium text-dark-500 capitalize">
                    {userRole} {isAdmin() && '👑'}
                  </p>
                </div>
                <button
                  onClick={logout}
                  className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2 rounded-lg transition-colors"
                >
                  Logout
                </button>
              </div>
            </div>
          </div>
        </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="text-center mb-12">
          <h2 className="text-4xl font-bold text-dark-500 mb-4">
            Welcome to Hairpin Racing
          </h2>
          {/*<p className="text-xl text-gray-600 max-w-3xl mx-auto">
            Manage all aspects of your sim racing competition from one place. 
            Administer drivers, organize tournaments and schedule races.
          </p>*/}
        </div>

        {/* Cards Grid */}
        <div className="grid md:grid-cols-3 gap-8">
          {/* Drivers Card */}
          <Link href="/pilotos" className="group">
            <div className="bg-white rounded-xl shadow-lg border border-gray-100 p-8 hover:shadow-xl transition-all duration-300 hover:scale-105">
              <div className="flex items-center justify-center w-16 h-16 bg-primary-100 rounded-lg mb-6 mx-auto">
                <svg className="w-8 h-8 text-primary-500" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z"/>
                  <path d="M12 6c-1.93 0-3.5 1.57-3.5 3.5S10.07 13 12 13s3.5-1.57 3.5-3.5S13.93 6 12 6zm0 5c-.83 0-1.5-.67-1.5-1.5S11.17 8 12 8s1.5.67 1.5 1.5S12.83 11 12 11z"/>
                  <path d="M12 14c-2.67 0-8 1.34-8 4v1h16v-1c0-2.66-5.33-4-8-4zm-6 3c.22-.72 3.31-2 6-2 2.7 0 5.8 1.29 6 2H6z"/>
                  <circle cx="12" cy="7" r="2"/>
                  <path d="M6 18.5c0-.83.67-1.5 1.5-1.5h9c.83 0 1.5.67 1.5 1.5v.5H6v-.5z"/>
                </svg>
              </div>
              <h3 className="text-2xl font-bold text-dark-500 mb-4 text-center">Drivers</h3>
              <p className="text-gray-600 text-center mb-6">
                {isAdmin() 
                  ? "Manage driver information, their statistics and performance in competitions."
                  : "View driver information, their statistics and performance in competitions."
                }
              </p>
              <div className="flex justify-center">
                <span className="inline-flex items-center px-4 py-2 bg-primary-500 text-white rounded-lg font-medium group-hover:bg-primary-600 transition-colors">
                  {isAdmin() ? "Manage Drivers" : "View Drivers"}
                  <svg className="ml-2 w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </span>
              </div>
            </div>
          </Link>

          {/* Torneos Card */}
          <Link href="/torneos" className="group">
            <div className="bg-white rounded-xl shadow-lg border border-gray-100 p-8 hover:shadow-xl transition-all duration-300 hover:scale-105">
              <div className="flex items-center justify-center w-16 h-16 bg-accent-100 rounded-lg mb-6 mx-auto">
                <svg className="w-8 h-8 text-accent-500" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
                  <path d="M12 4.5L9.5 9.5 4 10.25l4 3.9-.94 5.48L12 16.77l4.94 2.86L16 14.15l4-3.9-5.5-.75L12 4.5z" fill="none" stroke="currentColor" strokeWidth="1"/>
                </svg>
              </div>
              <h3 className="text-2xl font-bold text-dark-500 mb-4 text-center">Tournaments</h3>
              <p className="text-gray-600 text-center mb-6">
                {isAdmin() 
                  ? "Create and organize tournaments, manage registrations, and track championship standings."
                  : "View tournaments, registrations, and track championship standings."
                }
              </p>
              <div className="flex justify-center">
                <span className="inline-flex items-center px-4 py-2 bg-accent-500 text-white rounded-lg font-medium group-hover:bg-accent-600 transition-colors">
                  {isAdmin() ? "Manage Tournaments" : "View Tournaments"}
                  <svg className="ml-2 w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </span>
              </div>
            </div>
          </Link>

          {/* Carreras Card */}
          <Link href="/carreras" className="group">
            <div className="bg-white rounded-xl shadow-lg border border-gray-100 p-8 hover:shadow-xl transition-all duration-300 hover:scale-105">
              <div className="flex items-center justify-center w-16 h-16 bg-brown-100 rounded-lg mb-6 mx-auto">
                <svg className="w-8 h-8 text-brown-500" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M3 6l3-3v2h12V3l3 3-3 3V7H6v2L3 6z"/>
                  <path d="M19 10v8c0 1.1-.9 2-2 2H7c-1.1 0-2-.9-2-2v-8c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2zm-2 2H7v6h10v-6z"/>
                  <rect x="8" y="13" width="2" height="2"/>
                  <rect x="11" y="13" width="2" height="2"/>
                  <rect x="14" y="13" width="2" height="2"/>
                  <rect x="8" y="16" width="2" height="1"/>
                  <rect x="11" y="16" width="2" height="1"/>
                  <rect x="14" y="16" width="2" height="1"/>
                </svg>
              </div>
              <h3 className="text-2xl font-bold text-dark-500 mb-4 text-center">Races</h3>
              <p className="text-gray-600 text-center mb-6">
                {isAdmin() 
                  ? "Schedule individual races, configure circuits and monitor results in real time."
                  : "View individual races, circuit information and results in real time."
                }
              </p>
              <div className="flex justify-center">
                <span className="inline-flex items-center px-4 py-2 bg-brown-500 text-white rounded-lg font-medium group-hover:bg-brown-600 transition-colors">
                  {isAdmin() ? "Schedule Races" : "View Races"}
                  <svg className="ml-2 w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </span>
              </div>
            </div>
          </Link>
        </div>

        {/* Statistics Section */}
        <div className="mt-16 bg-gray-50 rounded-2xl p-8">
          <h3 className="text-2xl font-bold text-dark-500 text-center mb-8">
            {isAdmin() ? "Quick Statistics" : "Racing Statistics"}
          </h3>
          {loading ? (
            <div className="text-center text-gray-500">Loading statistics...</div>
          ) : error ? (
            <div className="text-center text-red-500">Error loading statistics: {error}</div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              <div className="text-center">
                <div className="text-3xl font-bold text-primary-500 mb-2">{stats?.total_drivers || 0}</div>
                <div className="text-gray-600">{isAdmin() ? "Active Drivers" : "Registered Drivers"}</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-accent-500 mb-2">{stats?.active_tournaments || 0}</div>
                <div className="text-gray-600">{isAdmin() ? "Active Tournaments" : "Current Tournaments"}</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-brown-500 mb-2">{stats?.recent_races || 0}</div>
                <div className="text-gray-600">Races this Month</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-dark-500 mb-2">{stats?.total_races || 0}</div>
                <div className="text-gray-600">Total Races</div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
    </ProtectedRoute>
  );
}
