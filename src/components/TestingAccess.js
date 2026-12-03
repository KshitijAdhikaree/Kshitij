function externalHttpsUrl(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

export default function TestingAccess({ testingAccess, playStoreUrl }) {
  const groupUrl = externalHttpsUrl(testingAccess?.groupJoinUrl);
  const optInUrl = externalHttpsUrl(testingAccess?.playStoreOptInUrl);
  const publicUrl = externalHttpsUrl(playStoreUrl);

  if (!testingAccess?.enabled) {
    return publicUrl ? <section className="testing-access-public"><a className="ui-button" href={publicUrl} target="_blank" rel="noopener noreferrer">Get it on Google Play ↗</a></section> : null;
  }

  const groupName = testingAccess.groupName?.trim() || "Code Sathi";
  return <section className="testing-access" aria-labelledby="testing-access-title">
    <div className="testing-access-intro"><p className="home-ref-eyebrow">EARLY ACCESS · TESTING COMMUNITY</p><h2 id="testing-access-title">Get Early Access to the App</h2><p>Want to try this app? Join our {groupName} testing community and get access through Google Play.</p></div>
    <div className="testing-access-steps">
      <article className="testing-access-step"><div className="testing-access-step-header"><span className="testing-access-icon"><img src="https://www.gstatic.com/images/branding/product/2x/groups_512dp.png" alt="" width={32} height={32} /></span><span className="home-ref-eyebrow">STEP 01 · GOOGLE GROUPS</span></div><h3>Join the Google Group</h3><p>Join our Google Group to become part of the app testing community.</p>{groupUrl ? <a className="testing-access-button" href={groupUrl} target="_blank" rel="noopener noreferrer">Join {groupName} Google Group ↗</a> : <p className="testing-access-unavailable">Group invitation link is not available yet.</p>}</article>
      <article className="testing-access-step"><div className="testing-access-step-header"><span className="testing-access-icon"><svg className="testing-access-play-logo" viewBox="0 0 32 36" aria-hidden="true"><path fill="#00a4ed" d="M2 1.5c-.6.6-1 1.6-1 2.8v27.4c0 1.2.4 2.2 1 2.8L18.4 18 2 1.5Z"/><path fill="#00d66f" d="M2 1.5c.9-.7 2.2-.7 3.6.1l18.1 10.3-5.3 6.1L2 1.5Z"/><path fill="#ffcf00" d="m23.7 11.9 5.5 3.1c2.7 1.5 2.7 4.5 0 6l-5.5 3.1-5.3-6.1 5.3-6.1Z"/><path fill="#ff3a44" d="M2 34.5 18.4 18l5.3 6.1L5.6 34.4c-1.4.8-2.7.8-3.6.1Z"/></svg></span><span className="home-ref-eyebrow">STEP 02 · GOOGLE PLAY</span></div><h3>Get the App on Google Play</h3><p>{testingAccess.playStoreComingSoon ? "Google Play testing access is coming soon." : "After joining the group, open Google Play using the testing access link to join the test and install the app."}</p>{optInUrl ? <a className="testing-access-button testing-access-button-secondary" href={optInUrl} target="_blank" rel="noopener noreferrer">Get the App on Google Play ↗</a> : testingAccess.playStoreComingSoon ? <span className="testing-access-button testing-access-button-secondary" aria-disabled="true">Coming soon</span> : <p className="testing-access-unavailable">Google Play testing access link is not available yet.</p>}</article>
    </div>
    <p className="testing-access-note">Please join the Google Group first. Then open the Google Play testing link using the same Google account you used to join the group.</p>
  </section>;
}
