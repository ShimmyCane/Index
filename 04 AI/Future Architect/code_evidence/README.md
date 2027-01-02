# Rebuilding the code map's page evidence

1. Download each edition's `_djvu.xml` from its archive.org item as `<year>.xml` into an empty working folder (items are listed in `find.py`). This needs the archive.org file servers (`ia*.us.archive.org`) on the network list: the cloud environment "Index code evidence" has them.
2. In that folder: `python3 -I parse.py`, then `CODES_DIR=<path to codes/> python3 -I find.py`, then the same with `export.py`.
3. Look at the marked crops before trusting them. Some 1992 boxes are placed by hand in `find.py`, where the scan text is garbled.

Do not commit the downloads or page images. Borrow-only scans (UBC 1994, 1997) were not used.
