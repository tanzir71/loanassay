import type { StorybookConfig } from '@storybook/react-vite';

const config: StorybookConfig = {
  stories: ['../src/**/*.stories.@(ts|tsx)'],
  framework: { name: '@storybook/react-vite', options: {} },
  core: { disableTelemetry: true },
  storySorts: [{ order: ['Foundations', 'Components', 'Data display', 'Workflows', 'Pages'] }],
};
export default config;
