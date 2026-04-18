from backend.services.transcript_chunker import chunk_transcript

transcript = """
AI is transforming industries. It improves accuracy and speed in repetitive tasks.
In healthcare, AI helps in diagnostics and treatment recommendations.
In education, it powers personalized learning platforms. Businesses are also leveraging AI for automation and insight generation.
Privacy and bias remain key challenges that researchers are actively addressing.
"""

chunks = chunk_transcript(transcript, method="sentence", sentences_per_chunk=3)

for i, chunk in enumerate(chunks, 1):
    print(f"\n--- Slide {i} ---\n{chunk}")
