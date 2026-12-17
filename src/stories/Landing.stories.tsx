import type { Meta, StoryObj } from '@storybook/react-vite';
import { Landing } from '../landing/Landing';

const meta: Meta<typeof Landing> = {
  title: 'Pages/Landing',
  component: Landing,
  args: { libraryUrl: './' },
  render: (args) => <Landing key={args.initialLocale} {...args} />,
  parameters: { layout: 'fullscreen' },
};
export default meta;
export const English: StoryObj<typeof Landing> = { args: { initialLocale: 'en' } };
export const Bangla: StoryObj<typeof Landing> = { args: { initialLocale: 'bn' } };
