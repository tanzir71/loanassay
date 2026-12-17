import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './tokens.css';
import './components/components.css';
import { Landing } from './landing/Landing';

const lang = new URLSearchParams(location.search).get('lang') === 'bn' ? 'bn' : 'en';
document.documentElement.lang = lang;

function updateLanguage(locale: string) {
  document.documentElement.lang = locale;
  const url = new URL(window.location.href);
  url.searchParams.set('lang', locale);
  history.replaceState(history.state, '', url);
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Landing initialLocale={lang} onLocaleChange={updateLanguage} />
  </StrictMode>,
);
