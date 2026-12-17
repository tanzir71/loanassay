import type { ButtonHTMLAttributes } from 'react';

/** Full-width button for the applicant web app. Figma: "Mobile button" 6670:3695, Primary and Link. */
export function MobileButton({ variant = 'primary', className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'link' }) {
  return <button className={`la-mbtn la-mbtn--${variant} ${className}`} {...rest} />;
}
