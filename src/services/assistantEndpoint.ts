export const DEFAULT_PUBLIC_API = 'https://asosh-timer.ai.studio';

type AssistantLocation = Pick<Location, 'protocol' | 'hostname' | 'port'>;

export function resolveAssistantEndpoint(location?: AssistantLocation, override = ''): string {
  const custom = override.trim().replace(/\/+$/, '');
  if (custom) return custom;
  if (!location) return '';
  const { protocol, hostname, port } = location;
  if (protocol === 'app:') return hostname === 'asosh' && !port ? DEFAULT_PUBLIC_API : '';
  if (protocol === 'file:' || protocol === 'capacitor:' || hostname.endsWith('github.io')) return DEFAULT_PUBLIC_API;
  if ((hostname === 'localhost' || hostname === '127.0.0.1') && !port) return DEFAULT_PUBLIC_API;
  return '';
}
