import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'ao.cuidamais.estafetas',
  appName: 'cuida+ Estafetas',
  webDir: 'dist-estafeta',
  server: {
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
