# 🏁 Sistema de Parejas para Torneos - Documentación

## 📋 Descripción

Sistema frontend para configurar y mostrar resultados por parejas en torneos específicos, sin modificar backend ni base de datos.

## 🎯 Características

- ✅ **Sin cambios en backend/DB** - Todo manejado en frontend
- ✅ **Por torneo específico** - Configuración independiente por torneo
- ✅ **Generación automática** - Parejas aleatorias o por ranking
- ✅ **Edición completa** - Modificar parejas después de crear
- ✅ **Validación inteligente** - Sin duplicados ni autoparejas
- ✅ **Resultados duales** - Individual + Parejas en pestañas
- ✅ **Persistencia local** - Configuración guardada en localStorage

## 🏗️ Estructura de Archivos

```
frontend/src/
├── hooks/
│   └── useTorneoParejas.ts          # Hook principal con lógica
├── components/TorneoParejas/
│   ├── index.ts                     # Exportaciones
│   ├── ConfiguradorParejas.tsx      # Componente principal
│   ├── ModalConfiguracion.tsx       # Modal crear/editar
│   ├── TablaParejas.tsx            # Tabla de resultados
│   ├── TabsResultados.tsx          # Pestañas Individual/Parejas
│   └── EjemploIntegracion.tsx      # Ejemplo de uso
└── data/torneos-parejas/           # (Opcional) archivos JSON
```

## 🚀 Uso Rápido

### 1. Importar componentes
```tsx
import { 
  ConfiguradorParejas, 
  TabsResultados, 
  useTorneoParejas 
} from '@/components/TorneoParejas';
```

### 2. Configurador (para administradores)
```tsx
<ConfiguradorParejas 
  torneoId="123"
  inscripciones={inscripciones}
/>
```

### 3. Resultados con pestañas
```tsx
<TabsResultados
  torneoId="123"
  individual={true}
  parejas={true}
  TablaIndividual={TuComponenteExistente}
/>
```

## 📖 API de Componentes

### ConfiguradorParejas

```tsx
interface ConfiguradorParejasProps {
  torneoId: string;           // ID del torneo
  inscripciones: any[];       // Array de pilotos inscritos
  className?: string;         // Clases CSS adicionales
}
```

**Estados:**
- Sin configuración: Muestra botón "Configurar Parejas"
- Con configuración: Muestra resumen + botones "Editar" y "Eliminar"

### TabsResultados

```tsx
interface TabsResultadosProps {
  torneoId: string;           // ID del torneo
  individual?: boolean;       // Mostrar pestaña individual (default: true)
  parejas?: boolean;          // Mostrar pestaña parejas (default: false)
  className?: string;         // Clases CSS adicionales
  TablaIndividual?: React.ComponentType<any>; // Tu componente de tabla individual
}
```

### TablaParejas

```tsx
interface TablaParejas {
  puntajes: PuntajePareja[]; // Array de puntajes calculados
  loading?: boolean;         // Estado de carga
  className?: string;        // Clases CSS adicionales
}
```

### useTorneoParejas Hook

```tsx
const {
  tieneConfiguracion,        // boolean: ¿Tiene parejas configuradas?
  configuracion,             // ConfiguracionParejas | null
  calcularPuntajesParejas,   // (resultados: any[]) => PuntajePareja[]
  guardarConfiguracion,      // (parejas: Pareja[]) => void
  actualizarConfiguracion,   // (parejas: Pareja[]) => void
  eliminarConfiguracion,     // () => void
  validarConfiguracion       // (parejas: Pareja[]) => boolean
} = useTorneoParejas(torneoId);
```

## 🔧 Integración en Proyecto Existente

### En página de torneos (torneos/page.tsx)

