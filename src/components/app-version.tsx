const COMMIT_URL = "https://github.com/monireamini/agent-console/commit/";

// Which build is running. CI writes the commit into src/lib/commit.json before it deploys;
// everywhere else it says "dev".
export function AppVersion({ version, sha }: { version: string; sha: string }) {
  return (
    <p className="font-mono text-xs text-muted">
      v{version} ·{" "}
      {sha === "dev" ? (
        "dev"
      ) : (
        <a
          href={`${COMMIT_URL}${sha}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Commit ${sha.slice(0, 7)}`}
          className="underline-offset-2 hover:text-ink hover:underline"
        >
          {sha.slice(0, 7)}
        </a>
      )}
    </p>
  );
}
