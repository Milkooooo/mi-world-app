import { createRoot } from 'react-dom/client';
import { App } from './App';
import { RootBoundary } from './components/RootBoundary';
import { launch } from './motion/launch';
import './styles/app.css';
import './styles/cards.css';
import './styles/shelves.css';
import './styles/scene.css';
import './styles/unfold.css';
import './styles/pack.css';
import './styles/touches.css';
import './styles/fx.css';
import './styles/manner.css';

function mount() {
  let el = document.getElementById('miApp');
  if (!el) {
    el = document.createElement('div');
    el.id = 'miApp';
    document.body.appendChild(el);
  }
  el.classList.add('app');
  launch();
  createRoot(el).render(<RootBoundary><App /></RootBoundary>);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
else mount();
