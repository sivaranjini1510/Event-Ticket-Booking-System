import dns from 'node:dns';
import dotenv from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootEnvironmentPath = resolve(dirname(fileURLToPath(import.meta.url)), '../../.env');

export function loadEnvironment() {
  const result = dotenv.config({ path: rootEnvironmentPath });
  const configuredDnsServers = process.env.DNS_SERVERS;

  if (configuredDnsServers) {
    const servers = configuredDnsServers
      .split(',')
      .map((server) => server.trim())
      .filter(Boolean);

    if (servers.length === 0) {
      throw new Error('DNS_SERVERS must contain at least one DNS server address');
    }

    dns.setServers(servers);
  }

  return result;
}
