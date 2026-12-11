(() => {
  const form = document.querySelector('#unlock-form');
  const input = document.querySelector('#access-code');
  const apps = document.querySelector('#private-apps');
  const error = document.querySelector('#unlock-error');
  const code = String(window.ELIMU_HUB_ACCESS_CODE || '').trim();

  function showPrivateApps() {
    apps.hidden = false;
    form.hidden = true;
    error.hidden = true;
  }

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
