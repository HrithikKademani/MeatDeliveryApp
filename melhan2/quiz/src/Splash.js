import React, { useEffect } from 'react';
import './Splash.css';
import logo from './logo1.png';

const Splash = ({ duration = 1800, onFinish }) => {
  const [exiting, setExiting] = React.useState(false);
  const exitDuration = 380; // should match CSS transition
  const timersRef = React.useRef([]);

  useEffect(() => {
    const showTimer = setTimeout(() => {
      startExit();
    }, Math.max(200, duration));

    timersRef.current.push(showTimer);
    return () => {
      timersRef.current.forEach(t => clearTimeout(t));
      timersRef.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startExit = () => {
    if (exiting) return;
    setExiting(true);
    const t = setTimeout(() => {
      onFinish && onFinish();
    }, exitDuration);
    timersRef.current.push(t);
  };

  const handleSkip = () => {
    startExit();
  };

  return (
    <div className={`splash-overlay ${exiting ? 'exiting' : ''}`} role="dialog" aria-label="Splash screen" onClick={handleSkip}>
      <div className={`splash-content ${exiting ? 'exiting' : ''}`} onClick={(e) => e.stopPropagation()}>
        <div className="splash-logo" aria-hidden>
          <img src={logo} alt="NBC logo" className="splash-svg" />
        </div>

        <h1 className="splash-title">NBC</h1>

        <div className="splash-loader" aria-hidden>
          <div className="loader-bar" aria-hidden></div>
        </div>

        <button className="splash-skip" onClick={handleSkip} aria-label="Skip splash">Skip</button>
      </div>
    </div>
  );
};

export default Splash;
