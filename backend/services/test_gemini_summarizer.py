"""
Quick test script for gemini_summarizer.py

Run:
  python test_gemini_summarizer.py

Make sure:
  - You installed google-generativeai + python-dotenv
  - You have a .env in the project root with GEMINI_API_KEY set
"""

import sys
import json

# Import your summarizer
from gemini_summarizer import summarize_with_gemini, GeminiQuotaExceeded



def run_test():
    # Example transcript chunk (replace with real meeting transcript text if desired)
    chunk = (
        "Today we discussed the roadmap for the new AI-powered slide generator. "
        "The first milestone is integrating speech-to-text transcription with Whisper. "
        "Next, we’ll summarize transcripts into structured slides using Gemini or T5 as fallback. "
        "Finally, we plan to export the slides directly into PowerPoint format for end users."
    )

    try:
        result = summarize_with_gemini(chunk)
        print("\n=== Gemini Summarizer Output ===")
        print(json.dumps(result, indent=2, ensure_ascii=False))
    except GeminiQuotaExceeded:
        print("❌ Gemini quota/credits exhausted. Please check billing or usage limits.")
    except Exception as e:
        print(f"❌ Summarization failed: {e}")
        sys.exit(1)

if __name__ == "__main__":
    run_test()
