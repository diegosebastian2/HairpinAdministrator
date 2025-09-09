import React, { useState } from 'react';
import { useTorneoParejas } from '../../hooks/useTorneoParejas';
import ModalConfiguracion from './ModalConfiguracion';

interface ConfiguradorParejasProps {
  torneoId: string;
  inscripciones: any[];
  className?: string;
}

const ConfiguradorParejas: React.FC<ConfiguradorParejasProps> = ({ 
  torneoId, 
  inscripciones, 
  className = '' 
}) => {
  const [modo, setModo] = useState<'ver' | 'crear' | 'editar'>('ver');
  const { 
    tieneConfiguracion, 
    configuracion, 
    guardarConfiguracion, 
    actualizarConfiguracion, 
    eliminarConfiguracion 
  } = useTorneoParejas(torneoId);

  const handleGuardar = (parejas: any[]) => {
    if (modo === 'crear') {
      guardarConfiguracion(parejas);
    } else {
      actualizarConfiguracion(parejas);
    }
    setModo('ver');
  };

  const handleEliminar = () => {
    eliminarConfiguracion();
    setModo('ver');
  };

  return (
    <div className={`configurador-parejas ${className}`}>
      {/* Estado: Sin configuración */}
      {!tieneConfiguracion && (
        <button 
          onClick={() => setModo('crear')} 
          className="inline-flex items-center px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors"
        >
          <span className="mr-2">⚡</span>
          Configurar Parejas
        </button>
      )}

      {/* Estado: Configuración existente */}
      {tieneConfiguracion && modo === 'ver' && (
        <div className="configuracion-existente bg-gray-50 p-4 rounded-lg border">
          <div className="flex flex-wrap gap-2 mb-3">
            <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
              <span className="mr-1">✅</span>
              {configuracion?.parejas.length} Parejas Configuradas
            </span>
            <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
              <span className="mr-1">📅</span>
              {configuracion?.fechaCreacion && new Date(configuracion.fechaCreacion).toLocaleDateString()}
            </span>
            {configuracion?.fechaModificacion && (
              <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                <span className="mr-1">✏️</span>
                Editado: {new Date(configuracion.fechaModificacion).toLocaleDateString()}
              </span>
            )}
          </div>
          
          <div className="flex flex-wrap gap-2">
            <button 
              onClick={() => setModo('editar')} 
              className="inline-flex items-center px-3 py-2 bg-yellow-600 hover:bg-yellow-700 text-white text-sm font-medium rounded-md transition-colors"
            >
              <span className="mr-1">✏️</span>
              Editar Parejas
            </button>
            <button 
              onClick={handleEliminar} 
              className="inline-flex items-center px-3 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-medium rounded-md transition-colors"
            >
              <span className="mr-1">🗑️</span>
              Eliminar Configuración
            </button>
          </div>

          {/* Preview rápido de parejas */}
          <div className="mt-4">
            <h4 className="text-sm font-medium text-gray-700 mb-2">Parejas Configuradas:</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
              {configuracion?.parejas.map((pareja, index) => (
                <div key={pareja.id} className="bg-white p-2 rounded border text-xs">
                  <div className="font-medium text-gray-800">{pareja.nombre}</div>
                  <div className="text-gray-600">
                    {pareja.piloto1} + {pareja.piloto2}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal para crear/editar */}
      {(modo === 'crear' || modo === 'editar') && (
        <ModalConfiguracion 
          modo={modo}
          torneoId={torneoId}
          configuracionExistente={configuracion}
          inscripciones={inscripciones}
          onGuardar={handleGuardar}
          onCancelar={() => setModo('ver')}
        />
      )}
    </div>
  );
};

export default ConfiguradorParejas;
