Figures on projects.html. Each script clones its project at a pinned commit, runs it, and writes dark and light PNGs to assets/figures/<project>/.

python3.13 -m venv scripts/figures/.venv
scripts/figures/.venv/bin/pip install -r scripts/figures/requirements.txt
scripts/figures/.venv/bin/python scripts/figures/<project>.py
