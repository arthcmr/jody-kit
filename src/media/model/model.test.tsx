import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ModelView } from './ModelView';
import { MODEL_FORMATS, extOf, isSupportedModel } from './formats';

describe('model formats', () => {
  it('reads the extension', () => {
    expect(extOf('Part.STL')).toBe('stl');
    expect(extOf('archive.tar.gz')).toBe('gz');
    expect(extOf('noext')).toBe('');
    expect(extOf(undefined)).toBe('');
  });
  it('supports the five formats the viewer loads and not fbx or usdz', () => {
    expect([...MODEL_FORMATS]).toEqual(['glb', 'gltf', 'stl', 'obj', 'ply']);
    for (const n of ['a.glb', 'a.GLTF', 'a.stl', 'a.obj', 'a.ply']) expect(isSupportedModel(n)).toBe(true);
    for (const n of ['a.fbx', 'a.usdz', 'a.zip', 'a']) expect(isSupportedModel(n)).toBe(false);
  });
});

describe('ModelView', () => {
  it('says the format is not supported for fbx and usdz, without starting WebGL', () => {
    const onState = vi.fn();
    render(<ModelView url="blob:x" name="chair.fbx" onState={onState} />);
    expect(screen.getByRole('alert')).toHaveTextContent('This format is not supported');
    expect(onState).toHaveBeenCalledWith('unsupported');
    expect(document.querySelector('canvas')).toBeNull();
  });
  it('takes its strings from labels', () => {
    render(<ModelView url="blob:x" name="chair.usdz" labels={{ unsupported: 'Not supported' }} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Not supported');
  });
  it('shows the failed state when WebGL is not available', async () => {
    const onState = vi.fn();
    render(<ModelView url="blob:x" name="part.stl" onState={onState} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('This model could not be shown');
    expect(onState).toHaveBeenCalledWith('failed');
  });
});
