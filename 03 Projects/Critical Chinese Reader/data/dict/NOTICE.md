# Third-party notices for the dictionary files

- **CC-CEDICT** (`data/dict/*.js`, except `ts.js`): CC BY-SA 4.0. Source: https://cc-cedict.org and https://www.mdbg.net/chinese/dictionary?page=cc-cedict . Built with `tools/build_dict.py` from `cedict-json` 1.3.20251213 (npm). Licence text: `LICENSE-CC-BY-SA-4.0.txt`.
- **OpenCC** character table, traditional to simplified (`data/dict/ts.js`): Apache License 2.0. Source: https://github.com/BYVoid/OpenCC . Licence text: `LICENSE-OpenCC-Apache-2.0.txt`.

The dictionary is cut into numbered files by `tools/build_dict.py`. Check that script's header for any change made to the source data.
