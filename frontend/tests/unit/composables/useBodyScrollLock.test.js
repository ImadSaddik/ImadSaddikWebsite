import { describe, it, expect, beforeEach } from "vitest";
import { useBodyScrollLock } from "@/composables/useBodyScrollLock";

describe("useBodyScrollLock", () => {
  beforeEach(() => {
    document.body.style.overflowY = "auto";
  });

  it("locks and restores previous body overflowY", () => {
    const lock = useBodyScrollLock();

    lock.setLocked(true);
    expect(document.body.style.overflowY).toBe("hidden");

    lock.setLocked(false);
    expect(document.body.style.overflowY).toBe("auto");
  });

  it("keeps body locked until all active owners unlock", () => {
    const firstLock = useBodyScrollLock();
    const secondLock = useBodyScrollLock();

    firstLock.setLocked(true);
    secondLock.setLocked(true);
    expect(document.body.style.overflowY).toBe("hidden");

    firstLock.setLocked(false);
    expect(document.body.style.overflowY).toBe("hidden");

    secondLock.setLocked(false);
    expect(document.body.style.overflowY).toBe("auto");
  });

  it("does not clobber an external lock when an unlocked owner unlocks", () => {
    const activeLock = useBodyScrollLock();
    const idleLock = useBodyScrollLock();

    activeLock.setLocked(true);
    idleLock.setLocked(false);
    expect(document.body.style.overflowY).toBe("hidden");

    activeLock.setLocked(false);
    expect(document.body.style.overflowY).toBe("auto");
  });

  it("is idempotent when called repeatedly with true", () => {
    const lock = useBodyScrollLock();

    lock.setLocked(true);
    lock.setLocked(true);
    expect(document.body.style.overflowY).toBe("hidden");

    lock.setLocked(false);
    expect(document.body.style.overflowY).toBe("auto");
  });
});
