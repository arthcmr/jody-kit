import { render, screen, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { VoiceRecorder } from './VoiceRecorder';
import { createMediaRecorder, type VoiceRecorderEngine } from './mediaRecorder';

function fake() {
  let level: (n: number) => void = () => {};
  const engine: VoiceRecorderEngine = {
    start: vi.fn().mockResolvedValue(undefined),
    stop: vi.fn().mockResolvedValue({ blob: null, seconds: 3 }),
    pause: vi.fn(),
    resume: vi.fn(),
    onLevel: (l) => ((level = l), () => {}),
    onData: () => () => {},
  };
  return { engine, level: (n: number) => level(n) };
}

describe('VoiceRecorder', () => {
  it('records nothing until Start is pressed', async () => {
    const { engine } = fake();
    render(<VoiceRecorder recorder={engine} />);
    expect(engine.start).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: /Start recording/ }));
    expect(engine.start).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('Listening…')).toBeInTheDocument();
  });
  it('pauses, resumes, stops to done and hands back the result', async () => {
    const { engine, level } = fake();
    const onDone = vi.fn();
    render(<VoiceRecorder recorder={engine} transcript="hello" onDone={onDone} />);
    await userEvent.click(screen.getByRole('button', { name: /Start recording/ }));
    await screen.findByText('Listening…');
    act(() => level(0.8));
    await userEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(engine.pause).toHaveBeenCalled();
    expect(screen.getByText('Paused')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Resume' }));
    expect(engine.resume).toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Stop' }));
    expect(await screen.findByText('Recorded')).toBeInTheDocument();
    expect(screen.getByText('0:03')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(onDone).toHaveBeenCalledWith({ blob: null, seconds: 3, transcript: 'hello' });
  });
  it('shows blocked when the microphone is refused, and cancels', async () => {
    const { engine } = fake();
    (engine.start as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('no'));
    const onCancel = vi.fn();
    render(<VoiceRecorder recorder={engine} onCancel={onCancel} />);
    await userEvent.click(screen.getByRole('button', { name: /Start recording/ }));
    expect(await screen.findByText('The microphone is blocked')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalled();
  });
  it('the default browser recorder does nothing until start, and start rejects without MediaRecorder', async () => {
    const getUserMedia = vi.fn();
    Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia }, configurable: true });
    const r = createMediaRecorder();
    expect(getUserMedia).not.toHaveBeenCalled();
    await expect(r.start()).rejects.toThrow();
    expect(getUserMedia).not.toHaveBeenCalled();
  });
});
