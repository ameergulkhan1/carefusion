
"""
ML Service - Flask API for Disease Prediction
Serves trained ML model predictions
"""

import sys
import os

# Add the parent directory (ml-service) to sys.path so Python can find other modules
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from flask import Flask, request, jsonify
from flask_cors import CORS
import joblib
import json
import numpy as np
import io
import requests
from datetime import datetime
import logging

# Initialize Flask app
app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}})

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ==========================================
# SUPABASE CONFIGURATION (FILES ARE FLAT)
# ==========================================

SUPABASE_URL ="https://pmadwxcdutkjomeokzol.supabase.co/storage/v1/object/public/mlservice"

MODEL_URL = f"{SUPABASE_URL}/disease_model.pkl"
ENCODER_URL = f"{SUPABASE_URL}/label_encoder.pkl"
MAPPING_URL = f"{SUPABASE_URL}/symptom_mapping.json"
INFO_URL = f"{SUPABASE_URL}/disease_info.json"
CATEGORIES_URL = f"{SUPABASE_URL}/categorized_symptoms.json"

# Global variables for model and data
model = None
label_encoder = None
symptom_mapping = {}
disease_info = {}
categorized_symptoms = {}
model_metadata = {}


# ==========================================
# LOAD MODEL FILES
# ==========================================

def load_model_files():
    """Download all model files from Supabase on startup"""

    global model
    global label_encoder
    global symptom_mapping
    global disease_info
    global categorized_symptoms
    global model_metadata

    logger.info("Starting ML model initialization...")

    urls = {
        "disease_model.pkl": MODEL_URL,
        "label_encoder.pkl": ENCODER_URL,
        "symptom_mapping.json": MAPPING_URL,
        "disease_info.json": INFO_URL,
        "categorized_symptoms.json": CATEGORIES_URL
    }

    downloaded = {}

    try:
        # Download each file individually
        for filename, url in urls.items():

            logger.info(f"Downloading {filename}...")

            response = requests.get(
                url,
                timeout=(10, 60)
            )

            response.raise_for_status()

            if not response.content:
                raise ValueError(f"{filename} is empty")

            downloaded[filename] = response.content

            logger.info(
                f"Successfully downloaded {filename} "
                f"({len(response.content)} bytes)"
            )

        # ==========================================
        # LOAD MODEL
        # ==========================================

        logger.info("Loading disease prediction model...")

        new_model = joblib.load(
            io.BytesIO(downloaded["disease_model.pkl"])
        )

        logger.info("Disease model loaded successfully")

        # ==========================================
        # LOAD LABEL ENCODER
        # ==========================================

        logger.info("Loading label encoder...")

        new_encoder = joblib.load(
            io.BytesIO(downloaded["label_encoder.pkl"])
        )

        if not hasattr(new_encoder, "classes_"):
            raise ValueError("Label encoder does not contain classes_")

        logger.info(
            f"Label encoder loaded: {len(new_encoder.classes_)} diseases"
        )

        # ==========================================
        # LOAD JSON FILES
        # ==========================================

        logger.info("Loading symptom mapping...")

        new_mapping = json.loads(
            downloaded["symptom_mapping.json"]
        )

        logger.info(
            f"Symptom mapping loaded: {len(new_mapping)} symptoms"
        )

        logger.info("Loading disease information...")

        new_info = json.loads(
            downloaded["disease_info.json"]
        )

        logger.info(
            f"Disease information loaded: {len(new_info)} diseases"
        )

        logger.info("Loading categorized symptoms...")

        new_categories = json.loads(
            downloaded["categorized_symptoms.json"]
        )

        logger.info("Categorized symptoms loaded successfully")

        # ==========================================
        # VALIDATE MODEL ASSETS
        # ==========================================

        if not hasattr(new_model, "predict_proba"):
            raise ValueError(
                "Disease model does not support predict_proba"
            )

        if not isinstance(new_mapping, dict) or not new_mapping:
            raise ValueError("Symptom mapping is empty or invalid")

        if not isinstance(new_info, dict):
            raise ValueError("Disease information is invalid")

        if not isinstance(new_categories, dict):
            raise ValueError("Categorized symptoms data is invalid")

        # ==========================================
        # ASSIGN GLOBAL VARIABLES
        # ==========================================

        model = new_model
        label_encoder = new_encoder
        symptom_mapping = new_mapping
        disease_info = new_info
        categorized_symptoms = new_categories

        logger.info("==========================================")
        logger.info("ALL ML ASSETS LOADED SUCCESSFULLY")
        logger.info(f"Total diseases: {len(label_encoder.classes_)}")
        logger.info(f"Total symptoms: {len(symptom_mapping)}")
        logger.info("Model is ready for predictions")
        logger.info("==========================================")

        return True

    except Exception:

        logger.exception(
            "ML ASSET INITIALIZATION FAILED"
        )

        return False


