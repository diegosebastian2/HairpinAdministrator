import React, { useState } from 'react';
import { useTorneoParejas } from '../../hooks/useTorneoParejas';
import TablaParejas from './TablaParejas';
import { useApi } from '../../hooks/useApi';

interface TabsResultadosProps {
  torneoId: string;
  individual?: boolean;
  parejas?: boolean;
  className?: string;
  TablaIndividual?: React.ComponentType<any>;
}

const TabsResultados: React.FC<TabsResultadosProps> = ({ 
  torneoId,
  individual = true,
  parejas = false,
  className = '',
  TablaIndividual
}) => {
  const [activeTab, setActiveTab] = useState<'individual' | 'parejas'>(individual ? 'individual' : 'parejas');
  const { tieneConfiguracion, calcularPuntajesParejas } = useTorneoParejas(torneoId);
  
  // Obtener datos de carreras del torneo
  const { data: carreras, loading: loadingCarreras } = useApi(`/api/races?tournament=${torneoId}`);
  
  // Calcular puntajes de parejas
  const puntajesParejas = tieneConfiguracion && carreras && Array.isArray(carreras)
    ? calcularPuntajesParejas(carreras) 
    : [];

  // Si no hay configuración de parejas, mostrar solo individual
  if (!tieneConfiguracion && !individual) {
    return (
      <div className={`text-center py-8 text-gray-500 ${className}`}>
        <div className="text-4xl mb-2">⚙️</div>
        <div>No hay configuración de parejas para este torneo</div>
        <div className="text-sm">Configura las parejas para ver los resultados agrupados</div>
      </div>
    );
  }

  // Determinar qué pestañas mostrar
  const showIndividual = individual;
  const showParejas = parejas && tieneConfiguracion;

  // Si solo hay una pestaña disponible, no mostrar tabs
  if (!showIndividual && showParejas) {
    return (
      <div className={className}>
        <TablaParejas 
          puntajes={puntajesParejas} 
          loading={loadingCarreras}
        />
      </div>
    );
  }

  if (showIndividual && !showParejas) {
    return (
      <div className={className}>
        {TablaIndividual && <TablaIndividual />}
      </div>
    );
  }

  return (
    <div className={`tabs-resultados ${className}`}>
      {/* Navigation Tabs */}
      <div className="border-b border-gray-200 mb-6">
        <nav className="-mb-px flex space-x-8">
          {showIndividual && (
            <button
              onClick={() => setActiveTab('individual')}
              className={`py-2 px-1 border-b-2 font-medium text-sm whitespace-nowrap ${
                activeTab === 'individual'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <span className="mr-2">👤</span>
              Clasificación Individual
            </button>
          )}
          
          {showParejas && (
            <button
              onClick={() => setActiveTab('parejas')}
              className={`py-2 px-1 border-b-2 font-medium text-sm whitespace-nowrap ${
                activeTab === 'parejas'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <span className="mr-2">👥</span>
              Clasificación por Parejas
              <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                Nuevo
              </span>
            </button>
          )}
        </nav>
      </div>

      {/* Tab Content */}
      <div className="tab-content">
        {activeTab === 'individual' && showIndividual && (
          <div className="fade-in">
            {TablaIndividual ? (
              <TablaIndividual />
            ) : (
              <div className="text-center py-8 text-gray-500">
                <div className="text-4xl mb-2">👤</div>
                <div>Componente de tabla individual no disponible</div>
              </div>
            )}
          </div>
        )}
        
        {activeTab === 'parejas' && showParejas && (
          <div className="fade-in">
            <TablaParejas 
              puntajes={puntajesParejas} 
              loading={loadingCarreras}
            />
          </div>
        )}
      </div>

      {/* CSS para las animaciones */}
      <style jsx>{`
        .fade-in {
          animation: fadeIn 0.3s ease-in-out;
        }
        
        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </div>
  );
};

export default TabsResultados;
