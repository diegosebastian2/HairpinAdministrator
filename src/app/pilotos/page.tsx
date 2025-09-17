"use client";

import { useState } from 'react';
import Link from 'next/link';
import HairpinLogo from '@/components/HairpinLogo';
import { useApi } from '@/hooks/useApi';
import { useAuth } from '@/contexts/AuthContext';
import ProtectedRoute from '@/components/ProtectedRoute';

interface Driver {
  id: number;
  name_psn: string;
  name_gt7: string;
  created_at: string;
  updated_at: string;
  active: boolean;
  discord_user_id?: string;
  discord_username?: string;
  discord_display_name?: string;
}

interface DriverFormData {
  name_psn: string;
  name_gt7: string;
  active: boolean;
  // Nuevos campos de Discord
  discord_user_id: string;
  discord_username: string;
  discord_display_name: string;
}

export default function DriversPage() {
  const { data: drivers, loading, error, refetch } = useApi<Driver[]>('/drivers');
  const { userRole, isAdmin, canEdit, logout } = useAuth();

  // Helper function to get driver display name
  const getDriverDisplayName = (driver: Driver) => {
    return driver.discord_display_name || driver.discord_username || driver.name_gt7;
  };
  const [showModal, setShowModal] = useState(false);
  const [editingDriver, setEditingDriver] = useState<Driver | null>(null);
  const [formData, setFormData] = useState<DriverFormData>({
    name_psn: '',
    name_gt7: '',
    active: true,
    discord_user_id: '',
    discord_username: '',
    discord_display_name: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const resetForm = () => {
    setFormData({
      name_psn: '',
      name_gt7: '',
      active: true,
      discord_user_id: '',
      discord_username: '',
      discord_display_name: ''
    });
    setEditingDriver(null);
  };

  const openCreateModal = () => {
    resetForm();
    setShowModal(true);
  };

  const openEditModal = (driver: Driver) => {
    setFormData({
      name_psn: driver.name_psn,
      name_gt7: driver.name_gt7,
      active: driver.active,
      discord_user_id: driver.discord_user_id || '',
      discord_username: driver.discord_username || '',
      discord_display_name: driver.discord_display_name || ''
    });
    setEditingDriver(driver);
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    resetForm();
    setMessage(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setMessage(null);

    try {
      const baseUrl = 'http://localhost:5000/api';
      const url = editingDriver 
        ? `${baseUrl}/drivers/${editingDriver.id}`
        : `${baseUrl}/drivers`;
      
      const method = editingDriver ? 'PUT' : 'POST';
      
      // Prepare form data with legacy field auto-filled
      const submitData = {
        ...formData,
      };
      
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(submitData),
      });

      const result = await response.json();

      if (result.success) {
        setMessage({ 
          type: 'success', 
          text: editingDriver 
            ? 'Driver updated successfully' 
            : 'Driver created successfully' 
        });
        refetch();
        setTimeout(() => {
          closeModal();
        }, 1500);
      } else {
        setMessage({ type: 'error', text: result.error || 'Error processing request' });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Connection error' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (driver: Driver) => {
    if (!driver.active) {
      setMessage({ type: 'error', text: 'Driver is already inactive' });
      return;
    }

    if (!confirm(`Are you sure you want to deactivate ${getDriverDisplayName(driver)}?`)) {
      return;
    }

    try {
      const response = await fetch(`http://localhost:5000/api/drivers/${driver.id}`, {
        method: 'DELETE',
      });

      const result = await response.json();

      if (result.success) {
        setMessage({ type: 'success', text: `${getDriverDisplayName(driver)} has been deactivated successfully` });
        refetch();
        // Clear message after 3 seconds
        setTimeout(() => setMessage(null), 3000);
      } else {
        setMessage({ type: 'error', text: result.error || 'Error deactivating driver' });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Connection error. Please try again.' });
    }
  };

  const handleActivate = async (driver: Driver) => {
    if (driver.active) {
      setMessage({ type: 'error', text: 'Driver is already active' });
      return;
    }

    if (!confirm(`Are you sure you want to reactivate ${getDriverDisplayName(driver)}?`)) {
      return;
    }

    try {
      const response = await fetch(`http://localhost:5000/api/drivers/${driver.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name_psn: driver.name_psn,
          name_gt7: driver.name_gt7,
          active: true,
          discord_user_id: driver.discord_user_id || '',
          discord_username: driver.discord_username || '',
          discord_display_name: driver.discord_display_name || ''
        }),
      });

      const result = await response.json();

      if (result.success) {
        setMessage({ type: 'success', text: `${getDriverDisplayName(driver)} has been reactivated successfully` });
        refetch();
        // Clear message after 3 seconds
        setTimeout(() => setMessage(null), 3000);
      } else {
        setMessage({ type: 'error', text: result.error || 'Error reactivating driver' });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Connection error. Please try again.' });
    }
  };

  // Filter drivers based on search and status
  const filteredDrivers = drivers?.filter(driver => {
    const matchesSearch = searchTerm === '' || 
      getDriverDisplayName(driver).toLowerCase().includes(searchTerm.toLowerCase()) ||
      driver.discord_username?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      driver.discord_display_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      driver.name_psn.toLowerCase().includes(searchTerm.toLowerCase()) ||
      driver.name_gt7.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = statusFilter === 'all' || 
      (statusFilter === 'active' && driver.active) ||
      (statusFilter === 'inactive' && !driver.active);
    
    return matchesSearch && matchesStatus;
  }) || [];

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-white">
        {/* Header */}
        <header className="bg-white shadow-sm border-b border-gray-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center py-6">
              <div className="flex items-center space-x-4">
                <HairpinLogo width={50} height={50} />
                <div>
                  <h1 className="text-xl font-bold text-dark-500">Hairpin Racing</h1>
                  <p className="text-gray-500 text-sm">
                    {isAdmin() ? "Driver Management" : "Driver Information"}
                  </p>
                </div>
              </div>
              <div className="flex items-center space-x-4">
                <div className="text-right mr-4">
                  <p className="text-xs text-gray-600">Logged as</p>
                  <p className="text-sm font-medium text-dark-500 capitalize">
                    {userRole} {isAdmin() && '👑'}
                  </p>
                </div>
                <Link 
                  href="/" 
                  className="inline-flex items-center px-4 py-2 bg-gray-100 text-dark-500 rounded-lg hover:bg-gray-200 transition-colors"
                >
                  <svg className="mr-2 w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                  </svg>
                  Back to Dashboard
                </Link>
                <button
                  onClick={logout}
                  className="bg-red-100 hover:bg-red-200 text-red-700 px-4 py-2 rounded-lg transition-colors text-sm"
                >
                  Logout
                </button>
              </div>
            </div>
          </div>
        </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <p className="text-gray-600">
            {isAdmin() 
              ? "Manage driver information, statistics and performance in competitions."
              : "View driver information, statistics and performance in competitions."
            }
          </p>
        </div>

        {/* Message Alert */}
        {message && (
          <div className={`mb-6 p-4 rounded-lg ${
            message.type === 'success' 
              ? 'bg-green-50 border border-green-200 text-green-700' 
              : 'bg-red-50 border border-red-200 text-red-700'
          }`}>
            {message.text}
          </div>
        )}

        {/* Action Bar */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-6 mb-8">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div className="flex items-center space-x-4">
              {canEdit() && (
                <button 
                  onClick={openCreateModal}
                  className="bg-primary-500 text-white px-6 py-2 rounded-lg hover:bg-primary-600 transition-colors font-medium"
                >
                  + Add Driver
                </button>
              )}
              {!canEdit() && (
                <div className="text-gray-600 font-medium">
                  Driver Information - View Only
                </div>
              )}
            </div>
            <div className="flex items-center space-x-4">
              <input
                type="search"
                placeholder="Search drivers..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              />
              <select 
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              >
                <option value="all">All statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>
        </div>

        {/* Pilots Table */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Driver
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Discord
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    PSN
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Registration Date
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-4 text-center text-gray-500">
                      Loading drivers...
                    </td>
                  </tr>
                ) : error ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-4 text-center text-red-500">
                      Error loading drivers: {error}
                    </td>
                  </tr>
                ) : filteredDrivers && filteredDrivers.length > 0 ? (
                  filteredDrivers.map((driver) => (
                    <tr key={driver.id} className={`hover:bg-gray-50 ${
                      !driver.active ? 'bg-gray-50 opacity-60' : ''
                    }`}>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="flex-shrink-0 h-10 w-10 relative">
                            <div className={`h-10 w-10 rounded-full flex items-center justify-center ${
                              driver.active ? 'bg-primary-100' : 'bg-gray-200'
                            }`}>
                              <span className={`font-semibold text-sm ${
                                driver.active ? 'text-primary-500' : 'text-gray-500'
                              }`}>
                                {driver.name_gt7.slice(0, 2).toUpperCase()}
                              </span>
                            </div>
                            {/* Status indicator */}
                            <div className={`absolute -bottom-1 -right-1 h-4 w-4 rounded-full border-2 border-white ${
                              driver.active ? 'bg-green-400' : 'bg-red-400'
                            }`}></div>
                          </div>
                          <div className="ml-4">
                            <div className="flex items-center">
                              <span className="text-sm font-medium text-dark-500">{driver.name_gt7}</span>
                              {!driver.active && (
                                <span className="ml-2 inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-red-100 text-red-800">
                                  Inactive
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-gray-400">ID: {driver.id}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="space-y-1">
                          <div className="text-sm font-medium text-dark-500">
                            {getDriverDisplayName(driver)}
                          </div>
                          {driver.discord_username && driver.discord_display_name !== driver.discord_username && (
                            <div className="text-xs text-gray-500">@{driver.discord_username}</div>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-dark-500">{driver.name_psn}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          driver.active 
                            ? 'bg-green-100 text-green-800' 
                            : 'bg-red-100 text-red-800'
                        }`}>
                          {driver.active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                        {new Date(driver.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <div className="flex space-x-2">
                          {canEdit() ? (
                            <>
                              <button 
                                onClick={() => openEditModal(driver)}
                                className="text-primary-500 hover:text-primary-700 font-medium"
                              >
                                Edit
                              </button>
                              <button className="text-accent-500 hover:text-accent-700 font-medium">
                                View
                              </button>
                              {driver.active ? (
                                <button 
                                  onClick={() => handleDelete(driver)}
                                  className="text-red-600 hover:text-red-500 font-medium"
                                >
                                  Deactivate
                                </button>
                              ) : (
                                <button 
                                  onClick={() => handleActivate(driver)}
                                  className="text-green-600 hover:text-green-500 font-medium"
                                >
                                  Reactivate
                                </button>
                              )}
                            </>
                          ) : (
                            <button className="text-accent-500 hover:text-accent-700 font-medium">
                              View
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="px-6 py-4 text-center text-gray-500">
                      {searchTerm || statusFilter !== 'all' ? 'No drivers found with applied filters' : 'No drivers registered'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mt-8">
          <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-primary-100 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-primary-500" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M13 6a3 3 0 11-6 0 3 3 0 016 0zM18 8a2 2 0 11-4 0 2 2 0 014 0zM14 15a4 4 0 00-8 0v3h8v-3z" />
                  </svg>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Drivers</p>
                <p className="text-2xl font-bold text-dark-500">{drivers?.length || 0}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-accent-100 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-accent-500" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Active Drivers</p>
                <p className="text-2xl font-bold text-dark-500">{drivers?.filter(d => d.active).length || 0}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-brown-100 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-brown-500" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                  </svg>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Inactive Drivers</p>
                <p className="text-2xl font-bold text-dark-500">{drivers?.filter(d => !d.active).length || 0}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-100 p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">New this month</p>
                <p className="text-2xl font-bold text-dark-500">
                  {drivers?.filter(d => {
                    const createdDate = new Date(d.created_at);
                    const now = new Date();
                    const monthAgo = new Date(now.getFullYear(), now.getMonth(), 1);
                    return createdDate >= monthAgo;
                  }).length || 0}
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Modal */}
      {showModal && canEdit() && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-8 max-w-md w-full mx-4 shadow-xl">
            <h2 className="text-2xl font-bold text-dark-500 mb-6">
              {editingDriver ? 'Edit Driver' : 'Create New Driver'}
            </h2>

            {message && (
              <div className={`mb-4 p-3 rounded-lg ${
                message.type === 'success' 
                  ? 'bg-green-50 border border-green-200 text-green-700' 
                  : 'bg-red-50 border border-red-200 text-red-700'
              }`}>
                {message.text}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Campos de Discord */}
              <div className="space-y-3 p-4 bg-blue-50 rounded-lg border border-blue-200">
                <h4 className="text-sm font-semibold text-blue-800 mb-2">Discord Information</h4>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Discord User ID *
                  </label>
                  <input
                    type="text"
                    value={formData.discord_user_id}
                    onChange={(e) => setFormData({ ...formData, discord_user_id: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent text-sm"
                    placeholder="123456789012345678"
                    required
                  />
                  <p className="text-xs text-gray-500 mt-1">Unique Discord ID (required for API integrations)</p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Discord Username *
                  </label>
                  <input
                    type="text"
                    value={formData.discord_username}
                    onChange={(e) => setFormData({ ...formData, discord_username: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent text-sm"
                    placeholder="diegosebastian"
                    required
                  />
                  <p className="text-xs text-gray-500 mt-1">Current Discord username (without @)</p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Display Name
                  </label>
                  <input
                    type="text"
                    value={formData.discord_display_name}
                    onChange={(e) => setFormData({ ...formData, discord_display_name: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent text-sm"
                    placeholder="Diego Sebastian"
                  />
                  <p className="text-xs text-gray-500 mt-1">Display name in Discord servers (optional)</p>
                </div>

              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  PSN Name
                </label>
                <input
                  type="text"
                  value={formData.name_psn}
                  onChange={(e) => setFormData({ ...formData, name_psn: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  GT7 Name
                </label>
                <input
                  type="text"
                  value={formData.name_gt7}
                  onChange={(e) => setFormData({ ...formData, name_gt7: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  required
                />
              </div>

              {editingDriver && (
                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="active"
                    checked={formData.active}
                    onChange={(e) => setFormData({ ...formData, active: e.target.checked })}
                    className="mr-2"
                  />
                  <label htmlFor="active" className="text-sm font-medium text-gray-700">
                    Active driver
                  </label>
                </div>
              )}

              <div className="flex space-x-4 pt-4">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 bg-primary-500 hover:bg-primary-600 disabled:bg-primary-300 disabled:opacity-50 text-white py-2 rounded-lg font-medium transition-colors"
                >
                  {submitting ? 'Processing...' : (editingDriver ? 'Update' : 'Create')}
                </button>
                <button
                  type="button"
                  onClick={closeModal}
                  className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 py-2 rounded-lg font-medium transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
    </ProtectedRoute>
  );
}
