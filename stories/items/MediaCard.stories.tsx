import type { Meta, StoryObj } from '@storybook/react-vite';
import { lazy, useState } from 'react';
import { expect, screen, userEvent, waitFor, within } from 'storybook/test';
import { MediaCard, type MediaData, type ModelRenderProps } from 'jody-kit/items';
import { mockApi } from '../../src/board/react/mockApi';
import { Box, PEAKS, art, gemUrl, mediaItem, wavUrl } from './_mediaArt';

const ModelView = lazy(() => import('jody-kit/media/model').then((m) => ({ default: m.ModelView })));
const renderModel = (p: ModelRenderProps) => <ModelView {...p} />;

function Card({
  data,
  w = 380,
  h = 320,
  selected = false,
  ...props
}: { data: MediaData; w?: number; h?: number; selected?: boolean } & Partial<React.ComponentProps<typeof MediaCard>>) {
  const item = mediaItem(data, { w, h });
  return (
    <Box w={w} h={h}>
      <MediaCard item={item} api={mockApi(item, { selected })} renderModel={renderModel} {...props} />
    </Box>
  );
}

const meta = { title: 'Items/MediaCard', parameters: { layout: 'centered' } } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Image: Story = {
  render: () => (
    <Card
      data={{
        kind: 'image',
        name: 'harbor-at-dawn.png',
        url: art(200, 'Harbor at dawn'),
        size: 1_240_000,
        aw: 1600,
        ah: 1000,
      }}
      h={284}
    />
  ),
};
export const ImageTall: Story = {
  render: () => (
    <Card
      data={{ kind: 'image', name: 'fern.png', title: 'Fern study', url: art(120, 'Fern', 800, 1200), size: 880_000 }}
      h={560}
    />
  ),
};
export const Video: Story = {
  render: () => (
    <Card
      data={{
        kind: 'video',
        name: 'walkthrough.mp4',
        url: 'data:video/mp4;base64,',
        thumb: art(280, 'Walkthrough'),
        dur: 94,
        size: 14_800_000,
      }}
      h={284}
    />
  ),
};
export const Audio: Story = {
  render: () => (
    <Card
      data={{ kind: 'audio', name: 'interview.m4a', url: wavUrl(), dur: 184, peaks: PEAKS, size: 2_900_000 }}
      h={150}
    />
  ),
};
export const AudioNoPeaks: Story = {
  render: () => <Card data={{ kind: 'audio', name: 'room-tone.wav', url: wavUrl(), dur: 12 }} h={150} />,
};
export const VoiceNote: Story = {
  render: () => (
    <Card
      data={{
        kind: 'audio',
        name: 'voice.webm',
        voice: true,
        url: wavUrl(),
        dur: 9,
        peaks: PEAKS,
        text: 'Remind me to send the revised proposal to the Sample Studio team before Friday.',
      }}
      h={210}
    />
  ),
};
export const VoiceNoWords: Story = {
  render: () => <Card data={{ kind: 'audio', name: 'voice.webm', voice: true, url: wavUrl(), dur: 3 }} h={180} />,
};
export const Recording: Story = {
  render: () => (
    <Card
      data={{
        kind: 'recording',
        name: 'checkout-flow.webm',
        title: 'Checkout flow',
        url: 'data:video/webm;base64,',
        thumb: art(340, 'Recording'),
        dur: 142,
        size: 9_100_000,
        marks: 4,
        notes: 'Marks at 0:12, 0:41, 1:05 and 1:58.',
      }}
      onCopyForAI={() => {}}
      onDownloadBundle={() => {}}
      h={284}
    />
  ),
};
export const Pdf: Story = {
  render: () => (
    <Card
      data={{
        kind: 'pdf',
        name: 'proposal.pdf',
        url: 'data:application/pdf;base64,JVBERi0xLjQKMSAwIG9iajw8L1R5cGUvQ2F0YWxvZy9QYWdlcyAyIDAgUj4+ZW5kb2JqCjIgMCBvYmo8PC9UeXBlL1BhZ2VzL0tpZHNbMyAwIFJdL0NvdW50IDE+PmVuZG9iagozIDAgb2JqPDwvVHlwZS9QYWdlL1BhcmVudCAyIDAgUi9NZWRpYUJveFswIDAgMjAwIDIwMF0+PmVuZG9iagp0cmFpbGVyPDwvUm9vdCAxIDAgUj4+CiUlRU9G',
        size: 310_000,
      }}
      h={440}
    />
  ),
};
/** D-115: a PDF selected on its own scrolls and works inside; here it is selected, so no cover is over it. */
export const PdfSelected: Story = {
  render: () => (
    <Card
      data={{
        kind: 'pdf',
        name: 'proposal.pdf',
        url: 'data:application/pdf;base64,JVBERi0xLjQKJSVFT0Y=',
        size: 310_000,
      }}
      h={440}
      selected
    />
  ),
};
export const Model: Story = {
  render: () => <Card data={{ kind: 'model', name: 'gem.obj', url: gemUrl(), size: 4_200 }} h={380} />,
};
export const ModelUnsupported: Story = {
  render: () => <Card data={{ kind: 'model', name: 'chair.fbx', url: 'blob:none', size: 52_000 }} h={380} />,
};
export const ModelWithoutRenderer: Story = {
  render: () => <Card data={{ kind: 'model', name: 'gem.obj', url: 'blob:none' }} h={240} renderModel={undefined} />,
};

