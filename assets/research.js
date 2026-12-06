(() => {
  document.querySelectorAll('.bibtex-copy').forEach(button => {
    const label = button.textContent;
    const status = document.querySelector('[data-bibtex-status]');
    button.addEventListener('click', async () => {
      const entry = button.closest('[data-bibtex]').dataset.bibtex;
      try {
        await navigator.clipboard.writeText(entry);
        button.textContent = 'Copied';
        status.textContent = 'BibTeX copied';
      } catch {
        button.textContent = 'Copy failed';
        status.textContent = 'Copy failed';
      }
      setTimeout(() => { button.textContent = label; status.textContent = ''; }, 2000);
    });
  });
})();
