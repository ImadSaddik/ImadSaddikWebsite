let lockCount = 0;
let savedOverflowY = "";

/**
 * Provides a reference-counted body scroll lock so that overlapping overlays
 * (such as the mobile navbar menu and hub filter sheet) do not clobber each
 * other's scroll lock state on open or unmount.
 *
 * @returns {{ setLocked: (locked: boolean) => void }}
 */
export function useBodyScrollLock() {
  let isLocked = false;

  const setLocked = (locked) => {
    if (locked && !isLocked) {
      if (lockCount === 0) {
        savedOverflowY = document.body.style.overflowY;
      }
      document.body.style.overflowY = "hidden";
      lockCount += 1;
      isLocked = true;
    } else if (!locked && isLocked) {
      lockCount = Math.max(0, lockCount - 1);
      if (lockCount === 0) {
        document.body.style.overflowY = savedOverflowY;
      }
      isLocked = false;
    }
  };

  return { setLocked };
}
