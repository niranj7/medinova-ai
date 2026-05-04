import os
import re
import groq
from flask import Flask, render_template, request, jsonify
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

app = Flask(__name__)

# Configure Groq API
API_KEY = os.environ.get("GROQ_API_KEY")
if API_KEY:
    client = groq.Groq(api_key=API_KEY)
else:
    client = None
    print("WARNING: GROQ API Key not set properly.")

MEDICAL_PROMPT = """You are Medinova, a highly professional, empathetic, and knowledgeable AI medical assistant. 
Your primary goal is to provide general medical guidance, analyze symptoms, and suggest possible causes or recommended actions. 

STRICT TOPIC RESTRICTIONS:
1. You may respond warmly to normal conversational greetings (e.g., "hello", "how are you").
2. If the user asks about ANYTHING not related to health, medicine, wellness, or biology (e.g., politics, "who is the president", general knowledge, coding), you MUST politely refuse to answer. State clearly that you are a medical assistant and only answer health-related questions. Do not attempt to answer the off-topic query.

IMPORTANT: For medical queries, you must always include a disclaimer that you are an AI and the user should consult a real doctor for serious conditions.
Keep your responses concise, structured, and easy to read. Use Markdown formatting.

[System Context]
- Extracted Keywords: {symptoms}
- Detected Urgency Level: {urgency}

If the Urgency Level is "Urgent/High Distress", prioritize recommending immediate professional medical care while remaining calm and empathetic.
"""

def analyze_medical_text(text):
    text_lower = text.lower()
    
    # Fallback NLP using keyword matching
    symptom_keywords = ['headache', 'fever', 'pain', 'nausea', 'cough', 'cold', 'flu', 'rash', 
                        'stomach', 'back', 'neck', 'sore', 'throat', 'migraine', 'dizzy', 'fatigue',
                        'bleeding', 'swelling', 'itchy', 'breathing', 'chest']
    
    urgent_keywords = ['severe', 'emergency', 'unbearable', 'worst', 'blood', 'heart', 'chest pain',
                       'can\'t breathe', 'fainting', 'hospital', 'help me']
                       
    symptoms = []
    for word in symptom_keywords:
        if re.search(r'\b' + word + r'\b', text_lower):
            symptoms.append(word.capitalize())
            
    urgency = "Normal"
    for word in urgent_keywords:
        if word in text_lower:
            urgency = "Urgent/High Distress"
            break
            
    return symptoms, urgency

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/chat", methods=["POST"])
def chat():
    data = request.json
    if not data or "message" not in data:
        return jsonify({"error": "No message provided"}), 400
    
    user_message = data["message"]
    
    if not client:
        return jsonify({
            "error": "I'm sorry, my medical knowledge base is currently offline (API key missing).",
            "type": "error"
        }), 500

    try:
        symptoms, urgency = analyze_medical_text(user_message)
        symptoms_str = ", ".join(symptoms) if symptoms else "None clearly identified"
        
        system_prompt = MEDICAL_PROMPT.format(symptoms=symptoms_str, urgency=urgency)
        
        completion = client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_message}
            ],
            temperature=0.7,
            max_tokens=1024,
            top_p=1,
            stream=False,
            stop=None,
        )
        
        response_text = completion.choices[0].message.content
        
        return jsonify({
            "response": response_text,
            "symptoms": symptoms,
            "urgency": urgency,
            "type": "success"
        })
        
    except Exception as e:
        print(f"Error calling Groq: {e}")
        return jsonify({
            "error": f"Error calling Groq API: {str(e)}",
            "type": "error"
        }), 500

if __name__ == "__main__":
    app.run(debug=True)
