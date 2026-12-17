import type { ButtonHTMLAttributes } from 'react';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger' };

export function Button({ variant = 'secondary', className = '', ...rest }: ButtonProps) {
  return <button className={`la-btn la-btn--${variant} ${className}`} {...rest} />;
}
