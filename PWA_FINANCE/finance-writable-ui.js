(function () {
  function update() {
    document.querySelectorAll('.badge.source').forEach(function (el) {
      if (el.textContent.trim() === 'Lecture seule') el.textContent = 'Encaissement actif';
    });
    document.querySelectorAll('.hero p.muted').forEach(function (el) {
      if (el.textContent.includes('Les opérations restent saisies et validées')) {
        el.textContent = 'Enregistrez les paiements depuis ce téléphone. Le PC ELIMU reste l’autorité de validation.';
      }
    });
  }
  update();
  new MutationObserver(update).observe(document.body, { childList: true, subtree: true });
}());
