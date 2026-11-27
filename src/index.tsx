/// <reference types="@commercetools-frontend/application-config/client" />

import { createRoot } from 'react-dom/client';
import EntryPoint from './components/entry-point';

const container = document.getElementById('app');

if (!container) {
  throw new Error('Missing application root element.');
}

createRoot(container).render(<EntryPoint />);
