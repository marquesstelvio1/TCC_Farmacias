import { mergeConfig } from 'vite';
import { personaConfig } from './vite.shared';

export default mergeConfig(personaConfig('estafeta', 5176), {
  build: {
    outDir: 'dist-estafeta',
  },
});
