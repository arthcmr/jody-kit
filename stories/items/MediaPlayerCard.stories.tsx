import type { Meta, StoryObj } from '@storybook/react-vite';
import { PlayerCard, type PlayerItem } from 'jody-kit/items';
import { Box } from './_mediaArt';

const item = (kind: 'spotify' | 'youtube'): PlayerItem => ({
  id: 'p',
  type: 'player',
  x: 0,
  y: 0,
  w: 380,
  h: 400,
  data: { kind },
});
// a static placeholder instead of a remote embed
const placeholder = (src: string) => (
  <div
    data-jk-part="frame"
    style={{
      display: 'grid',
      placeItems: 'center',
      background: 'linear-gradient(160deg, #2a2a2a, #121212)',
      color: 'rgb(255 255 255 / 0.6)',
      fontSize: 13,
    }}
  >
    Embed placeholder ({src.length} chars)
  </div>
);

const meta = { title: 'Items/PlayerCard', parameters: { layout: 'centered' } } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Spotify: Story = {
  render: () => (
    <Box w={380} h={400}>
      <PlayerCard item={item('spotify')} src="x:placeholder" renderFrame={placeholder} />
    </Box>
  ),
};
export const YouTube: Story = {
  render: () => (
    <Box w={380} h={400}>
      <PlayerCard item={item('youtube')} src="x:placeholder" renderFrame={placeholder} />
    </Box>
  ),
};
/** Empty: no `src`, so nothing remote is rendered. */
export const NoSource: Story = {
  render: () => (
    <Box w={380} h={400}>
      <PlayerCard item={item('spotify')} />
    </Box>
  ),
};
export const Small: Story = {
  render: () => (
    <Box w={260} h={160}>
      <PlayerCard item={item('youtube')} src="x:placeholder" renderFrame={placeholder} />
    </Box>
  ),
};

/** D-122: a player that is deleted or archived drops its frame, so playback stops. */
export const Stopped: Story = {
  render: () => (
    <Box w={380} h={400}>
      <PlayerCard item={item('spotify')} src="x:placeholder" renderFrame={placeholder} stopped />
    </Box>
  ),
};
