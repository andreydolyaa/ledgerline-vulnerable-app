export function requestOrigin(req) {
  return `${req.protocol}://${req.get('host')}`;
}
