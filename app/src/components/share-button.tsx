"use client";

import { useState } from "react";
import { buildShareText, type ShareDetails } from "@/lib/share-text";

export function ShareButton(details: ShareDetails) {
  const [copied, setCopied] = useState(false);

  const shareText = buildShareText(details);

  async function handleShare() {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: details.athleteName, text: shareText, url });
        return;
      } catch (err) {
        // Closing the share sheet isn't a request to copy. Anything else means
        // sharing isn't available here, so fall through to the clipboard.
        if (err instanceof Error && err.name === "AbortError") return;
      }
    }
    await navigator.clipboard.writeText(`${shareText}\n${url}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <button
      onClick={handleShare}
      className="text-muted-foreground hover:text-foreground hover:bg-muted inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors"
    >
      {copied ? (
        <>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 16 16"
            fill="currentColor"
            className="text-gain h-3.5 w-3.5"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              d="M12.416 3.376a.75.75 0 0 1 .208 1.04l-5 7.5a.75.75 0 0 1-1.154.114l-3-3a.75.75 0 0 1 1.06-1.06l2.353 2.353 4.493-6.74a.75.75 0 0 1 1.04-.207Z"
              clipRule="evenodd"
            />
          </svg>
          <span className="text-gain">Copied!</span>
        </>
      ) : (
        "Share"
      )}
    </button>
  );
}
