// Resource references stay relative to the engine in stored snapshots. Only the
// browser side knows the public mount point of the Harness plugin.
export const apiRoot = '/testpilot/api';
export function mediaUrl(path) {
  if (typeof path !== 'string' || !/^\/api\/(?:dsh-file|acceptance\/browser-evidence)\//.test(path)) return;
  if (/\.\.|%2e|\\/i.test(path)) return;
  return '/testpilot' + path;
}
export const session = new URLSearchParams(location.search).get('session') || '';
const providerKey = 'testpilot.provider.' + session;
export const provider = () => localStorage.getItem(providerKey) === 'codex' ? 'codex' : 'dsh';
export const modelLabel = () => provider() === 'codex' ? '本机 Codex' : 'DSH 当前模型';
export function chooseProvider(value) {
  if (value === 'codex') localStorage.setItem(providerKey, 'codex');
  else localStorage.removeItem(providerKey);
}
export const postHeaders = () => ({
  'Content-Type': 'application/json',
  'X-TestPilot-Provider': provider(),
  'X-TestPilot-Session': session,
});
