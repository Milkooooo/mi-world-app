import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles/app.css';

function mount() {
  let el = document.getElementById('miApp');
  if (!el) {
    el = document.createElement('div');
    el.id = 'miApp';
    document.body.appendChild(el);
  }
  el.classList.add('app');
  createRoot(el).render(<App />);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
else mount();
