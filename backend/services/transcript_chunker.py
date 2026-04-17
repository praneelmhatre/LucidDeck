import nltk
from nltk.tokenize import sent_tokenize

# Make sure you run this once
nltk.download("punkt")
nltk.download('punkt_tab')

def chunk_transcript(
    transcript: str,
    method: str = "sentence",
    sentences_per_chunk: int = 4,
    chars_per_chunk: int = 500
) -> list:
    """
    Splits transcript into chunks by sentence count or character length.

    :param transcript: The raw transcript string
    :param method: 'sentence' or 'char' to choose chunking logic
    :param sentences_per_chunk: Number of sentences per chunk (used if method='sentence')
    :param chars_per_chunk: Character limit per chunk (used if method='char')
    :return: List of chunk strings
    """
    if not transcript.strip():
        return []

    chunks = []

    if method == "sentence":
        sentences = sent_tokenize(transcript)
        for i in range(0, len(sentences), sentences_per_chunk):
            chunk = " ".join(sentences[i:i + sentences_per_chunk])
            chunks.append(chunk.strip())

    elif method == "char":
        for i in range(0, len(transcript), chars_per_chunk):
            chunk = transcript[i:i + chars_per_chunk]
            chunks.append(chunk.strip())

    else:
        raise ValueError("Invalid method. Choose 'sentence' or 'char'.")

    return chunks



# # backend/services/transcript_chunker.py
# import nltk
# nltk.download('punkt')  # Only needed once

# from nltk.tokenize import sent_tokenize

# def chunk_transcript(transcript: str, sentences_per_chunk: int = 4) -> list:
#     """
#     Splits the transcript into chunks of N sentences.
#     Each chunk is intended to become one slide.
#     """
#     sentences = sent_tokenize(transcript)
#     chunks = []

#     for i in range(0, len(sentences), sentences_per_chunk):
#         chunk = " ".join(sentences[i:i + sentences_per_chunk])
#         chunks.append(chunk.strip())

#     return chunks
