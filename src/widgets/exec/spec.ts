import type { ExecCardSpec } from './types';

/**
 * Declares a card. It returns the spec unchanged: the call is where TypeScript infers the data type `D` from the
 * schema you name, so every take is checked against it.
 */
export function defineExecCard<D>(spec: ExecCardSpec<D>): ExecCardSpec<D> {
  return spec;
}
