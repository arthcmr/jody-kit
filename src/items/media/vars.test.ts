import { describe, expect, it } from 'vitest';
import { chipLabel, fill, parts, resolve, tokenOf, valueOf, varsOf, type VarItems } from './vars';

const items: VarItems = {
  a: { id: 'a', type: 'prompt', text: 'First variable' },
  s: { id: 's', type: 'sticky', text: 'a sticky' },
  b: { id: 'b', type: 'prompt', text: '{{var:e1}} should alter {{var:e2}}' },
  e1: { id: 'e1', type: 'edge', from: 'a', to: 'b', born: 1 },
  e2: { id: 'e2', type: 'edge', from: 's', to: 'b', born: 2 },
};

describe('Text box variables', () => {
  it('numbers the lines into a box, oldest first', () => {
    expect(varsOf(items, 'b').map((v) => [v.n, v.from])).toEqual([
      [1, 'a'],
      [2, 's'],
    ]);
    // a line from a card that is gone is not a variable
    expect(varsOf({ ...items, e3: { id: 'e3', type: 'edge', from: 'gone', to: 'b', born: 0 } }, 'b')).toHaveLength(2);
  });
  it('fills chips with the value of the card at the other end', () => {
    expect(resolve(items, 'b')).toBe('First variable should alter a sticky');
    expect(resolve(items, 'missing')).toBe('');
  });
  it('gives a media card its name and notes', () => {
    expect(valueOf({ m: { id: 'm', type: 'media', name: 'clip.mp4', notes: 'at 0:12' } }, 'm')).toBe(
      'clip.mp4\nat 0:12',
    );
  });
  it('stops a loop between two boxes', () => {
    const loop: VarItems = {
      x: { id: 'x', type: 'prompt', text: '{{var:l1}}' },
      y: { id: 'y', type: 'prompt', text: '{{var:l2}}' },
      l1: { id: 'l1', type: 'edge', from: 'y', to: 'x' },
      l2: { id: 'l2', type: 'edge', from: 'x', to: 'y' },
    };
    expect(resolve(loop, 'x')).toBe('');
  });
  it('splits stored text into text and chip parts', () => {
    expect(parts(items.b!.text).map((p) => p.t)).toEqual(['var', 'text', 'var']);
    expect(parts('plain')).toEqual([{ t: 'text', v: 'plain' }]);
    expect(parts('')).toEqual([]);
    expect(parts(null)).toEqual([]);
    expect(parts('a {{var:e_1}}')).toEqual([
      { t: 'text', v: 'a ' },
      { t: 'var', edge: 'e_1' },
    ]);
  });
  it('fills a prompt from resolved values and drops unknown chips', () => {
    const vars = [{ n: 1, edge: 'e1', value: 'cats' }];
    expect(fill(`Write about ${tokenOf('e1')} and ${tokenOf('zz')}.`, vars)).toBe('Write about cats and .');
    // the global token regex keeps no state between calls
    expect(fill(tokenOf('e1'), vars)).toBe('cats');
    expect(fill(tokenOf('e1'), vars)).toBe('cats');
  });
  it('labels chips by display mode', () => {
    expect(chipLabel({ n: 1 }, 'First variable', 'both')).toBe('Variable 1: First variable');
    expect(chipLabel({ n: 1 }, 'First variable', 'source')).toBe('Variable 1');
    expect(chipLabel({ n: 1 }, 'First variable', 'value')).toBe('First variable');
    expect(chipLabel({ n: 2 }, '', 'both')).toBe('Variable 2: empty');
    expect(chipLabel(null, 'x')).toBe('Not connected');
    expect(chipLabel({ n: 1 }, 'x'.repeat(60), 'value')).toBe(`${'x'.repeat(46)}…`);
    expect(chipLabel({ n: 1 }, 'two\n  lines', 'value')).toBe('two lines');
  });
});
