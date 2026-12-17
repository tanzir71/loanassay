import { createRoot } from 'react-dom/client';
import '../tokens.css';
import '../components/components.css';
import { IndustryPage } from './IndustryPage';
import { industries } from './industries';
const page = industries.find(({ slug }) => location.pathname.includes('/industries/' + slug + '/'))!;
createRoot(document.getElementById('root')!).render(<IndustryPage page={page} />);
