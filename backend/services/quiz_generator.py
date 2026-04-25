# backend/services/quiz_generator.py
from __future__ import annotations
import math, random, re
from collections import Counter
from dataclasses import dataclass
from typing import List, Dict, Any, Tuple

import nltk
from nltk.tokenize import sent_tokenize, word_tokenize

# Ensure punkt exists (you already use this elsewhere)
try:
    nltk.data.find("tokenizers/punkt")
except LookupError:
    nltk.download("punkt")

STOPWORDS = set("""
a an the and or but if while of in on at to from by for with about into over after
is are was were be been being has have had do does did can could should would may might must
this that these those as it its their his her our your my we you they i not no yes
""".split())

@dataclass
class QuizItem:
    id: str
    type: str               # "cloze" | "mcq" | "tf"
    question: str
    options: List[str]      # empty for cloze/tf unless mcq
    answer: str
    context: str            # sentence or short span for “Show context”

def _clean(text: str) -> str:
    text = re.sub(r"\s+", " ", text).strip()
    return text

def extract_keywords(text: str, top_k: int = 40) -> List[str]:
    # Simple TF scoring over non-stopword alphabetic tokens
    tokens = [t for t in word_tokenize(text) if re.match(r"^[A-Za-z][A-Za-z\-]*$", t)]
    words = [w.lower() for w in tokens if w.lower() not in STOPWORDS and len(w) > 2]
    freq = Counter(words)
    # keep distinct words by score
    return [w for w, _ in freq.most_common(top_k)]

def choose_cloze_targets(sentence: str, keywords: List[str], max_targets: int = 1) -> List[str]:
    s_words = set([w.lower() for w in word_tokenize(sentence)])
    cands = [k for k in keywords if k in s_words and len(k) >= 4]
    # prefer longer words for better blanks
    cands.sort(key=len, reverse=True)
    return cands[:max_targets]

def make_cloze(sentence: str, target: str) -> Tuple[str, str]:
    patt = re.compile(rf"\b{re.escape(target)}\b", flags=re.IGNORECASE)
    if not patt.search(sentence):
        return None, None
    blanked = patt.sub("_____", sentence, count=1)
    return _clean(blanked), target

def make_tf(sentence: str) -> Tuple[str, str]:
    # Flip a simple numeric or quantifier to craft a False
    s = sentence
    m = re.search(r"\b(\d{1,4})\b", s)
    if m:
        n = int(m.group(1))
        flipped = s[:m.start()] + str(n + (1 if n < 50 else -1)) + s[m.end():]
        return _clean(flipped), "False"
    # Otherwise simple negation toggle
    if re.search(r"\b(is|are|was|were|can|should|will)\b", s, re.I):
        flipped = re.sub(r"\b(is|are|was|were|can|should|will)\b", r"\1 not", s, count=1, flags=re.I)
        return _clean(flipped), "False"
    # If nothing to flip, return True as-is
    return _clean(s), "True"

def build_mcq_from_cloze(sentence: str, answer: str, corpus_keywords: List[str]) -> Tuple[str, List[str], str]:
    # Use other keywords as distractors (same “shape”/length preferred)
    pool = [k for k in corpus_keywords if k.lower() != answer.lower() and len(k) >= 4]
    pool.sort(key=lambda w: abs(len(w) - len(answer)))
    distractors = []
    for w in pool:
        if w.lower() != answer.lower() and w not in distractors:
            distractors.append(w)
        if len(distractors) >= 3:
            break
    # Fallback distractors: use common filler words that are clearly wrong but not nonsensical
    _FALLBACK_POOL = ["process", "system", "method", "result", "factor", "concept", "approach", "element"]
    fallback_iter = iter(w for w in _FALLBACK_POOL if w.lower() != answer.lower())
    while len(distractors) < 3:
        distractors.append(next(fallback_iter, "other"))
    opts = distractors + [answer]
    random.shuffle(opts)
    q = sentence  # already blanked
    return _clean(q), opts, answer

def generate_quiz(text: str, n_items: int = 12, modes: List[str] = None) -> List[QuizItem]:
    modes = modes or ["cloze", "mcq", "tf"]
    sents = [s for s in sent_tokenize(text) if 40 <= len(s) <= 220]
    if not sents:
        sents = [text]

    keywords = extract_keywords(text, top_k=60)

    items: List[QuizItem] = []
    random.shuffle(sents)

    for s in sents:
        if len(items) >= n_items:
            break

        # 1) Cloze
        if "cloze" in modes:
            targets = choose_cloze_targets(s, keywords, 1)
            if targets:
                q, ans = make_cloze(s, targets[0])
                if q and ans:
                    items.append(QuizItem(
                        id=f"q{len(items)+1}",
                        type="cloze",
                        question=q,
                        options=[],
                        answer=ans,
                        context=s
                    ))
                    continue

        # 2) MCQ
        if "mcq" in modes:
            targets = choose_cloze_targets(s, keywords, 1)
            if targets:
                blanked, ans = make_cloze(s, targets[0])
                if blanked and ans:
                    q, opts, corr = build_mcq_from_cloze(blanked, ans, keywords)
                    items.append(QuizItem(
                        id=f"q{len(items)+1}",
                        type="mcq",
                        question=q,
                        options=opts,
                        answer=corr,
                        context=s
                    ))
                    continue

        # 3) True/False (fallback)
        if "tf" in modes:
            q, ans = make_tf(s)
            items.append(QuizItem(
                id=f"q{len(items)+1}",
                type="tf",
                question=q,
                options=["True", "False"],
                answer=ans,
                context=s
            ))

    return [i.__dict__ for i in items]
