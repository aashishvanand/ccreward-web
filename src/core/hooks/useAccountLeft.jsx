"use client";

import { useState } from "react";

/**
 * Calls onLeft when the account on an open page signs out (in another tab too) or is replaced.
 * Not on sign-in: what a visitor filled in just before it is theirs. Runs during the render, so
 * onLeft may only set this component's state, and nothing of the old account is ever shown.
 */
export const useAccountLeft = (uid, onLeft) => {
  const [lastUid, setLastUid] = useState(uid);
  if (uid !== lastUid) {
    setLastUid(uid);
    if (lastUid) onLeft();
  }
};
