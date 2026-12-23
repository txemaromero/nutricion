import { registerRootComponent } from 'expo';

import { App } from './src/app/App';
// Defines the background task that looks for new food alerts (D-33): it must
// exist as soon as the bundle loads, also when Android starts the app only to run it.
import './src/services/alerts/alertsBackgroundCheck';

// registerRootComponent calls AppRegistry.registerComponent('main', () => App)
// and sets up the environment for both Expo Go and native builds.
registerRootComponent(App);
