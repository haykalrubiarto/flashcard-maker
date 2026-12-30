# Practice data from real learners

`decks.csv` has 500 decks of 20 words. Each deck is one Duolingo learner studying one language. For
each word it gives how many times the learner answered (`seen`) and how many of those were right
(`correct`), with the hardest words first. It contains no learner IDs and no words.

## Source

B. Settles and B. Meeder. 2016. [A Trainable Spaced Repetition Model for Language
Learning](https://doi.org/10.18653/v1/P16-1174). *Proceedings of ACL*, pages 1848-1858.

Duolingo published the full data with the paper: [data on
Dataverse](https://doi.org/10.7910/DVN/N8XJME), [code on
GitHub](https://github.com/duolingo/halflife-regression). This extract is under Duolingo's terms.
The MIT license in this repository does not cover it.

## How the extract was made

`prepare.py` reads 12.85 million rows and keeps 1 learner in 50. It drops words with fewer than 10
answers and learners with fewer than 20 words left, then picks 500 decks and 20 words from each at
random with a fixed seed.

To rebuild `decks.csv`, download `settles.acl16.learning_traces.13m.csv.gz` (361 MB) from Dataverse
and run this from the top folder. It needs only Python 3.

```bash
python3 simulation/data/prepare.py settles.acl16.learning_traces.13m.csv.gz
```
