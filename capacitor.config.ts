import type { CapacitorConfig } from "@capacitor/cli";

// appId is permanent once the app is published to a store. It follows the reverse-DNS convention for
// getfiala.com (the intended domain); change it before the first upload if a different domain is used.
const config: CapacitorConfig = {
  appId: "com.getfiala.app",
  appName: "Fiala",
  webDir: "dist",
  // Pinch to enlarge, as in a browser. Capacitor turns it off by default.
  zoomEnabled: true,
  ios: {
    contentInset: "never",
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 600,
      backgroundColor: "#05090a",
      showSpinner: false,
    },
    LocalNotifications: {
      smallIcon: "ic_stat_fiala", // Android: a white shape in res/drawable, shown beside each reminder
      iconColor: "#0a7f72",
      // iPhone: show and sound a reminder that arrives while Fiala is open (the default only sets the icon badge).
      presentationOptions: ["banner", "list", "sound"],
    },
  },
};

export default config;
