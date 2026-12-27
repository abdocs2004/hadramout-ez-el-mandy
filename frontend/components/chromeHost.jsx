import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { Footer, Header, TabBar } from './Chrome';

const roots = {};
const rootFor = (id) => (roots[id] ||= createRoot(document.getElementById(id)));

export function renderChrome(path, settings) {
  flushSync(() => {
    rootFor('hdr').render(<Header path={path} />);
    rootFor('tabbar').render(<TabBar path={path} />);
    rootFor('footer').render(<Footer settings={settings} />);
  });
}
