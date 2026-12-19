import { createRoot } from 'react-dom/client';
import { App } from './App.jsx';

document.getElementById('boot').remove();
createRoot(document.getElementById('root')).render(<App />);
