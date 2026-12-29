# Third-party notices

## Word lists

- French: `public/mots.txt` was extracted from [Morphalou 3.1](https://huggingface.co/datasets/datasets-CNRS/Morphalou) (LGPL-LR license, ATILF/CNRS). Lemmas and inflected forms were normalized (lowercase, accents stripped) and filtered to alphabetic words of 4–9 letters.
- English: `public/words-en.txt` was filtered from [dwyl/english-words](https://github.com/dwyl/english-words) (`words_alpha.txt`, Unlicense) using the common-word frequency data from [FrequencyWords](https://github.com/hermitdave/FrequencyWords) (`en_50k.txt` and `en_ignored.txt`, MIT). Only alphabetic words of 4–9 letters are included.
- German: `public/words-de.txt` was filtered from [YNSRC German Categorized Wordlist](https://github.com/ynsrc/german-categorized-wordlist) v1.0.1 (CC BY 4.0) using [FrequencyWords](https://github.com/hermitdave/FrequencyWords) (`de_50k.txt` and `de_ignored.txt`, MIT). Proper-name, number, affix, and multi-word categories were excluded; only alphabetic words of 4–9 letters are included. The upstream project lists its additional source attributions in its README.

## Definitions

The basic definition dialog uses [Wiktionary](https://www.wiktionary.org/) through its public API as an open-data fallback. Wiktionary text is available under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). No Larousse, Duden, or Oxford text is included or scraped. Licensed providers can replace this fallback later.
