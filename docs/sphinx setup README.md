# Shaman Documentation Setup (with Sphinx)

This repository contains the Sphinx configuration and files needed to generate documentation for Shaman.

---

## Getting Started

Follow these steps to build the documentation from scratch:

### 1. Install Required Packages

```bash
pip install sphinx sphinx-autodoc-typehints sphinx_rtd_theme
```

> Ensure you are in the correct Python environment where the project is installed.

---

### 2. Initialize Sphinx (First Time Only)

If starting fresh:

```bash
sphinx-quickstart docs
```

Choose:
- Separate source and build directories: `yes`
- Project name, author, and version as appropriate
- Create Makefile: `yes`

---

### 3. Update `conf.py`

Inside `docs/source/conf.py`, make the following updates:

- Add project root to Python path:

  ```python
  import os
  import sys
  sys.path.insert(0, os.path.abspath('../..'))
  ```

- Mock problematic imports if needed:

  ```python
  autodoc_mock_imports = ["settings"]
  ```

- Add or update extensions:

  ```python
  extensions = [
      'sphinx.ext.autodoc',
      'sphinx.ext.napoleon',
      'sphinx.ext.viewcode',
      'sphinx.ext.autodoc.typehints',
  ]
  ```

- Set a theme (optional but recommended):

  ```python
  html_theme = 'sphinx_rtd_theme'
  ```

---

### 4. Generate `.rst` Files Automatically

Run:

```bash
sphinx-apidoc -o docs/source/ ../
```

This will generate `.rst` files for the project modules.

---

### 5. Build the HTML Documentation

From inside the `docs` folder:

```bash
make html
```

The generated HTML files will be located in `docs/build/html/`.

Open `index.html` in a browser to view the documentation.

---

## 🛠 Tips for a Smooth Build

- Ensure all project directories have `__init__.py` to be treated as modules.
- Fix any broken imports or missing dependencies early.
- In `settings.py` file, comment all the mkdir lines since they generate relative import errors for Sphinx:

```bash
if not exists(getenv("USER_MEDIA_PATH")):
    mkdir(getenv("USER_MEDIA_PATH"))
if not exists(getenv("USER_MEDIA_IMAGE_PATH")):
    mkdir(getenv("USER_MEDIA_IMAGE_PATH"))
if not exists(getenv("WHITELABEL_IMAGE_PATH")):
    mkdir(getenv("WHITELABEL_IMAGE_PATH"))
```

- Use consistent and clean docstring styles (Google, NumPy, or reStructuredText).

---

## 📁 Typical Project Structure

```
project-root/
├── app.py
├── handlers/
│   ├── __init__.py
│   ├── api.py
│   ├── common.py
│   └── ...
├── settings.py
├── docs/
│   ├── Makefile
│   ├── make.bat
│   └── source/
│       ├── conf.py
│       ├── index.rst
│       ├── modules.rst
│       └── ...
└── README.md
```

---

## 📢 Notes

- If `make html` fails due to import errors, check that the project path is correctly set in `conf.py`.
- You can mock modules that require heavy initialization (e.g., database connections, external APIs).

---