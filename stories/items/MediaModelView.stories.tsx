import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, within } from 'storybook/test';
import { ModelView } from 'jody-kit/media/model';
import { Box, gemUrl } from './_mediaArt';

const meta = { title: 'Items/ModelView', parameters: { layout: 'centered' } } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const Gem = ({ active = false, w = 360, h = 300 }: { active?: boolean; w?: number; h?: number }) => {
  const [url] = useState(gemUrl);
  return (
    <Box w={w} h={h}>
      <ModelView url={url} name="gem.obj" active={active} />
    </Box>
  );
};

/** A real OBJ built in the story and loaded through the OBJ loader. */
export const Idle: Story = { render: () => <Gem /> };
export const Active: Story = { render: () => <Gem active /> };
export const Small: Story = { render: () => <Gem w={200} h={160} /> };
export const Unsupported: Story = {
  render: () => (
    <Box w={360} h={200}>
      <ModelView url="blob:none" name="chair.fbx" />
    </Box>
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('This format is not supported')).toBeInTheDocument();
  },
};
export const LoadFails: Story = {
  render: () => (
    <Box w={360} h={200}>
      <ModelView url="data:text/plain;base64,AAAA" name="broken.stl" />
    </Box>
  ),
};
