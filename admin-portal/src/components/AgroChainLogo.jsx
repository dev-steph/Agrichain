// Matches the Flutter app logo: agriculture icon on accent (#F9A825) circle with primary (#1B5E20) icon color.
import './AgroChainLogo.css';

export default function AgroChainLogo({ variant = 'sidebar', showText = true }) {
  const isLogin = variant === 'login';

  return (
    <div className={`agro-logo agro-logo-${variant}`}>
      {isLogin ? (
        <div className="agro-logo-mark-wrap">
          <div className="agro-logo-mark">
            <span className="material-symbols-outlined">agriculture</span>
          </div>
        </div>
      ) : (
        <div className="agro-logo-mark">
          <span className="material-symbols-outlined">agriculture</span>
        </div>
      )}
      {showText && <span className="agro-logo-text">AgroChain</span>}
    </div>
  );
}
