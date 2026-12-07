/* The version belongs to package.json: the server exposes it and this script
   fills every footer placeholder. If the call fails, the placeholder stays. */
(function () {
    const targets = document.querySelectorAll('[data-app-version]');
    if (!targets.length) return;

    fetch('/api/version')
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
            if (!data || !data.version) return;
            targets.forEach((el) => { el.textContent = 'v' + data.version; });
        })
        .catch(() => { /* keep the placeholder */ });
})();
