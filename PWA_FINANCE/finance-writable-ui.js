(function () {
  function update() {
    document.querySelectorAll('.badge.source').forEach(function (el) {
      if (el.textContent.trim() === 'Lecture seule') el.textContent = 'Liaison PC requise';
    });
    document.querySelectorAll('.hero p.muted').forEach(function (el) {
      if (el.textContent.includes('Les opérations restent saisies et validées')) {
        el.textContent = 'Enregistrez les paiements depuis ce téléphone. Le PC ELIMU reste l’autorité de validation.';
      }
    });
    var input = document.querySelector('#studentSearch');
    if (input) {
      input.placeholder = 'Nom ou matricule de l’élève';
      var label = input.closest('.field') && input.closest('.field').querySelector('label');
      if (label) label.textContent = 'Rechercher un élève ou un matricule';
    }
  }
  update();
  new MutationObserver(update).observe(document.body, { childList: true, subtree: true });
}());
