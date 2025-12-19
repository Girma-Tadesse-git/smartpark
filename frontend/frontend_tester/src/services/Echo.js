import Echo from 'laravel-echo';
import Pusher from 'pusher-js';

window.Pusher = Pusher;

const echo = new Echo({
  broadcaster: 'reverb',  // Changed from 'pusher' to 'reverb'
  key: import.meta.env.VITE_REVERB_APP_KEY || 'otkx7kzmkofkvu0tetxa',
  wsHost: import.meta.env.VITE_REVERB_HOST || 'localhost',
  wsPort: import.meta.env.VITE_REVERB_PORT || 6001,
  wssPort: import.meta.env.VITE_REVERB_PORT || 6001,
  forceTLS: (import.meta.env.VITE_REVERB_SCHEME ?? 'https') === 'https',
  enabledTransports: ['ws', 'wss'],
  // Remove cluster for Reverb
  //cluster: 'mt1', // This is for Pusher Cloud, not needed for Reverb
});

// Add connection event listeners for debugging
echo.connector.pusher.connection.bind('connected', () => {
  console.log('✅ Echo: Connected to Larvel Reverb');
});

echo.connector.pusher.connection.bind('disconnected', () => {
  console.log('❌ Echo: Disconnected from Laravel Reverb');
});

echo.connector.pusher.connection.bind('error', (error) => {
  console.error('⚠️ Echo: Connection error:', error);
});

export default echo;
