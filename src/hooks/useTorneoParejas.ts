import { useState, useEffect } from 'react';

export interface Pareja {
  id: number;
  nombre: string;
  piloto1: string;
  piloto2: string;
}

export interface ConfiguracionParejas {
  torneoId: string;
  fechaCreacion: string;
  fechaModificacion?: string;
  parejas: Pareja[];
  configuracion: {
    modoPuntaje: 'suma' | 'promedio';
    permitirCambios: boolean;
  };
}

export interface PuntajePareja extends Pareja {
  puntajeTotal: number;
  detalle: {
    [piloto: string]: number;
  };
}

export const useTorneoParejas = (torneoId: string) => {
  const [configuracion, setConfiguracion] = useState<ConfiguracionParejas | null>(null);

  useEffect(() => {
    // Cargar configuración guardada del localStorage
    const saved = localStorage.getItem(`torneo-parejas-${torneoId}`);
    if (saved) {
      try {
        setConfiguracion(JSON.parse(saved));
      } catch (error) {
        console.error('Error parsing parejas configuration:', error);
      }
    }
  }, [torneoId]);

  const calcularPuntosPiloto = (pilotoName: string, resultados: any[]): number => {
    if (!resultados) return 0;
    
    return resultados.reduce((total, carrera) => {
      const resultado = carrera.results?.find((r: any) => r.driver_name === pilotoName);
      return total + (resultado?.points || 0);
    }, 0);
  };

  const calcularPuntajesParejas = (resultados: any[]): PuntajePareja[] => {
    if (!configuracion?.parejas || !resultados) return [];

    return configuracion.parejas.map(pareja => {
      const puntosP1 = calcularPuntosPiloto(pareja.piloto1, resultados);
      const puntosP2 = calcularPuntosPiloto(pareja.piloto2, resultados);
      
      return {
        ...pareja,
        puntajeTotal: puntosP1 + puntosP2,
        detalle: {
          [pareja.piloto1]: puntosP1,
          [pareja.piloto2]: puntosP2
        }
      };
    }).sort((a, b) => b.puntajeTotal - a.puntajeTotal);
  };

  const guardarConfiguracion = (nuevasParejas: Pareja[]): void => {
    const configActualizada: ConfiguracionParejas = {
      torneoId,
      fechaCreacion: configuracion?.fechaCreacion || new Date().toISOString(),
      fechaModificacion: new Date().toISOString(),
      parejas: nuevasParejas,
      configuracion: {
        modoPuntaje: 'suma',
        permitirCambios: true
      }
    };
    
    localStorage.setItem(`torneo-parejas-${torneoId}`, JSON.stringify(configActualizada));
    setConfiguracion(configActualizada);
  };

  const actualizarConfiguracion = (nuevasParejas: Pareja[]): void => {
    if (!configuracion) return;
    
    const configActualizada = {
      ...configuracion,
      parejas: nuevasParejas,
      fechaModificacion: new Date().toISOString()
    };
    
    localStorage.setItem(`torneo-parejas-${torneoId}`, JSON.stringify(configActualizada));
    setConfiguracion(configActualizada);
  };

  const eliminarConfiguracion = (): void => {
    if (confirm('¿Estás seguro de eliminar toda la configuración de parejas?')) {
      localStorage.removeItem(`torneo-parejas-${torneoId}`);
      setConfiguracion(null);
    }
  };

  const validarConfiguracion = (parejas: Pareja[]): boolean => {
    // Todas las parejas tienen ambos pilotos
    const parejasCompletas = parejas.every(p => p.piloto1 && p.piloto2);
    
    // No hay pilotos duplicados
    const todosLosPilotos = parejas.flatMap(p => [p.piloto1, p.piloto2]);
    const pilotosUnicos = new Set(todosLosPilotos);
    const sinDuplicados = todosLosPilotos.length === pilotosUnicos.size;

    // No puede ser el mismo piloto en una pareja
    const sinAutoparejas = parejas.every(p => p.piloto1 !== p.piloto2);

    return parejasCompletas && sinDuplicados && sinAutoparejas;
  };

  return {
    tieneConfiguracion: !!configuracion,
    configuracion,
    calcularPuntajesParejas,
    guardarConfiguracion,
    actualizarConfiguracion,
    eliminarConfiguracion,
    validarConfiguracion
  };
};

// Utilidades para generación de parejas
export const shuffleArray = <T>(array: T[]): T[] => {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
};

export const generarParejas = (pilotos: any[], modo: 'aleatorio' | 'ranking' = 'aleatorio'): Pareja[] => {
  let pilotosOrdenados = [...pilotos];
  
  if (modo === 'ranking') {
    // Ordenar por puntos si está disponible
    pilotosOrdenados.sort((a, b) => (b.puntos || 0) - (a.puntos || 0));
  } else {
    pilotosOrdenados = shuffleArray(pilotosOrdenados);
  }
  
  const parejas: Pareja[] = [];
  
  for (let i = 0; i < pilotosOrdenados.length; i += 2) {
    if (pilotosOrdenados[i + 1]) {
      parejas.push({
        id: Date.now() + i,
        nombre: `Pareja ${Math.floor(i/2) + 1}`,
        piloto1: pilotosOrdenados[i].name_psn,
        piloto2: pilotosOrdenados[i + 1].name_psn
      });
    }
  }
  
  return parejas;
};
