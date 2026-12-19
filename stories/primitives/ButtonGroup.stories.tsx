import type { Meta, StoryObj } from '@storybook/react-vite';
import { AlignCenter, AlignLeft, AlignRight } from 'lucide-react';
import { Button, ButtonGroup, IconButton } from 'jody-kit/primitives';

const meta = { title: 'Primitives/ButtonGroup', component: ButtonGroup } satisfies Meta<typeof ButtonGroup>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Attached: Story = {
  render: () => (
    <div className="flex flex-col gap-4">
      <ButtonGroup aria-label="Actions">
        <Button variant="outline">Day</Button>
        <Button variant="outline">Week</Button>
        <Button variant="outline">Month</Button>
      </ButtonGroup>
      <ButtonGroup aria-label="Alignment">
        <IconButton label="Align left" shape="squircle" variant="outline" size={32}>
          <AlignLeft size={16} aria-hidden />
        </IconButton>
        <IconButton label="Align center" shape="squircle" variant="outline" size={32}>
          <AlignCenter size={16} aria-hidden />
        </IconButton>
        <IconButton label="Align right" shape="squircle" variant="outline" size={32}>
          <AlignRight size={16} aria-hidden />
        </IconButton>
      </ButtonGroup>
    </div>
  ),
};
export const Separate: Story = {
  render: () => (
    <ButtonGroup attached={false} aria-label="Actions">
      <Button variant="ghost">Cancel</Button>
      <Button variant="ink" shape="pill">
        Save
      </Button>
    </ButtonGroup>
  ),
};
export const Vertical: Story = {
  render: () => (
    <ButtonGroup orientation="vertical" aria-label="Stack">
      <Button variant="outline">One</Button>
      <Button variant="outline">Two</Button>
      <Button variant="outline">Three</Button>
    </ButtonGroup>
  ),
};
