// Exportar todos los componentes de TorneoParejas
export { default as ConfiguradorParejas } from './ConfiguradorParejas';
export { default as ModalConfiguracion } from './ModalConfiguracion';
export { default as TablaParejas } from './TablaParejas';
export { default as TabsResultados } from './TabsResultados';

// Re-exportar tipos y hooks relacionados
export type { 
  Pareja, 
  ConfiguracionParejas, 
  PuntajePareja 
} from '../../hooks/useTorneoParejas';

export { 
  useTorneoParejas, 
  generarParejas, 
  shuffleArray 
} from '../../hooks/useTorneoParejas';
