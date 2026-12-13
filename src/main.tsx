import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register Vite PWA service worker for offline gym access & auto-updates
registerSW({immediate: true});

createRoot(document.getElementById('root')!).render(<App />);
