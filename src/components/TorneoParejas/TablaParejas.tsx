import React from 'react';
import { PuntajePareja } from '../../hooks/useTorneoParejas';

interface TablaParejas {
  puntajes: PuntajePareja[];
  loading?: boolean;
  className?: string;
}

const TablaParejas: React.FC<TablaParejas> = ({ 
  puntajes, 
  loading = false, 
  className = '' 
}) => {
  if (loading) {
    return (
      <div className={`flex justify-center items-center py-8 ${className}`}>
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-2 text-gray-600">Calculando puntajes...</span>
      </div>
    );
  }

  if (puntajes.length === 0) {
    return (
      <div className={`text-center py-8 text-gray-500 ${className}`}>
        <div className="text-4xl mb-2">🏁</div>
        <div>No hay resultados de parejas disponibles</div>
        <div className="text-sm">Los resultados aparecerán cuando haya carreras completadas</div>
      </div>
    );
  }

  return (
    <div className={`tabla-parejas ${className}`}>
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="px-6 py-4 bg-gray-50 border-b">
          <h3 className="text-lg font-semibold text-gray-900">
            🏆 Clasificación por Parejas
          </h3>
          <p className="text-sm text-gray-600 mt-1">
            Suma de puntos de ambos pilotos por pareja
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Posición
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Pareja
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Pilotos
                </th>
                <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Puntos Totales
                </th>
                <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Detalle Individual
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {puntajes.map((pareja, index) => (
                <tr 
                  key={pareja.id} 
                  className={`hover:bg-gray-50 ${
                    index === 0 ? 'bg-yellow-50' : 
                    index === 1 ? 'bg-gray-50' : 
                    index === 2 ? 'bg-orange-50' : ''
                  }`}
                >
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <span className={`inline-flex items-center justify-center w-8 h-8 rounded-full text-sm font-bold ${
                        index === 0 ? 'bg-yellow-500 text-white' :
                        index === 1 ? 'bg-gray-400 text-white' :
                        index === 2 ? 'bg-orange-500 text-white' :
                        'bg-gray-200 text-gray-700'
                      }`}>
                        {index + 1}
                      </span>
                      {index < 3 && (
                        <span className="ml-2 text-lg">
                          {index === 0 ? '🥇' : index === 1 ? '🥈' : '🥉'}
                        </span>
                      )}
                    </div>
                  </td>
                  
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-gray-900">
                      {pareja.nombre}
                    </div>
                  </td>
                  
                  <td className="px-6 py-4">
                    <div className="space-y-1">
                      <div className="text-sm text-gray-900 font-medium">
                        🏁 {pareja.piloto1}
                      </div>
                      <div className="text-sm text-gray-900 font-medium">
                        🏁 {pareja.piloto2}
                      </div>
                    </div>
                  </td>
                  
                  <td className="px-6 py-4 whitespace-nowrap text-center">
                    <div className={`text-2xl font-bold ${
                      index === 0 ? 'text-yellow-600' :
                      index === 1 ? 'text-gray-600' :
                      index === 2 ? 'text-orange-600' :
                      'text-gray-800'
                    }`}>
                      {pareja.puntajeTotal}
                    </div>
                    <div className="text-xs text-gray-500">puntos</div>
                  </td>
                  
                  <td className="px-6 py-4 whitespace-nowrap text-center">
                    <div className="space-y-1">
                      <div className="text-sm">
                        <span className="text-gray-600">{pareja.piloto1}:</span>
                        <span className="font-medium ml-1">{pareja.detalle[pareja.piloto1]}</span>
                      </div>
                      <div className="text-sm">
                        <span className="text-gray-600">{pareja.piloto2}:</span>
                        <span className="font-medium ml-1">{pareja.detalle[pareja.piloto2]}</span>
                      </div>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        
        {/* Footer con estadísticas */}
        <div className="px-6 py-4 bg-gray-50 border-t">
          <div className="flex justify-between items-center text-sm text-gray-600">
            <div>
              Total de parejas: <span className="font-medium">{puntajes.length}</span>
            </div>
            <div>
              Puntos más altos: <span className="font-medium">{puntajes[0]?.puntajeTotal || 0}</span>
            </div>
            <div>
              Promedio por pareja: <span className="font-medium">
                {puntajes.length > 0 ? Math.round(puntajes.reduce((sum, p) => sum + p.puntajeTotal, 0) / puntajes.length) : 0}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TablaParejas;
