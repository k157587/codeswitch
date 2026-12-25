"""Metrics engine for CodeSwitch Bench: WER, CER, digit retention, and word-level diff."""

from __future__ import annotations

import re
import unicodedata
from typing import Any


_PUNCT_RE = re.compile(r"[^\w\u0900-\u097F\u0980-\u09FF\u0A00-\u0A7F\u0A80-\u0AFF\u0B00-\u0B7F\u0B80-\u0BFF\u0C00-\u0C7F\u0C80-\u0CFF\u0D00-\u0D7F]+", re.UNICODE)
_SPACE_RE = re.compile(r"\s+")


def normalize_text(text: str) -> str:
    """Normalize text for fair WER/CER comparison while preserving Indic scripts and digits."""
    if not text:
        return ""
    text = unicodedata.normalize("NFC", text).lower()
    text = text.replace("₹", " rs ")
    text = _PUNCT_RE.sub(" ", text)
    return _SPACE_RE.sub(" ", text).strip()


def _levenshtein_distance(seq_a: list[str] | str, seq_b: list[str] | str) -> int:
    m, n = len(seq_a), len(seq_b)
    if m == 0:
        return n
    if n == 0:
        return m
    prev = list(range(n + 1))
    curr = [0] * (n + 1)
    for i in range(1, m + 1):
        curr[0] = i
        a_i = seq_a[i - 1]
        for j in range(1, n + 1):
            cost = 0 if a_i == seq_b[j - 1] else 1
            curr[j] = min(
                prev[j] + 1,      # deletion
                curr[j - 1] + 1,  # insertion
                prev[j - 1] + cost,  # substitution
            )
        prev, curr = curr, prev
    return prev[n]


def compute_word_diff(reference: str, hypothesis: str) -> list[dict[str, Any]]:
    """
    Compute word-level alignment between reference and hypothesis using DP backtracking.
    Returns list of tokens with status: 'match' | 'missing' | 'substituted' | 'inserted'.
    """
    ref_words = normalize_text(reference).split()
    hyp_words = normalize_text(hypothesis).split()

    m, n = len(ref_words), len(hyp_words)
    dp = [[0] * (n + 1) for _ in range(m + 1)]
    for i in range(m + 1):
        dp[i][0] = i
    for j in range(n + 1):
        dp[0][j] = j

    for i in range(1, m + 1):
        for j in range(1, n + 1):
            if ref_words[i - 1] == hyp_words[j - 1]:
                dp[i][j] = dp[i - 1][j - 1]
            else:
                dp[i][j] = 1 + min(
                    dp[i - 1][j - 1],  # substitute
                    dp[i - 1][j],      # delete (missing)
                    dp[i][j - 1],      # insert
                )

    tokens: list[dict[str, Any]] = []
    i, j = m, n
    while i > 0 or j > 0:
        if i > 0 and j > 0 and ref_words[i - 1] == hyp_words[j - 1]:
            tokens.append({"token": hyp_words[j - 1], "status": "match", "expected": ref_words[i - 1]})
            i -= 1
            j -= 1
        elif i > 0 and j > 0 and dp[i][j] == dp[i - 1][j - 1] + 1:
            tokens.append({"token": hyp_words[j - 1], "status": "substituted", "expected": ref_words[i - 1]})
            i -= 1
            j -= 1
        elif i > 0 and dp[i][j] == dp[i - 1][j] + 1:
            tokens.append({"token": ref_words[i - 1], "status": "missing", "expected": ref_words[i - 1]})
            i -= 1
        else:
            tokens.append({"token": hyp_words[j - 1], "status": "inserted", "expected": None})
            j -= 1

    tokens.reverse()
    return tokens


def compute_wer(reference: str, hypothesis: str) -> float:
    """Compute Word Error Rate (%) rounded to 2 decimal places."""
    ref_words = normalize_text(reference).split()
    hyp_words = normalize_text(hypothesis).split()
    if not ref_words:
        return 0.0 if not hyp_words else 100.0
    dist = _levenshtein_distance(ref_words, hyp_words)
    return round((dist / len(ref_words)) * 100.0, 2)


def compute_cer(reference: str, hypothesis: str) -> float:
    """Compute Character Error Rate (%) rounded to 2 decimal places."""
    ref_chars = normalize_text(reference).replace(" ", "")
    hyp_chars = normalize_text(hypothesis).replace(" ", "")
    if not ref_chars:
        return 0.0 if not hyp_chars else 100.0
    dist = _levenshtein_distance(ref_chars, hyp_chars)
    return round((dist / len(ref_chars)) * 100.0, 2)


def compute_digit_retention(reference: str, hypothesis: str) -> dict[str, Any]:
    """
    Compute exact digit retention (%) using LCS matching over extracted ASCII digits.
    """
    ref_digits = re.findall(r"\d", reference or "")
    hyp_digits = re.findall(r"\d", hypothesis or "")

    if not ref_digits:
        return {
            "digit_retention": 100.0,
            "ref_digit_count": 0,
            "matched_digit_count": 0,
        }

    m, n = len(ref_digits), len(hyp_digits)
    dp = [[0] * (n + 1) for _ in range(m + 1)]
    for i in range(1, m + 1):
        for j in range(1, n + 1):
            if ref_digits[i - 1] == hyp_digits[j - 1]:
                dp[i][j] = dp[i - 1][j - 1] + 1
            else:
                dp[i][j] = max(dp[i - 1][j], dp[i][j - 1])

    matched = dp[m][n]
    pct = round((matched / m) * 100.0, 1)
    return {
        "digit_retention": pct,
        "ref_digit_count": m,
        "matched_digit_count": matched,
    }


def evaluate_pair(reference: str, hypothesis: str) -> dict[str, Any]:
    """Run all QA metrics on a (reference, hypothesis) pair."""
    wer = compute_wer(reference, hypothesis)
    cer = compute_cer(reference, hypothesis)
    digit_info = compute_digit_retention(reference, hypothesis)
    diff_tokens = compute_word_diff(reference, hypothesis)
    return {
        "wer": wer,
        "cer": cer,
        "digit_retention": digit_info["digit_retention"],
        "ref_digit_count": digit_info["ref_digit_count"],
        "matched_digit_count": digit_info["matched_digit_count"],
        "diff_tokens": diff_tokens,
    }
