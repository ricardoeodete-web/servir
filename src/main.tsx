import React from 'react';
import ReactDOM from 'react-dom/client';
import { AppProvider } from './store/AppStore';
import { App } from './App';
import './styles.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppProvider>
      <App />
    </AppProvider>
  </React.StrictMode>,
);

// Registra o Service Worker para PWA (funciona offline e permite instalação)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).then(
      (registration) => {
        console.log('SW registrado com sucesso:', registration.scope);
      },
      (error) => {
        console.log('Falha ao registrar SW:', error);
      },
    );
  });
}
