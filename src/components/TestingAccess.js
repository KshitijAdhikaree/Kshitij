function externalHttpsUrl(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

export default function TestingAccess({ projectName, testingAccess, playStoreUrl }) {
  const groupUrl = externalHttpsUrl(testingAccess?.groupJoinUrl);
  const optInUrl = externalHttpsUrl(testingAccess?.playStoreOptInUrl);
  const publicUrl = externalHttpsUrl(playStoreUrl);

  if (!testingAccess?.enabled) {
    return publicUrl ? (
      <section className="testing-access-public">
        <a className="ui-button" href={publicUrl} target="_blank" rel="noopener noreferrer">
          Get it on Google Play ↗
        </a>
      </section>
    ) : null;
  }

  const groupName = testingAccess.groupName?.trim() || "Code Sathi";
  return (
    <section className="testing-access" aria-labelledby="testing-access-title">
      <div className="testing-access-intro">
        <h2 id="testing-access-title">Help test {projectName}</h2>
        <p>
          {optInUrl
            ? "I’d love to hear what you think. Here’s how to join the Android test."
            : "If you’d like to try it, you can join the testing group while the Google Play link is pending."}
        </p>
      </div>
      <div className="testing-access-steps">
        <article className="testing-access-step">
          <div className="testing-access-step-header">
            <span className="testing-access-icon">
              <img src="https://www.gstatic.com/images/branding/product/2x/groups_512dp.png" alt="" width={32} height={32} />
            </span>
            <span className="home-ref-eyebrow">Step 1</span>
          </div>
          <h3>Join the testing group</h3>
          {groupUrl ? (
            <>
              <p>Sign in with Google and join the {groupName} group.</p>
              <a className="testing-access-button" href={groupUrl} target="_blank" rel="noopener noreferrer">
                Join {groupName} ↗
              </a>
            </>
          ) : (
            <p className="testing-access-unavailable">The group invite link isn’t available yet.</p>
          )}
        </article>
        <article className="testing-access-step">
          <div className="testing-access-step-header">
            <span className="testing-access-icon">
              <svg className="testing-access-play-logo" viewBox="0 0 32 36" aria-hidden="true">
                <path fill="#00a4ed" d="M2 1.5c-.6.6-1 1.6-1 2.8v27.4c0 1.2.4 2.2 1 2.8L18.4 18 2 1.5Z"/>
                <path fill="#00d66f" d="M2 1.5c.9-.7 2.2-.7 3.6.1l18.1 10.3-5.3 6.1L2 1.5Z"/>
                <path fill="#ffcf00" d="m23.7 11.9 5.5 3.1c2.7 1.5 2.7 4.5 0 6l-5.5 3.1-5.3-6.1 5.3-6.1Z"/>
                <path fill="#ff3a44" d="M2 34.5 18.4 18l5.3 6.1L5.6 34.4c-1.4.8-2.7.8-3.6.1Z"/>
              </svg>
            </span>
            <span className="home-ref-eyebrow">Step 2</span>
          </div>
          <h3>Find it on Google Play</h3>
          {optInUrl ? (
            <>
              <p>After you join the group, open Google Play with the same Google account.</p>
              <a
                className="testing-access-button testing-access-button-secondary"
                href={optInUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open Google Play ↗
              </a>
            </>
          ) : (
            <p className="testing-access-unavailable">
              {testingAccess.playStoreComingSoon
                ? "The Google Play test is coming soon."
                : "There’s no Google Play testing link for this project yet."}
            </p>
          )}
        </article>
      </div>
    </section>
  );
}
