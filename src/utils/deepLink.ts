export const LUMINA_ASSET_PATH =
  '/assets/aistudio/lumina_kolase_studio_album_foto_online_undangan_digital_e8ced66b.html';

export function buildEmbeddedAppUrl(
  basePath: string = LUMINA_ASSET_PATH,
  hash: string = ''
): string {
  const safeBase = basePath.startsWith('/assets/aistudio/') ? basePath : LUMINA_ASSET_PATH;
  const trimmedHash = hash.trim();
  if (!trimmedHash) {
    return safeBase;
  }
  const normalizedHash = trimmedHash.startsWith('#') ? trimmedHash : `#${trimmedHash}`;
  return `${safeBase}${normalizedHash}`;
}
