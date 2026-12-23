/**
 * What to count a client by. One IPv6 customer gets at least a /64, so
 * counting whole addresses would give them 2^64 fresh starts.
 */
export function clientKey(ip: string): string {
  if (!ip.includes(":")) return ip;
  const [head, tail] = ip.toLowerCase().split("::");
  const groups = head ? head.split(":") : [];
  if (tail !== undefined) {
    const after = tail ? tail.split(":").length : 0;
    while (groups.length < 8 - after) groups.push("0");
  }
  return groups
    .slice(0, 4)
    .map((g) => g.replace(/^0+(?=.)/, ""))
    .join(":");
}
