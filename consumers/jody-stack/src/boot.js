// Boot entry: paints before React (plain DOM, like jody-app's boot painter), then loads the app.
import './boot.css';
import { paintBoot } from 'jody-kit/board/boot';

const boot = document.getElementById('boot');
paintBoot(boot, {
  v: 1,
  cam: { x: 0, y: 0, z: 1 },
  items: [
    { id: 'a', k: 'n', x: 40, y: 40, w: 200, h: 160, f: '#FFE88C', i: '#4D3A00', l: 'Loading board' },
    { id: 'b', k: 'c', x: 280, y: 40, w: 300, h: 200, l: 'Notes' },
  ],
});
boot.setAttribute('data-boot', 'painted');
performance.mark('boot-painted');
import('./main.jsx');
