import whisper

# Load the Whisper model (base model is good balance of speed/accuracy)
model = whisper.load_model("base")

# Hardcoded path to your audio file (replace this with your real file path)
audio_path = "D:\College\LucidDeck\backend\services\DIALOGUE.ogg"  # e.g. "samples/lecture.mp3"

# Transcribe the audio
result = model.transcribe(audio_path)

# Print the transcript
print("\n=== Transcription Result ===")
print(result["text"])
