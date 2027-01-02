# Comet Kit on Vercel

`vercel.json` holds the whole setup: Vercel runs `python3 tools/make_site.py` and puts `dist/site` online. Nothing is installed, and only `main` goes online, not the work branches. Built on a Mac on 2027-01-01 it took under a second and gave 1,612 files, 298 MB.

Not tried on Vercel itself yet.

## The order
1. Merge this file into `main`, while the repository is still public.
2. In Vercel: Add New, Project, pick `Comet-Kit`, change nothing, Deploy. Only the owner of the repository can connect it.
3. Open the new address and look at every page. GitHub Pages stays online meanwhile.
4. Put the new address into `site/index.html` (canonical, `og:url`, `og:image`) and `README.md`. The two links from `site/index.html` to the repository lead nowhere once it is private: the licence then needs a page of its own.
5. Only then make the repository private. GitHub takes its own site down at that moment, and `.github/workflows/pages.yml` is no longer needed.

## Good to know
- A private repository does not hide the code of the web pages: every browser loads it.
- In the Vercel team, "Automatically add private repository committers as Developers" can add a paid seat for everybody who commits. Turn it off if you want to approve each one.
- Private repositories have a limited number of free GitHub minutes, and the "shots" check can move to the owner's Mac (`.github/workflows/ghost-screenshots.yml`).
