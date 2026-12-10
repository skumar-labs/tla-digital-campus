import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter } from 'react-router';
import { App } from '@/app/App';
import { campusService, campusStore, clock, personaStore } from '@/app/campus';
import { routes } from '@/app/routes';
import './index.css';

const router = createBrowserRouter(routes);
const root = document.getElementById('root');
if (!root) throw new Error('Root element #root not found');

createRoot(root).render(
  <StrictMode>
    <App campus={{ campusStore, personaStore, service: campusService, clock }} router={router} />
  </StrictMode>,
);
