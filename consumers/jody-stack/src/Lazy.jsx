// A lazy chunk, like jody-app's settings and widgets. Its classes are only in the full CSS (app.css).
import './app.css';
import { Button } from 'jody-kit/primitives';

export default function Lazy() {
  return (
    <section data-lazy="loaded" className="tracking-[0.123em]">
      <Button variant="link">See all</Button>
    </section>
  );
}
