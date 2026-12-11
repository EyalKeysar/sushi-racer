import { BlockList, isIP } from 'node:net';

/** `::ffff:10.0.0.5` (IPv4 seen by an IPv6 socket) → `10.0.0.5` */
export function plainIp(ip: string): string {
  return ip.startsWith('::ffff:') && isIP(ip.slice(7)) === 4 ? ip.slice(7) : ip;
}

/**
 * The addresses in a list like `127.0.0.1, ::1, 192.168.10.0/24`. An empty list allows every
 * address. Throws on an entry that is not an address or subnet, so a typo is found at start.
 */
export function createIpAllowList(entries: readonly string[]): (ip: string | undefined) => boolean {
  if (entries.length === 0) return () => true;
  const list = new BlockList();
  for (const entry of entries) {
    const [address = '', bits] = entry.split('/');
    const family = isIP(address);
    if (family === 0) throw new Error(`ADMIN_ALLOWED_IPS: "${entry}" is not an IP address`);
    const type = family === 4 ? 'ipv4' : 'ipv6';
    if (bits === undefined) {
      list.addAddress(address, type);
    } else {
      const prefix = Number(bits);
      if (!Number.isInteger(prefix) || prefix < 0 || prefix > (family === 4 ? 32 : 128)) {
        throw new Error(`ADMIN_ALLOWED_IPS: "${entry}" has a bad subnet size`);
      }
      list.addSubnet(address, prefix, type);
    }
  }
  return (ip) => {
    if (!ip) return false;
    const plain = plainIp(ip);
    const family = isIP(plain);
    if (family === 0) return false;
    return list.check(plain, family === 4 ? 'ipv4' : 'ipv6');
  };
}
