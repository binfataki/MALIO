// Ajustements de libellés. IMPORTANT : on n'écrit dans le DOM que si la valeur
// change réellement, sinon le MutationObserver se redéclenche à l'infini et
// fige la page (textContent = même texte crée quand même une mutation).
(function () {
  function setText(el, value) {
    if (el && el.textContent !== value) el.textContent = value;
  }
  function setPlaceholder(el, value) {
    if (el && el.placeholder !== value) el.placeholder = value;
  }
  function update() {
    document.querySelectorAll('.badge.source').forEach(function (el) {
      if (el.textContent.trim() === 'Lecture seule') setText(el, 'Liaison PC requise');
    });
    document.querySelectorAll('.hero p.muted').forEach(function (el) {
      if (el.textContent.includes('Les opérations restent saisies et validées')) {
        setText(el, 'Enregistrez les paiements depuis ce téléphone. Le PC ELIMU reste l’autorité de validation.');
      }
    });
    var input = document.querySelector('#studentSearch');
    if (input) {
      setPlaceholder(input, 'Nom ou matricule de l’élève');
      var field = input.closest('.field');
      setText(field && field.querySelector('label'), 'Rechercher un élève ou un matricule');
    }
  }
  var scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(function () { scheduled = false; update(); });
  }
  update();
  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
}());
