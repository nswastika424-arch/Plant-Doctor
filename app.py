
from flask import Flask, request, jsonify
from flask_cors import CORS
import requests
import base64
import os
import json
import mimetypes
from dotenv import load_dotenv
NVIDIA_VISION_MODEL = "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning"

app = Flask(__name__)
CORS(app)

load_dotenv()

API_KEY = os.getenv("NVIDIA_API_KEY")

@app.route("/")
def home():
    return "Welcome to Plant Doctor!"


@app.route("/analyze", methods=["POST"])
def analyze():

    # Receive image from JavaScript
    plant_image = request.files.get("plantImage")

    if plant_image is None or plant_image.filename == "":
        return jsonify({"error": "Please select an image"}), 400

    if not API_KEY:
        return jsonify({"error": "NVIDIA API key not configured"}), 500

    # Check image format
    mime_type = plant_image.mimetype

    if mime_type not in ["image/jpeg", "image/png", "image/webp"]:
        return jsonify({"error": "Please upload JPG, PNG or WEBP image"}), 400

    # Convert image into Base64 format
    image_data = base64.b64encode(plant_image.read()).decode("utf-8")

    image_url = f"data:{mime_type};base64,{image_data}"

    # NVIDIA API address
    api_url = "https://integrate.api.nvidia.com/v1/chat/completions"

    headers = {
        "Authorization": f"Bearer {API_KEY}",
        "Content-Type": "application/json"
    }

    # Instructions for the AI
    prompt = """
    You are Plant Doctor, a plant health assistant.

    Examine the uploaded plant image.

    Identify:
    1. Plant name
    2. Whether the plant is Healthy or Unhealthy
    3. Disease or possible cause of the problem
    4. Precautions and treatment suggestions

    If the image does not clearly show a plant, say so.
    Do not invent a disease when the evidence is unclear.

    Return ONLY valid JSON in this format:
    {
        "plantName": "Plant name",
        "condition": "Healthy or Unhealthy",
        "cause": "Explanation",
        "precautions": "Precautions and treatment"
    }
    """

    # Send image and instructions to NVIDIA
    payload = {
        "model": NVIDIA_VISION_MODEL,
        "messages": [
            {
                "role": "user",
                "content": [
                    {
                        "type": "text",
                        "text": prompt
                    },
                    {
                        "type": "image_url",
                        "image_url": {
                            "url": image_url
                        }
                    }
                ]
            }
        ],
        "max_tokens": 8192,
        "temperature": 0.2,
        "stream": False,
        
    }

    # Get response from NVIDIA
    response = requests.post(
        api_url,
        headers=headers,
        json=payload,
        timeout=120
    )

    if response.status_code != 200:
        return jsonify({
            "error": "NVIDIA API request failed",
            "details": response.text
        }), 500

    # Extract AI response
    ai_result = response.json()
    ai_text = ai_result["choices"][0]["message"]["content"]

    # Convert AI response into JSON
    try:
        start = ai_text.find("{")
        end = ai_text.rfind("}") + 1

        result = json.loads(ai_text[start:end])

    except:
        return jsonify({
            "error": "Could not understand AI response. Please try again."
        }), 500

    return jsonify(result)


if __name__ == "__main__":
    app.run(debug=True)
