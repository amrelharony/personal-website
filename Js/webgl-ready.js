// Whether this visitor should get live 3D by default. Shared by the hero and the book shelf.
export const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const strained = () => document.body.matches('.perf-serious, .perf-critical');
// A phone that saves its battery draws 30 frames a second and counts as strained, though it keeps up.
export const exhausted = () => document.body.matches('.perf-critical');

function context(options) {
  const gl = document.createElement('canvas').getContext('webgl2', options);
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return !!gl;
}
// Something the visitor asked for may run on a slow device too.
export const possible = () => context();
export const comfortable = (tired = strained) => !calm.matches && !tired() && !navigator.connection?.saveData &&
  !(navigator.deviceMemory < 3) && context({ failIfMajorPerformanceCaveat: true });
