// Whether this visitor should get live 3D by default. Shared by the hero and the book shelf.
export const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const strained = () => document.body.matches('.perf-serious, .perf-critical');

function context(options) {
  const gl = document.createElement('canvas').getContext('webgl2', options);
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return !!gl;
}
// Something the visitor asked for may run on a slow device too.
export const possible = () => context();
export const comfortable = () => !calm.matches && !strained() && !navigator.connection?.saveData &&
  !(navigator.deviceMemory < 3) && context({ failIfMajorPerformanceCaveat: true });
