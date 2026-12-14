import { createRoot } from 'react-dom/client';
import { RouterProvider, createHashHistory } from '@tanstack/react-router';
import { getRouter } from '../src/router';
// Endereços com # (ex.: /#/vistoria/123): o F5 sempre abre index.html, mesmo em Nginx sem regras.
const router = getRouter(createHashHistory());
const element = document.getElementById('app');
if (element) createRoot(element).render(<RouterProvider router={router} />);
