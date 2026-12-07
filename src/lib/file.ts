export type SaveResult = 'shared' | 'downloaded' | 'cancelled';

/**
 * Hands a file to the user. On phones it opens the share sheet (so it can go to Files,
 * Drive, a chat...), which also works in an installed iOS app where downloads don't;
 * elsewhere it downloads. Must be called straight from a tap: browsers only allow the
 * share sheet during a user gesture.
 */
export async function saveFile(file: File): Promise<SaveResult> {
  const touch = window.matchMedia?.('(pointer: coarse)').matches;
  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: file.name });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
      // Sharing refused (e.g. gesture expired): fall back to a download.
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'downloaded';
}
