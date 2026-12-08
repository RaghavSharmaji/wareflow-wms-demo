import wareflowLogo from '../assets/wareflow-logo.png';
import wareflowMark from '../assets/wareflow-mark.png';
import './BrandLogo.css';

export function BrandLogo({
  variant = 'full',
  surface = 'light',
  size = 'md',
  className = '',
  alt = 'WareFlow — Warehouse Management System',
}) {
  const isMark = variant === 'mark';
  return (
    <span
      className={`wf-brand-logo wf-brand-${variant} wf-brand-${surface} wf-brand-${size} ${className}`.trim()}
    >
      <img src={isMark ? wareflowMark : wareflowLogo} alt={alt} />
    </span>
  );
}

export default BrandLogo;
