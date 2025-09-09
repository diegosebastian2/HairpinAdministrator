import React, { useState, useEffect } from 'react';
import { Pareja, ConfiguracionParejas, generarParejas, shuffleArray } from '../../hooks/useTorneoParejas';

interface ModalConfiguracionProps {
  modo: 'crear' | 'editar';
  torneoId: string;
  configuracionExistente?: ConfiguracionParejas | null;
  inscripciones: any[];
  onGuardar: (parejas: Pareja[]) => void;
  onCancelar: () => void;
}

const ModalConfiguracion: React.FC<ModalConfiguracionProps> = ({
  modo,
  torneoId,
  configuracionExistente,
  inscripciones,
  onGuardar,
  onCancelar
}) => {
  const [parejas, setParejas] = useState<Pareja[]>(configuracionExistente?.parejas || []);
  const [pilotosDisponibles, setPilotosDisponibles] = useState<any[]>([]);
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    // Calcular pilotos disponibles (no asignados a parejas)
    const asignados = parejas.flatMap(p => [p.piloto1, p.piloto2]).filter(Boolean);
    const disponibles = inscripciones.filter(i => !asignados.includes(i.name_psn));
    setPilotosDisponibles(disponibles);
  }, [parejas, inscripciones]);

  useEffect(() => {
    // Validar configuración y mostrar errores
    const nuevosErrores: string[] = [];
    
    parejas.forEach((pareja, index) => {
      if (!pareja.piloto1 || !pareja.piloto2) {
        nuevosErrores.push(`Pareja ${index + 1}: Faltan pilotos por asignar`);
      } else if (pareja.piloto1 === pareja.piloto2) {
        nuevosErrores.push(`Pareja ${index + 1}: No puede ser el mismo piloto`);
      }
    });

    // Verificar duplicados
    const todosLosPilotos = parejas.flatMap(p => [p.piloto1, p.piloto2]).filter(Boolean);
    const pilotosUnicos = new Set(todosLosPilotos);
    if (todosLosPilotos.length !== pilotosUnicos.size) {
      nuevosErrores.push('Hay pilotos asignados a múltiples parejas');
    }

    setErrors(nuevosErrores);
  }, [parejas]);

  const agregarPareja = () => {
    const nuevaPareja: Pareja = {
      id: Date.now(),
      nombre: `Pareja ${parejas.length + 1}`,
      piloto1: '',
      piloto2: ''
    };
    setParejas([...parejas, nuevaPareja]);
  };

  const editarPareja = (parejaId: number, campo: keyof Pareja, valor: string) => {
    setParejas(parejas.map(p => 
      p.id === parejaId ? { ...p, [campo]: valor } : p
    ));
  };

  const eliminarPareja = (parejaId: number) => {
    setParejas(parejas.filter(p => p.id !== parejaId));
  };

  const generarParejasTodas = (tipo: 'aleatorio' | 'ranking' = 'aleatorio') => {
    const nuevasParejas = generarParejas(inscripciones, tipo);
    setParejas(nuevasParejas);
  };

  const generarConDisponibles = () => {
    if (pilotosDisponibles.length < 2) return;
    
    const parejasDisponibles = generarParejas(pilotosDisponibles, 'aleatorio');
    setParejas([...parejas, ...parejasDisponibles]);
  };

  const redistribuirTodas = () => {
    if (confirm('¿Redistribuir todas las parejas? Se perderán las asignaciones actuales.')) {
      generarParejasTodas('aleatorio');
    }
  };

  const validarYGuardar = () => {
    if (errors.length === 0) {
      onGuardar(parejas);
    }
  };

  const pilotoOptions = (excludePiloto?: string) => {
    const disponiblesParaSelect = [...pilotosDisponibles];
    
    // Agregar el piloto actual si existe (para que se pueda mantener seleccionado)
    if (excludePiloto) {
      const pilotoActual = inscripciones.find(i => i.name_psn === excludePiloto);
      if (pilotoActual && !disponiblesParaSelect.find(p => p.name_psn === excludePiloto)) {
        disponiblesParaSelect.push(pilotoActual);
      }
    }

    return disponiblesParaSelect;
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-6 border-b">
          <h3 className="text-xl font-semibold text-gray-900">
            {modo === 'crear' ? '⚡ Configurar' : '✏️ Editar'} Parejas - Torneo {torneoId}
          </h3>
        </div>

        {/* Body - Scrollable */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* Estadísticas */}
          <div className="grid grid-cols-3 gap-4 mb-6">
            <div className="bg-blue-50 p-4 rounded-lg text-center">
              <div className="text-2xl font-bold text-blue-600">{inscripciones.length}</div>
              <div className="text-sm text-blue-800">👥 Inscritos</div>
            </div>
            <div className="bg-green-50 p-4 rounded-lg text-center">
              <div className="text-2xl font-bold text-green-600">{parejas.length}</div>
              <div className="text-sm text-green-800">🏁 Parejas</div>
            </div>
            <div className="bg-yellow-50 p-4 rounded-lg text-center">
              <div className="text-2xl font-bold text-yellow-600">{pilotosDisponibles.length}</div>
              <div className="text-sm text-yellow-800">⏳ Disponibles</div>
            </div>
          </div>

          {/* Herramientas de generación */}
          <div className="mb-6 p-4 bg-gray-50 rounded-lg">
            <h4 className="text-lg font-medium mb-3">🛠️ Herramientas de Generación</h4>
            <div className="flex flex-wrap gap-2">
              <button 
                onClick={() => generarParejasTodas('aleatorio')}
                className="px-3 py-2 bg-purple-600 hover:bg-purple-700 text-white text-sm rounded-md transition-colors"
              >
                🎲 Generar Aleatorio
              </button>
              <button 
                onClick={() => generarParejasTodas('ranking')}
                className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm rounded-md transition-colors"
              >
                🏆 Generar por Ranking
              </button>
              {pilotosDisponibles.length >= 2 && (
                <button 
                  onClick={generarConDisponibles}
                  className="px-3 py-2 bg-green-600 hover:bg-green-700 text-white text-sm rounded-md transition-colors"
                >
                  ➕ Parejas con Disponibles
                </button>
              )}
              {parejas.length > 0 && (
                <button 
                  onClick={redistribuirTodas}
                  className="px-3 py-2 bg-orange-600 hover:bg-orange-700 text-white text-sm rounded-md transition-colors"
                >
                  🔄 Redistribuir Todas
                </button>
              )}
            </div>
          </div>

          {/* Lista de parejas editables */}
          <div className="mb-6">
            <div className="flex justify-between items-center mb-4">
              <h4 className="text-lg font-medium">👥 Parejas Configuradas</h4>
              <button 
                onClick={agregarPareja}
                className="px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm rounded-md transition-colors"
              >
                ➕ Agregar Pareja
              </button>
            </div>
            
            <div className="space-y-4">
              {parejas.map((pareja, index) => (
                <div key={pareja.id} className="border border-gray-200 rounded-lg p-4 bg-white">
                  <div className="flex justify-between items-start mb-3">
                    <input
                      type="text"
                      value={pareja.nombre}
                      onChange={(e) => editarPareja(pareja.id, 'nombre', e.target.value)}
                      className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder={`Pareja ${index + 1}`}
                    />
                    <button 
                      onClick={() => eliminarPareja(pareja.id)}
                      className="ml-2 px-2 py-2 bg-red-600 hover:bg-red-700 text-white text-sm rounded-md transition-colors"
                    >
                      🗑️
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
                    <select
                      value={pareja.piloto1}
                      onChange={(e) => editarPareja(pareja.id, 'piloto1', e.target.value)}
                      className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">Seleccionar Piloto 1</option>
                      {pilotoOptions(pareja.piloto1).map(piloto => (
                        <option key={piloto.name_psn} value={piloto.name_psn}>
                          {piloto.name_psn} ({piloto.discord_username})
                        </option>
                      ))}
                    </select>

                    <div className="text-center font-bold text-gray-500">VS</div>

                    <select
                      value={pareja.piloto2}
                      onChange={(e) => editarPareja(pareja.id, 'piloto2', e.target.value)}
                      className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">Seleccionar Piloto 2</option>
                      {pilotoOptions(pareja.piloto2).map(piloto => (
                        <option key={piloto.name_psn} value={piloto.name_psn}>
                          {piloto.name_psn} ({piloto.discord_username})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Validaciones por pareja */}
                  <div className="mt-2 space-y-1">
                    {!pareja.piloto1 && <div className="text-red-600 text-sm">⚠️ Falta Piloto 1</div>}
                    {!pareja.piloto2 && <div className="text-red-600 text-sm">⚠️ Falta Piloto 2</div>}
                    {pareja.piloto1 === pareja.piloto2 && pareja.piloto1 && (
                      <div className="text-red-600 text-sm">❌ No puede ser el mismo piloto</div>
                    )}
                  </div>
                </div>
              ))}

              {parejas.length === 0 && (
                <div className="text-center py-8 text-gray-500">
                  No hay parejas configuradas. Usa las herramientas de generación o agrega parejas manualmente.
                </div>
              )}
            </div>
          </div>

          {/* Pilotos disponibles */}
          {pilotosDisponibles.length > 0 && (
            <div className="mb-6 p-4 bg-yellow-50 rounded-lg">
              <h4 className="text-lg font-medium mb-3">⏳ Pilotos Sin Asignar ({pilotosDisponibles.length})</h4>
              <div className="flex flex-wrap gap-2">
                {pilotosDisponibles.map(piloto => (
                  <span 
                    key={piloto.name_psn} 
                    className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-yellow-200 text-yellow-800"
                  >
                    {piloto.name_psn}
                  </span>
                ))}
              </div>
              {pilotosDisponibles.length === 1 && (
                <div className="mt-2 text-sm text-yellow-700">
                  ⚠️ Queda un piloto sin pareja. Considera agregarlo como comodín o crear un trio.
                </div>
              )}
            </div>
          )}

          {/* Errores de validación */}
          {errors.length > 0 && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
              <h4 className="text-lg font-medium text-red-800 mb-2">❌ Errores de Configuración</h4>
              <ul className="space-y-1">
                {errors.map((error, index) => (
                  <li key={index} className="text-red-700 text-sm">• {error}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-6 border-t bg-gray-50">
          <div className="flex justify-between items-center">
            <div className="text-sm text-gray-600">
              {errors.length === 0 ? (
                <span className="text-green-600">✅ Configuración válida</span>
              ) : (
                <span className="text-red-600">❌ {errors.length} error(es) encontrado(s)</span>
              )}
            </div>
            
            <div className="flex gap-3">
              <button 
                onClick={onCancelar}
                className="px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white font-medium rounded-lg transition-colors"
              >
                ❌ Cancelar
              </button>
              <button 
                onClick={validarYGuardar}
                disabled={errors.length > 0}
                className={`px-4 py-2 font-medium rounded-lg transition-colors ${
                  errors.length > 0
                    ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    : 'bg-blue-600 hover:bg-blue-700 text-white'
                }`}
              >
                💾 {modo === 'crear' ? 'Crear' : 'Actualizar'} Configuración
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ModalConfiguracion;
