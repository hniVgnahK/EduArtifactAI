interface BadgeProps {
  children: React.ReactNode;
  variant?: 'primary' | 'secondary' | 'tertiary' | 'neutral';
  size?: 'sm' | 'md';
  icon?: React.ReactNode;
  className?: string;
}

/**
 * Badge - Rounded pill component for labels and status indicators
 * 
 * Used for:
 * - Status indicators
 * - Category labels
 * - User badges
 * - Notification pills
 */
export default function Badge({ 
  children, 
  variant = 'primary', 
  size = 'md', 
  icon,
  className = '',
}: BadgeProps) {
  const variantClasses = {
    primary: 'bg-primary-fixed text-on-primary-container',
    secondary: 'bg-secondary-fixed text-on-secondary-container',
    tertiary: 'bg-tertiary-fixed text-on-tertiary-container',
    neutral: 'bg-surface-container-high text-on-surface-variant',
  };
  
  const sizeClasses = {
    sm: 'px-unit-sm py-unit-2xs text-label-sm',
    md: 'px-unit-md py-unit-xs text-label-md',
  };
  
  return (
    <span 
      className={`inline-flex items-center gap-unit-2xs rounded-full font-rubik font-bold tracking-wide ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
    >
      {icon && <span className="text-base">{icon}</span>}
      {children}
    </span>
  );
}