```tsx
// 1. Importar en el componente principal
import { ConfiguradorParejas, TabsResultados } from '@/components/TorneoParejas';

// 2. En la modal de standings, reemplazar tabla individual
function TournamentStandingsModal({ tournament, races, drivers, driverTournaments, onClose }) {
  return (
    <div>
      {/* Configurador para administradores */}
      {isAdmin && (
        <div className="mb-6">
          <ConfiguradorParejas 
            torneoId={tournament.id.toString()}
            inscripciones={driverTournaments || []}
          />
        </div>
      )}

      {/* Resultados con pestañas */}
      <TabsResultados
        torneoId={tournament.id.toString()}
        individual={true}
        parejas={true}
        TablaIndividual={() => (
          <div className="overflow-x-auto">
            {/* Tu tabla individual existente */}
          </div>
        )}
      />
    </div>
  );
}
```

### Para mostrar solo en torneos específicos

```tsx
// Verificar si el torneo tiene parejas configuradas
const { tieneConfiguracion } = useTorneoParejas(tournament.id.toString());

// Solo mostrar opción de parejas si está configurado
<TabsResultados
  torneoId={tournament.id.toString()}
  individual={true}
  parejas={tieneConfiguracion}
  TablaIndividual={TuTablaIndividual}
/>
```

## 💾 Estructura de Datos

### Configuración (localStorage)
```json
{
  "torneoId": "123",
  "fechaCreacion": "2025-09-08T10:00:00.000Z",
  "fechaModificacion": "2025-09-08T11:30:00.000Z",
  "parejas": [
    {
      "id": 1694168400000,
      "nombre": "Team Thunder",
      "piloto1": "diego_psn",
      "piloto2": "carlos_psn"
    }
  ],
  "configuracion": {
    "modoPuntaje": "suma",
    "permitirCambios": true
  }
}
```

### Puntajes Calculados
```typescript
interface PuntajePareja {
  id: number;
  nombre: string;
  piloto1: string;
  piloto2: string;
  puntajeTotal: number;
  detalle: {
    [piloto: string]: number;
  };
}
```

## 🎨 Personalización

### Estilos CSS
Los componentes usan Tailwind CSS. Para personalizar:

```tsx
<ConfiguradorParejas 
  className="custom-configurador"
  torneoId="123"
  inscripciones={inscripciones}
/>
```

### Algoritmos de generación
```tsx
// En useTorneoParejas.ts
export const generarParejas = (pilotos: any[], modo: 'aleatorio' | 'ranking') => {
  // Personalizar lógica de generación aquí
};
```

## 🔍 Validaciones

### Automáticas
- ✅ Parejas completas (ambos pilotos)
- ✅ Sin pilotos duplicados
- ✅ Sin autoparejas (mismo piloto dos veces)
- ✅ Nombres únicos de parejas

### Feedback Visual
- 🔴 Errores en tiempo real
- 🟡 Warnings para situaciones especiales
- 🟢 Confirmación de configuración válida

## 🐛 Solución de Problemas

### Error: "No hay inscripciones"
**Causa:** El array `inscripciones` está vacío o mal formateado.
**Solución:** Verificar que `inscripciones` contenga objetos con `name_psn`.

### Error: "No se pueden calcular puntajes"
**Causa:** Los datos de carreras no tienen el formato esperado.
**Solución:** Verificar que `carreras` sea un array con resultados válidos.

### Configuración no se guarda
**Causa:** localStorage bloqueado o lleno.
**Solución:** Verificar permisos de navegador y espacio disponible.

## 🚀 Próximas Mejoras

- [ ] Exportar configuración a JSON
- [ ] Importar parejas desde CSV
- [ ] Modo "draft" para formar parejas
- [ ] Estadísticas avanzadas por pareja
- [ ] Historial de cambios
- [ ] Notificaciones por email

## 📞 Soporte

Para dudas o problemas con la implementación:
1. Revisar esta documentación
2. Verificar console del navegador para errores
3. Confirmar que los datos de entrada son correctos
4. Comprobar que el torneo existe y tiene inscripciones

---

*Sistema implementado sin modificaciones de backend - 100% frontend* ✨