# ==========================================
# ROUTES
# ==========================================

@app.route('/', methods=['GET'])
def root():
    """Root endpoint to verify the service is running"""

    return jsonify({
        'service': 'ClinixSol ML Service',
        'status': 'running',
        'model_loaded': model is not None,
        'endpoints': [
            '/health',
            '/predict',
            '/symptoms/all',
            '/symptoms/search',
            '/model/info'
        ]
    })


@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""

    is_ready = model is not None and label_encoder is not None

    return jsonify({
        'status': 'healthy' if is_ready else 'not ready',
        'model_loaded': model is not None,
        'encoder_loaded': label_encoder is not None,
        'timestamp': datetime.now().isoformat()
    })


@app.route('/model/info', methods=['GET'])
def model_info():
    """Get model information"""

    return jsonify({
        'success': True,
        'data': {
            'metadata': model_metadata,
            'n_diseases': len(label_encoder.classes_) if label_encoder else 0,
            'n_symptoms': len(symptom_mapping),
            'diseases': list(label_encoder.classes_) if label_encoder else []
        }
    })


@app.route('/symptoms/all', methods=['GET'])
def get_all_symptoms():
    """Get all available symptoms"""

    try:

        symptoms = [
            {
                'id': data['id'],
                'label': data['label'],
                'description': data.get('description', ''),
                'severity': data.get('severity', 3)
            }
            for idx, data in symptom_mapping.items()
        ]

        symptoms.sort(key=lambda x: x['label'])

        return jsonify({
            'success': True,
            'data': symptoms,
            'count': len(symptoms)
        })

    except Exception as e:

        logger.exception("Error getting symptoms")

        return jsonify({
            'success': False,
            'error': str(e)
        }), 500


@app.route('/symptoms/categorized', methods=['GET'])
def get_categorized_symptoms():
    """Get symptoms organized by category"""

    try:

        if not categorized_symptoms:
            return jsonify({
                'success': False,
                'error': 'Categorized symptoms not loaded'
            }), 404

        return jsonify({
            'success': True,
            'data': categorized_symptoms
        })

    except Exception as e:

        logger.exception("Error getting categorized symptoms")

        return jsonify({
            'success': False,
            'error': str(e)
        }), 500


@app.route('/symptoms/search', methods=['GET'])
def search_symptoms():
    """Search symptoms by keyword"""

    try:

        query = request.args.get('q', '').lower()

        if not query or len(query) < 2:
            return jsonify({
                'success': False,
                'error': 'Search query must be at least 2 characters'
            }), 400

        results = []

        for idx, data in symptom_mapping.items():

            label_lower = data['label'].lower()
            desc_lower = data.get('description', '').lower()

            if query in label_lower or query in desc_lower:

                results.append({
                    'id': data['id'],
                    'label': data['label'],
                    'description': data.get('description', ''),
                    'severity': data.get('severity', 3)
                })

        results.sort(
            key=lambda x: (
                0 if x['label'].lower().startswith(query) else 1,
                x['label']
            )
        )

        return jsonify({
            'success': True,
            'data': results,
            'count': len(results)
        })

    except Exception as e:

        logger.exception("Error searching symptoms")

        return jsonify({
            'success': False,
            'error': str(e)
        }), 500


# ==========================================
# SYMPTOM VECTOR CREATION
# ==========================================

def create_symptom_vector(symptoms):
    """Create binary symptom vector from symptom IDs"""

    n_symptoms = len(symptom_mapping)

    vector = np.zeros(n_symptoms)

    # Map symptom IDs to indices
    symptom_id_to_index = {
        data['id']: int(idx)
        for idx, data in symptom_mapping.items()
    }

    for symptom in symptoms:

        if symptom in symptom_id_to_index:
            vector[symptom_id_to_index[symptom]] = 1

    return vector.reshape(1, -1)


# ==========================================
# CONFIDENCE CALCULATION
# ==========================================

def calculate_confidence_score(probabilities):
    """Calculate confidence score from prediction probabilities"""

    max_prob = np.max(probabilities)

    if max_prob >= 0.70:
        return 'high'

    elif max_prob >= 0.40:
        return 'medium'

    else:
        return 'low'


# ==========================================
# DISEASE PREDICTION
# ==========================================

