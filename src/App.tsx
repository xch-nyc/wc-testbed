import { DeepLinks } from './components/DeepLinks';
import { Log } from './components/Log';
import { Methods } from './components/Methods';
import { Pairing } from './components/Pairing';
import { Report } from './components/Report';
import { Session } from './components/Session';
import { Settings } from './components/Settings';
import { Variables } from './components/Variables';
import { useTestbed } from './useTestbed';

export function App() {
  const tb = useTestbed();
  return (
    <>
      <header>
        <h1>WalletConnect Testbed</h1>
        <span className="muted">
          dApp-side test panel for Chia wallets ·{' '}
          {tb.session ? (
            <span className="ok">connected to {tb.session.peer.metadata.name}</span>
          ) : (
            'not connected'
          )}
        </span>
        <span className="spacer" />
        <a href="https://github.com/xch-nyc/wc-testbed" target="_blank" rel="noreferrer">
          source
        </a>
      </header>
      <main>
        <div className="col">
          <Settings tb={tb} />
          <Pairing tb={tb} />
          <Session tb={tb} />
          <Variables tb={tb} />
        </div>
        <div className="col wide">
          <Methods tb={tb} />
          <DeepLinks tb={tb} />
          <Report tb={tb} />
          <Log tb={tb} />
        </div>
      </main>
    </>
  );
}
