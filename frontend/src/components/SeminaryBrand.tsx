import seminaryLogo from '../assets/seminary-logo.webp';

import './SeminaryBrand.css';

export function SeminaryBrand() {
  return (
    <div className="seminary-brand">
      <img
        className="seminary-brand__logo"
        src={seminaryLogo}
        alt=""
        width={334}
        height={410}
      />

      <p className="seminary-brand__name">
        Екатеринбургская духовная семинария
      </p>
    </div>
  );
}