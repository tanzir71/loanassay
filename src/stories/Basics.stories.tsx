import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '../components';

const meta: Meta<typeof Button> = { title: 'Components/Button', component: Button, args: { children: 'Create case' } };
export default meta;
type S = StoryObj<typeof Button>;
export const Primary: S = { args: { variant: 'primary' } };
export const Secondary: S = { args: { variant: 'secondary', children: 'Request documents' } };
export const Ghost: S = { args: { variant: 'ghost', children: 'Customize metrics' } };
export const Danger: S = { args: { variant: 'danger', children: 'Reject' } };
