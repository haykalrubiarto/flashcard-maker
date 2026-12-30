"""Makes decks.csv: 500 decks from real learners, 20 words each, with how often each word was answered correctly.

Source: the practice records Duolingo published with Settles and Meeder (2016),
"A Trainable Spaced Repetition Model for Language Learning". See README.md in this folder.

Usage: python3 simulation/data/prepare.py settles.acl16.learning_traces.13m.csv.gz
"""
import csv
import gzip
import random
import sys
import zlib
from collections import defaultdict
from pathlib import Path

DECKS = 500
WORDS = 20
MIN_ANSWERS = 10  # Fewer answers than this say little about how well a word is known.

# Each row counts one word in one lesson, plus that learner's totals for the word before it.
# So the latest row for a learner and word holds the full totals.
latest = {}
with gzip.open(sys.argv[1], "rt", encoding="utf-8") as file:
    for row in csv.DictReader(file):
        # Keep 1 learner in 50, which is plenty and saves memory.
        if zlib.crc32(row["user_id"].encode()) % 50:
            continue
        key = (row["user_id"], row["learning_language"], row["lexeme_id"])
        time = int(row["timestamp"])
        if key not in latest or time >= latest[key][0]:
            seen = int(row["history_seen"]) + int(row["session_seen"])
            correct = int(row["history_correct"]) + int(row["session_correct"])
            latest[key] = (time, seen, correct)

learners = defaultdict(list)
for (user, language, _), (_, seen, correct) in sorted(latest.items()):
    if seen >= MIN_ANSWERS:
        learners[user, language].append((seen, correct))

rng = random.Random(210)
enough = [words for words in learners.values() if len(words) >= WORDS]
print(f"{len(enough)} decks with {WORDS} or more words, keeping {DECKS}")

with open(Path(__file__).with_name("decks.csv"), "w", newline="") as file:
    writer = csv.writer(file, lineterminator="\n")
    writer.writerow(["deck", "seen", "correct"])
    for deck, words in enumerate(rng.sample(enough, DECKS), start=1):
        hardest_first = sorted(rng.sample(words, WORDS), key=lambda word: word[1] / word[0])
        writer.writerows([deck, seen, correct] for seen, correct in hardest_first)