const FILES: [string, string][] = [
  ['brief.docx', 'Word document'],
  ['budget.xlsx', 'Spreadsheet'],
  ['pitch.pptx', 'Slides'],
  ['scan.pdf', 'PDF as file'],
  ['assets.zip', 'Archive'],
];
export const File: Story = {
  render: () => <Card data={{ kind: 'file', name: 'assets.zip', size: 18_000_000 }} w={320} h={120} />,
};
export const FileKinds: Story = {
  render: () => (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 320px)', gap: 16 }}>
      {FILES.map(([name, title]) => (
        <Card key={name} data={{ kind: 'file', name, title, size: 240_000 }} w={320} h={120} />
      ))}
    </div>
  ),
};

export const Loading: Story = { render: () => <Card data={{ kind: 'image', name: 'harbor.png' }} h={284} /> };
export const Missing: Story = {
  render: () => <Card data={{ kind: 'image', name: 'harbor.png', url: null, thumb: art(30, 'Harbor') }} h={284} />,
};
export const MissingNoThumb: Story = {
  render: () => <Card data={{ kind: 'pdf', name: 'proposal.pdf', url: null }} h={240} />,
};
export const ErrorState: Story = {
  render: () => <Card data={{ kind: 'image', name: 'harbor.png', url: 'blob:gone', status: 'error' }} h={284} />,
};
export const BrokenImage: Story = {
  render: () => <Card data={{ kind: 'image', name: 'harbor.png', url: 'data:image/png;base64,AAAA' }} h={284} />,
};

export const SelectedWithPort: Story = {
  render: () => (
    <Card
      data={{ kind: 'image', name: 'harbor.png', url: art(200, 'Harbor'), size: 1_200_000 }}
      h={284}
      selected
      onConnectStart={() => {}}
    />
  ),
};

export const AllKinds: Story = {
  parameters: { layout: 'padded' },
  render: () => (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' }}>
      <Card data={{ kind: 'image', name: 'harbor.png', url: art(200, 'Harbor'), size: 1_240_000 }} h={284} />
      <Card
        data={{
          kind: 'video',
          name: 'walkthrough.mp4',
          url: 'data:video/mp4;base64,',
          thumb: art(280, 'Walkthrough'),
          dur: 94,
          size: 14_800_000,
        }}
        h={284}
      />
      <Card
        data={{ kind: 'audio', name: 'interview.m4a', url: wavUrl(), dur: 184, peaks: PEAKS, size: 2_900_000 }}
        h={150}
      />
      <Card
        data={{
          kind: 'audio',
          name: 'voice.webm',
          voice: true,
          url: wavUrl(),
          dur: 9,
          peaks: PEAKS,
          text: 'Remind me to send the revised proposal on Friday.',
        }}
        h={210}
      />
      <Card data={{ kind: 'model', name: 'gem.obj', url: gemUrl() }} h={300} />
      <Card data={{ kind: 'file', name: 'budget.xlsx', size: 240_000 }} w={320} h={120} />
      <Card data={{ kind: 'image', name: 'harbor.png' }} h={200} />
      <Card data={{ kind: 'image', name: 'harbor.png', url: null, thumb: art(30, 'Harbor') }} h={200} />
    </div>
  ),
};

function Open() {
  const [last, setLast] = useState('');
  const item = mediaItem(
    { kind: 'image', name: 'harbor.png', title: 'Harbor at dawn', url: art(200, 'Harbor at dawn'), size: 1_240_000 },
    { h: 284 },
  );
  return (
    <>
      <Box w={380} h={284}>
        <MediaCard item={item} api={mockApi(item)} lightbox onOpen={() => setLast('opened')} />
      </Box>
      <p data-testid="last">{last}</p>
    </>
  );
}
/** Double-click opens the kit Lightbox on the file and reports `onOpen`; Escape closes it. */
export const OpensLightbox: Story = {
  render: () => <Open />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.dblClick(c.getByAltText('harbor.png'));
    const dlg = await screen.findByRole('dialog', { name: 'Harbor at dawn' });
    await expect(within(dlg).getByAltText('harbor.png')).toBeInTheDocument();
    await expect(c.getByTestId('last')).toHaveTextContent('opened');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  },
};
