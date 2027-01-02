# Architect Terms: schematic

Track: B. Studio design.

## What it does
Lists each term with a definition. For each one the owner taps Right or Not mine and may type their own words. They can add new terms and notes, then press **Copy answers** and paste the text into a chat.

## Parts
- `index.html`: the whole page. Data is the `GROUPS` list in the script.
- Saved on the device (`localStorage`, key `architect-terms-v1`). No network, no database.

## Reached from
The ⚙️ panel of the home page (Planning) and of the Architecture category page.

## When answers come back
Update the terms in `GROUPS` and the instructions that use them. The page holds no answers itself.
