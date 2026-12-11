import dns from 'node:dns';
import { afterEach, describe, expect, it } from 'vitest';
import { loadEnvironment } from './loadEnvironment.js';

const originalDnsServers = dns.getServers();
const originalDnsServersSetting = process.env.DNS_SERVERS;

afterEach(() => {
  dns.setServers(originalDnsServers);
  if (originalDnsServersSetting === undefined) {
    delete process.env.DNS_SERVERS;
  } else {
    process.env.DNS_SERVERS = originalDnsServersSetting;
  }
});

describe('loadEnvironment', () => {
  it('uses configured DNS servers when DNS_SERVERS is set', () => {
    process.env.DNS_SERVERS = '8.8.8.8, 8.8.4.4';

    loadEnvironment();

    expect(dns.getServers()).toEqual(['8.8.8.8', '8.8.4.4']);
  });
});
