import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.studyx.mobile',
  appName: 'StudyX',
  webDir: 'dist',
  android: {
    path: 'Android',
  },
  plugins: {
    // Marginile barelor de sistem le dă pluginul nostru SystemTheme (variabilele --sx-*),
    // ca interfața să treacă pe sub bare pe orice versiune de WebView.
    SystemBars: { insetsHandling: 'disable' },
    // Mementoul zilnic: pictograma albă din bara de notificări și culoarea accentului.
    LocalNotifications: { smallIcon: 'ic_stat_studyx', iconColor: '#5b5cf0' },
  },
};

export default config;
