(() => {
  document.querySelectorAll('.bibtex-copy').forEach(button => {
    const label = button.textContent;
    button.addEventListener('click', async () => {
      const entry = button.closest('[data-bibtex]').dataset.bibtex;
      try {
        await navigator.clipboard.writeText(entry);
        button.textContent = 'Copied';
      } catch {
        button.textContent = 'Copy failed';
      }
      setTimeout(() => { button.textContent = label; }, 2000);
    });
  });
})();
