'use client';

import { useState, useEffect } from 'react';

interface TestResult {
  url: string;
  result: any;
}

export default function TestApiDirect() {
  const [data, setData] = useState<TestResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const testApi = async () => {
      try {
        setLoading(true);
        setError(null);
        
        // Try both URLs to see which one works
        const urls = [
          'http://localhost:5000/api/drivers',
          'http://backend:4000/api/drivers'
        ];
        
        for (const url of urls) {
          try {
            console.log(`Testing: ${url}`);
            const response = await fetch(url);
            console.log(`Response from ${url}:`, response.status);
            
            if (response.ok) {
              const result = await response.json();
              console.log(`Success with ${url}:`, result);
              setData({ url, result });
              break;
            }
          } catch (err) {
            console.log(`Failed with ${url}:`, err instanceof Error ? err.message : 'Unknown error');
          }
        }
      } catch (err) {
        console.error('All attempts failed:', err);
        setError(err instanceof Error ? err.message : 'Unknown error');
      } finally {
        setLoading(false);
      }
    };

    testApi();
  }, []);

  if (loading) return <div className="p-8 text-white bg-gray-900 min-h-screen">Testing API connections...</div>;
  if (error) return <div className="p-8 text-red-400 bg-gray-900 min-h-screen">Error: {error}</div>;

  return (
    <div className="p-8 text-white bg-gray-900 min-h-screen">
      <h1 className="text-2xl mb-4">API Connection Test</h1>
      {data ? (
        <div>
          <p className="text-green-400 mb-4">Success with: {data.url}</p>
          <pre className="bg-gray-800 p-4 rounded text-sm overflow-auto max-h-96">
            {JSON.stringify(data.result, null, 2)}
          </pre>
        </div>
      ) : (
        <p className="text-yellow-400">No successful connections</p>
      )}
    </div>
  );
}
