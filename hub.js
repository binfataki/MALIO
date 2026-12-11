(() => {
  const form = document.querySelector('#unlock-form');
  const input = document.querySelector('#access-code');
  const apps = document.querySelector('#private-apps');
  const error = document.querySelector('#unlock-error');
  const code = String(window.ELIMU_HUB_ACCESS_CODE || '').trim();
  const unlockedKey = 'elimu.hub.private-unlocked';

  function showPrivateApps() {
    apps.hidden = false;
    form.hidden = true;
    error.hidden = true;
    sessionStorage.setItem(unlockedKey, '1');
  }

  if (sessionStorage.getItem(unlockedKey) === '1') showPrivateApps();

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (input.value.trim() === code && code && code !== 'A_MODIFIER_AVANT_DEPLOIEMENT') {
      showPrivateApps();
      return;
    }
    error.hidden = false;
    input.select();
  });
})();