@app.route('/predict', methods=['POST'])
def predict_disease():
    """Main prediction endpoint"""

    try:

        # Check model readiness
        if model is None or label_encoder is None:

            logger.error(
                "Prediction requested but ML model or encoder is not loaded"
            )

            return jsonify({
                'success': False,
                'error': 'Model is still loading or failed to load. Please try again.'
            }), 503

        data = request.get_json()

        if not data or 'symptoms' not in data:

            return jsonify({
                'success': False,
                'error': 'Symptoms array is required'
            }), 400

        symptoms = data['symptoms']

        if not isinstance(symptoms, list) or len(symptoms) < 2:

            return jsonify({
                'success': False,
                'error': 'At least 2 symptoms required for accurate prediction'
            }), 400

        X = create_symptom_vector(symptoms)

        probabilities = model.predict_proba(X)[0]

        top_indices = np.argsort(probabilities)[-10:][::-1]

        predictions = []

        max_probability = probabilities[top_indices[0]]

        for idx in top_indices:

            disease = label_encoder.classes_[idx]

            probability = float(probabilities[idx])

            if max_probability >= 0.6:
                threshold = 0.10

            elif max_probability >= 0.3:
                threshold = 0.05

            else:
                threshold = 0.02

            if probability < threshold:
                continue

            symptom_ids = set(symptoms)

            predictions.append({
                'disease': disease,
                'probability': probability,
                'matchingSymptoms': symptoms,
                'symptomCount': len(symptom_ids),
                'confidence': calculate_confidence_score([probability]),
                'description': disease_info.get(disease, {}).get('description', ''),
                'precautions': disease_info.get(disease, {}).get('precautions', [])
            })

            if len(predictions) >= 5:
                break

        if not predictions and len(top_indices) > 0:

            idx = top_indices[0]

            disease = label_encoder.classes_[idx]

            probability = float(probabilities[idx])

            predictions.append({
                'disease': disease,
                'probability': probability,
                'matchingSymptoms': symptoms,
                'symptomCount': len(symptoms),
                'confidence': 'low',
                'description': disease_info.get(
                    disease,
                    {}
                ).get(
                    'description',
                    'Consult a doctor for proper diagnosis.'
                ),
                'precautions': disease_info.get(
                    disease,
                    {}
                ).get(
                    'precautions',
                    ['Seek medical attention']
                )
            })

        max_prob = predictions[0]['probability'] if predictions else 0

        if max_prob >= 0.75:

            urgency_level = 'high'
            urgency_message = 'Strong indication - seek medical attention soon'

        elif max_prob >= 0.50:

            urgency_level = 'medium'
            urgency_message = 'Possible condition - consult a doctor'

        elif max_prob >= 0.25:

            urgency_level = 'low'
            urgency_message = 'Low confidence - monitor symptoms and consult if they persist'

        else:

            urgency_level = 'low'
            urgency_message = 'Multiple possibilities - more symptoms needed for accurate diagnosis'

        if max_prob < 0.30:

            urgency_message += '. Consider providing more symptoms for better accuracy.'

        logger.info(
            f"Prediction: {predictions[0]['disease']} "
            f"({max_prob:.2%}) from {len(symptoms)} symptoms"
        )

        return jsonify({
            'success': True,
            'data': {
                'predictions': predictions,
                'urgencyLevel': urgency_level,
                'urgencyMessage': urgency_message,
                'input_symptoms': symptoms,
                'n_symptoms_provided': len(symptoms),
                'timestamp': datetime.now().isoformat()
            }
        })

    except Exception as e:

        logger.exception("Prediction error")

        return jsonify({
            'success': False,
            'error': 'Internal server error during prediction',
            'details': str(e)
        }), 500


# ==========================================
# DISEASE INFORMATION
# ==========================================

@app.route('/diseases/<disease_name>', methods=['GET'])
def get_disease_info(disease_name):
    """Get detailed information about a specific disease"""

    try:

        if disease_name not in disease_info:

            return jsonify({
                'success': False,
                'error': 'Disease not found'
            }), 404

        info = disease_info[disease_name]

        return jsonify({
            'success': True,
            'data': {
                'disease': disease_name,
                'description': info.get('description', ''),
                'precautions': info.get('precautions', [])
            }
        })

    except Exception as e:

        logger.exception("Error getting disease info")

        return jsonify({
            'success': False,
            'error': str(e)
        }), 500


# ==========================================
# ERROR HANDLERS
# ==========================================

@app.errorhandler(404)
def not_found(error):

    return jsonify({
        'success': False,
        'error': 'Endpoint not found'
    }), 404


@app.errorhandler(500)
def internal_error(error):

    logger.error(f"Internal error: {str(error)}")

    return jsonify({
        'success': False,
        'error': 'Internal server error'
    }), 500


# ==========================================
# STARTUP LOGIC
# ==========================================

if __name__ == '__main__':

    # LOCAL DEVELOPMENT

    print("Starting local development server...")

    load_model_files()

    app.run(
        host='0.0.0.0',
        port=5001,
        debug=False
    )

else:

    # VERCEL PRODUCTION

    # We load the models here. If it fails, the app STILL starts.

    print("Vercel environment detected. Loading model files...")

    success = load_model_files()

    if success:

        print("Models loaded successfully on Vercel.")

    else:

        print("Models failed to load on Vercel. App will start but predictions may fail.")
