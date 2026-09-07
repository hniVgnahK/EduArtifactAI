interface Button3DProps {
  children: React.ReactNode;
  variant?: 'primary' | 'secondary' | 'tertiary' | 'outline';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  onClick?: () => void;
  type?: 'button' | 'submit';
  disabled?: boolean;
  icon?: React.ReactNode;
  className?: string;
}

/**
 * Button3D - 3D Arcade button với tactile extrusion effect
 * 
 * Features:
 * - 6px bottom shadow extrusion (resting state)
 * - Hover: -1px translate up, shadow +1px
 * - Active: +4px translate down, shadow collapses
 * - Bouncy cubic-bezier animation
 */
export default function Button3D({
  children,
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  onClick,
  type = 'button',
  disabled = false,
  icon,
  className = '',
}: Button3DProps) {
  const baseClasses = 'inline-flex items-center justify-center gap-unit-xs font-rubik font-bold transition-all duration-150 ease-bouncy';
  
  const variantClasses = {
    primary: 'bg-primary-container hover:bg-primary text-on-primary shadow-[0_6px_0_#430796] hover:-translate-y-0.5 hover:shadow-[0_7px_0_#430796] active:translate-y-1 active:shadow-[0_1px_0_#430796]',
    secondary: 'bg-secondary-container hover:bg-secondary text-on-secondary shadow-[0_6px_0_#8c0053] hover:-translate-y-0.5 hover:shadow-[0_7px_0_#8c0053] active:translate-y-1 active:shadow-[0_1px_0_#8c0053]',
    tertiary: 'bg-tertiary-container hover:bg-tertiary text-on-tertiary shadow-[0_6px_0_#005236] hover:-translate-y-0.5 hover:shadow-[0_7px_0_#005236] active:translate-y-1 active:shadow-[0_1px_0_#005236]',
    outline: 'bg-surface-container-low hover:bg-surface-container text-on-surface border-2 border-outline-variant shadow-[0_4px_0_#ccc3d8] hover:-translate-y-0.5 active:translate-y-1 active:shadow-none',
  };
  
  const sizeClasses = {
    sm: 'px-unit-md py-unit-xs rounded-xl text-label-md',
    md: 'px-unit-lg py-unit-sm rounded-2xl text-label-lg',
    lg: 'px-unit-2xl py-unit-md rounded-2xl text-headline-sm',
  };
  
  const widthClass = fullWidth ? 'w-full' : '';
  const disabledClass = disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer';
  
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`${baseClasses} ${variantClasses[variant]} ${sizeClasses[size]} ${widthClass} ${disabledClass} ${className}`}
    >
      {icon && <span className="text-xl">{icon}</span>}
      {children}
    </button>
  );
}
