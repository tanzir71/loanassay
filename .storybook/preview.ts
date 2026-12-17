import type { Preview } from '@storybook/react-vite';
import '../src/tokens.css';
import '../src/components/components.css';

const preview: Preview = {
  parameters: {
    layout: 'padded',
    backgrounds: { default: 'canvas', values: [{ name: 'canvas', value: '#f2f4f6' }, { name: 'white', value: '#ffffff' }] },
  },
};
export default preview;
