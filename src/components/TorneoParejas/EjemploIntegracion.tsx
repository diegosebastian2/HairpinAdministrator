// Ejemplo de cómo integrar ConfiguradorParejas en la página de torneos
// Este archivo muestra cómo usar los componentes en cualquier página

"use client";

import React, { useState } from 'react';
import { useApi } from '@/hooks/useApi';
import { 
  ConfiguradorParejas, 
  TabsResultados,
  useTorneoParejas 
} from '@/components/TorneoParejas';

interface EjemploIntegracionProps {
  torneoId: string;
}

const EjemploIntegracion: React.FC<EjemploIntegracionProps> = ({ torneoId }) => {
  const [showResults, setShowResults] = useState(false);
  
  // Definir el tipo de torneo para que tenga la propiedad 'name'
  interface Torneo {
    name?: string;
    status?: string;
    // agrega otras propiedades si es necesario
  }
  // Obtener datos necesarios
  const { data: torneo } = useApi<Torneo>(`/api/tournaments/${torneoId}`);
  const { data: inscripciones } = useApi<any[]>(`/api/registrations?tournament=${torneoId}`);
  const { tieneConfiguracion } = useTorneoParejas(torneoId);

  return (
    <div className="torneo-detalle">
      {/* Header del torneo */}
      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">
          {torneo?.name || `Torneo ${torneoId}`}
        </h1>
        
        {/* Información básica */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="bg-blue-50 p-4 rounded-lg">
            <div className="text-lg font-semibold text-blue-800">
              {inscripciones?.length || 0}
            </div>
            <div className="text-sm text-blue-600">Pilotos Inscritos</div>
          </div>
          <div className="bg-green-50 p-4 rounded-lg">
            <div className="text-lg font-semibold text-green-800">
              {torneo?.status || 'Activo'}
            </div>
            <div className="text-sm text-green-600">Estado</div>
          </div>
          <div className="bg-purple-50 p-4 rounded-lg">
            <div className="text-lg font-semibold text-purple-800">
              {tieneConfiguracion ? 'Habilitado' : 'No configurado'}
            </div>
            <div className="text-sm text-purple-600">Modo Parejas</div>
          </div>
        </div>

        {/* Configurador de parejas - Solo para administradores */}
        <div className="border-t pt-4">
          <h3 className="text-lg font-medium text-gray-900 mb-3">
            ⚙️ Configuración de Parejas
          </h3>
          <ConfiguradorParejas 
            torneoId={torneoId}
            inscripciones={inscripciones || []}
          />
        </div>
      </div>

      {/* Navegación de resultados */}
      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-semibold text-gray-900">
            📊 Resultados del Torneo
          </h2>
          <button
            onClick={() => setShowResults(!showResults)}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
          >
            {showResults ? 'Ocultar' : 'Mostrar'} Resultados
          </button>
        </div>
        
        {showResults && (
          <TabsResultados
            torneoId={torneoId}
            individual={true}
            parejas={tieneConfiguracion}
            // TablaIndividual={TuComponenteTablaIndividual} // Conectar tu componente existente
          />
        )}
      </div>

      {/* Información adicional del torneo */}
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">
          ℹ️ Información del Torneo
        </h3>
        
        <div className="space-y-3 text-sm">
          <div>
            <span className="font-medium text-gray-700">ID:</span>
            <span className="ml-2 text-gray-600">{torneoId}</span>
          </div>
          <div>
            <span className="font-medium text-gray-700">Inscritos:</span>
            <span className="ml-2 text-gray-600">{inscripciones?.length || 0} pilotos</span>
          </div>
          <div>
            <span className="font-medium text-gray-700">Modo Parejas:</span>
            <span className={`ml-2 ${tieneConfiguracion ? 'text-green-600' : 'text-gray-600'}`}>
              {tieneConfiguracion ? '✅ Configurado' : '❌ No configurado'}
            </span>
          </div>
          {tieneConfiguracion && (
            <div className="mt-4 p-3 bg-green-50 rounded-lg">
              <div className="text-green-800 text-sm">
                ✨ Este torneo tiene configuración de parejas habilitada. 
                Los resultados se mostrarán tanto individualmente como por parejas.
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default EjemploIntegracion;

/* 
INSTRUCCIONES DE USO:

1. **En cualquier página de torneo**, importa y usa así:

```tsx
import { ConfiguradorParejas, TabsResultados } from '@/components/TorneoParejas';

// Dentro de tu componente:
<ConfiguradorParejas 
  torneoId="123"
  inscripciones={inscripciones}
/>

<TabsResultados
  torneoId="123"
  individual={true}
  parejas={true}
  TablaIndividual={TuComponenteExistente}
/>
```

2. **En la página de torneos principal** (page.tsx), puedes agregar:

```tsx
// En la modal de standings o donde muestres resultados
{tieneConfiguracion && (
  <TabsResultados
    torneoId={tournament.id}
    individual={true}
    parejas={true}
  />
)}
```

3. **Para administradores**, agrega el configurador en el panel de admin:

```tsx
// Solo mostrar para admins
{isAdmin && (
  <ConfiguradorParejas 
    torneoId={tournament.id}
    inscripciones={inscripciones}
  />
)}
```

NOTAS:
- La configuración se guarda en localStorage por torneo
- No requiere cambios en backend ni base de datos
- Es completamente opcional por torneo
- Se integra con tu sistema de resultados existente
*/
