const DAY = 86_400_000;

// The Worker deduplicates by tag. A new activation is a new watch.
export function alertWatch(a, now) {
  return {
    at: a.since,
    until: (Math.floor(now / DAY) + 30) * DAY,
    tag: liveAlertTag(a, true),
    check: { yahoo: a.symbol, op: a.op, price: a.price, since: a.since }
  };
}

export function liveAlertTag(a, open) {
  return open ? `alert:${a.id}:${a.since}` : null;
}
