import OfflineStatus from '../OfflineStatus';

export default function Header() {
  return (
    <header className="band apphd">
      <div className="wrap">
        <div className="brand">
          <img src="/icon-96.png" width={42} height={42} alt="" className="logo" />
          <h1>CricScorer</h1>
          <span className="tag">Best for offline scoring</span>
          <OfflineStatus />
          <button className="btn signin" type="button" disabled title="Coming soon">Sign in</button>
        </div>
      </div>
    </header>
  );
}
